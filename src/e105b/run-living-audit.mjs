#!/usr/bin/env node
import fs from 'node:fs/promises';
import fss from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  ANALYSIS_SEMANTICS_LOCK,
  ANNEX_LOCK,
  LIVING_AUDIT_VERSION,
  PROTOCOL_LOCK,
  TARGET_POOLS,
  assertCompletedUtcDate,
  newestCompletedUtcDate,
  sha256,
} from './contracts.mjs';

function arg(name, fallback = null) {
  const index = process.argv.indexOf(name);
  return index >= 0 && index + 1 < process.argv.length ? process.argv[index + 1] : fallback;
}

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');
const date = assertCompletedUtcDate(arg('--date', newestCompletedUtcDate()));
const rpcGapMs = arg('--rpc-gap-ms', process.env.LIVING_AUDIT_RPC_GAP_MS || '750');
const workBase = path.resolve(arg('--work-root', process.env.LIVING_AUDIT_WORK_ROOT || path.join(os.tmpdir(), 'leaderboard-autopsy-living')));
const workRoot = path.join(workBase, date);

if (!/^\d+$/.test(String(rpcGapMs))) throw new Error('--rpc-gap-ms must be an integer.');
if (!process.env.COINGECKO_API_KEY) throw new Error('COINGECKO_API_KEY is required for live acquisition.');
if (!process.env.SOLANA_RPC_URL) throw new Error('SOLANA_RPC_URL is required for live acquisition.');

const vendor = path.join(repoRoot, 'vendor', 'live-audit');
const r3a = path.join(vendor, 'r3a');
const r3b = path.join(vendor, 'r3b');
const r3c = path.join(vendor, 'r3c');
const referenceParent = path.join(vendor, 'reference-parent');
const candidateBuilder = path.join(repoRoot, 'src', 'e105b', 'build-public-candidate.mjs');
const cohortRun = path.join(workRoot, '01-cohort');
const evidenceRun = path.join(workRoot, '02-evidence');
const analysisRun = path.join(workRoot, '03-analysis');
const candidateRun = path.join(workRoot, '04-publication-candidate');
const handoffDir = path.join(workRoot, 'handoff');
const receiptsDir = path.join(workRoot, 'receipts');

for (const dir of [workRoot, cohortRun, evidenceRun, analysisRun, candidateRun, handoffDir, receiptsDir]) {
  await fs.mkdir(dir, { recursive: true });
}

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function shaFile(file) {
  return sha256(await fs.readFile(file));
}

async function hasPass(file) {
  try {
    return (await readJson(file)).outcome === 'PASS';
  } catch {
    return false;
  }
}

async function runNode(label, cwd, script, args = []) {
  console.log(`LIVING_STAGE_START=${label}`);
  const code = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], {
      cwd,
      env: process.env,
      stdio: 'inherit',
    });
    child.once('error', reject);
    child.once('exit', (exitCode, signal) => resolve(exitCode ?? (signal ? 128 : 1)));
  });
  if (code !== 0) throw new Error(`${label} failed exit=${code}; rerun the same living-audit command to resume checkpoints.`);
  console.log(`LIVING_STAGE_PASS=${label}`);
}

function assertInstalled(workerRoot, name) {
  const nodeModules = path.join(workerRoot, 'node_modules');
  if (!fss.existsSync(nodeModules)) {
    throw new Error(`${name} dependencies are not installed. Run npm run live:prepare first.`);
  }
}

assertInstalled(r3a, 'R3A');
assertInstalled(r3b, 'R3B');

// Frozen parent verification before network use.
const annex = await readJson(path.join(referenceParent, 'data', 'LT-R6X-IMPLEMENTATION-ANNEX.json'));
if (annex.annex_lock_sha256 !== ANNEX_LOCK || annex.parent_protocol_lock_sha256 !== PROTOCOL_LOCK) {
  throw new Error('Frozen R3A/R3B implementation annex drift.');
}
const analysisLock = await readJson(path.join(vendor, 'reference', 'LT-R6X-R3C-ANALYSIS-IMPLEMENTATION-LOCK.json'));
if (analysisLock.analysis_implementation_lock_sha256 !== ANALYSIS_SEMANTICS_LOCK) {
  throw new Error('Frozen R3C analysis semantics drift.');
}

const cohortReceipt = path.join(cohortRun, 'receipts', 'LT-R6X-R3A-RECEIPT.json');
if (!(await hasPass(cohortReceipt))) {
  await runNode('FRESH_COHORT', r3a, path.join(r3a, 'src', 'fresh-cohort.mjs'), [
    '--date', date,
    '--r2ga-run', referenceParent,
    '--out', cohortRun,
  ]);
} else {
  console.log('LIVING_STAGE_RESUME=FRESH_COHORT_ALREADY_PASS');
}

const cohortLockPath = path.join(cohortRun, 'data', 'LT-R6X-HOLDOUT-COHORT-LOCK.json');
const cohortLock = await readJson(cohortLockPath);
if (cohortLock.members?.length !== TARGET_POOLS) throw new Error(`Living cohort size ${cohortLock.members?.length} != ${TARGET_POOLS}`);
const cohortSha = cohortLock.cohort_lock_sha256;
if (!/^[A-F0-9]{64}$/.test(cohortSha)) throw new Error('Living cohort lock malformed.');

const evidenceReceipt = path.join(evidenceRun, 'receipts', 'LT-R6X-R3B-RECEIPT.json');
if (!(await hasPass(evidenceReceipt))) {
  await runNode('FRESH_EVIDENCE', r3b, path.join(r3b, 'src', 'fresh-evidence.mjs'), [
    '--r3a-run', cohortRun,
    '--cohort-lock', cohortSha,
    '--expected-pools', String(TARGET_POOLS),
    '--out', evidenceRun,
    '--rpc-gap-ms', String(rpcGapMs),
  ]);
} else {
  console.log('LIVING_STAGE_RESUME=FRESH_EVIDENCE_ALREADY_PASS');
}

const evidenceLockPath = path.join(evidenceRun, 'data', 'LT-R6X-EVIDENCE-LOCK.json');
const evidenceLock = await readJson(evidenceLockPath);
if (evidenceLock.parent_cohort_lock_sha256 !== cohortSha || evidenceLock.sealed_pool_count !== TARGET_POOLS) {
  throw new Error('Living evidence parent mismatch.');
}
const evidenceSha = evidenceLock.evidence_lock_sha256;

const analysisReceipt = path.join(analysisRun, 'receipts', 'LT-R6X-R3C-RECEIPT.json');
if (!(await hasPass(analysisReceipt))) {
  await runNode('FRESH_ANALYSIS', r3c, path.join(r3c, 'src', 'fresh-analysis.mjs'), [
    '--r3b-run', evidenceRun,
    '--cohort-lock', cohortSha,
    '--evidence-lock', evidenceSha,
    '--expected-pools', String(TARGET_POOLS),
    '--out', analysisRun,
  ]);
} else {
  console.log('LIVING_STAGE_RESUME=FRESH_ANALYSIS_ALREADY_PASS');
}

// IMPORTANT: R3C still emits its historical research-era hero_kill_trigger field.
// Living publication never reads or gates on it.
await runNode('PUBLIC_CANDIDATE', repoRoot, candidateBuilder, [
  '--date', date,
  '--cohort-run', cohortRun,
  '--evidence-run', evidenceRun,
  '--analysis-run', analysisRun,
  '--out', candidateRun,
]);

const candidatePath = path.join(candidateRun, 'latest-audit-candidate.json');
const candidateSha = await shaFile(candidatePath);
const resultLock = await readJson(path.join(analysisRun, 'data', 'LT-R6X-R3C-RESULT-LOCK.json'));

// Recreate only compact, reviewable evidence. Raw RPC/CoinGecko checkpoints stay outside Git.
await fs.rm(handoffDir, { recursive: true, force: true });
await fs.mkdir(handoffDir, { recursive: true });
const copies = [
  [cohortLockPath, 'cohort-lock.json'],
  [cohortReceipt, 'cohort-receipt.json'],
  [path.join(cohortRun, 'data', 'discovery_identity_inventory.csv'), 'cohort-discovery-inventory.csv'],
  [path.join(cohortRun, 'data', 'wsol_hash_order.csv'), 'cohort-hash-order.csv'],
  [path.join(cohortRun, 'data', 'static_classification.csv'), 'cohort-static-classification.csv'],
  [evidenceLockPath, 'evidence-lock.json'],
  [evidenceReceipt, 'evidence-receipt.json'],
  [path.join(analysisRun, 'data', 'LT-R6X-R3C-RESULTS.json'), 'analysis-results.json'],
  [path.join(analysisRun, 'data', 'LT-R6X-R3C-RESULT-LOCK.json'), 'analysis-result-lock.json'],
  [analysisReceipt, 'analysis-receipt.json'],
  [path.join(analysisRun, 'receipts', 'LT-R6X-R3C-SUMMARY.txt'), 'analysis-summary.txt'],
  [path.join(analysisRun, 'data', 'pool_horizon_states.csv'), 'pool-horizon-states.csv'],
  [candidatePath, 'latest-audit-candidate.json'],
];
for (const [source, name] of copies) await fs.copyFile(source, path.join(handoffDir, name));

const files = {};
for (const [, name] of copies) files[name] = await shaFile(path.join(handoffDir, name));
const handoff = {
  schema_version: 'leaderboard-autopsy.living-audit-handoff.v1.1',
  engine_version: LIVING_AUDIT_VERSION,
  method_version: 'meteora-dbc-wsol-e6b-v1',
  audit_date_utc: date,
  target_pools: TARGET_POOLS,
  protocol_lock_sha256: PROTOCOL_LOCK,
  analysis_semantics_parent_lock_sha256: ANALYSIS_SEMANTICS_LOCK,
  cohort_lock_sha256: cohortSha,
  evidence_lock_sha256: evidenceSha,
  analysis_result_lock_sha256: resultLock.result_lock_sha256,
  candidate_sha256: candidateSha,
  publication_authorized: false,
  files,
};
await fs.writeFile(path.join(handoffDir, 'HANDOFF-MANIFEST.json'), JSON.stringify(handoff, null, 2) + '\n');

const secretValues = [process.env.COINGECKO_API_KEY, process.env.SOLANA_RPC_URL].filter(Boolean);
for (const file of [...Object.keys(files), 'HANDOFF-MANIFEST.json']) {
  const text = await fs.readFile(path.join(handoffDir, file), 'utf8');
  for (const secret of secretValues) {
    if (text.includes(secret)) throw new Error(`SECRET_VALUE_FOUND_IN_HANDOFF file=${file}`);
  }
}

const receipt = {
  schema_version: 'leaderboard-autopsy.living-audit-run-receipt.v1',
  engine_version: LIVING_AUDIT_VERSION,
  outcome: 'PASS',
  audit_date_utc: date,
  target_pools: TARGET_POOLS,
  cohort_lock_sha256: cohortSha,
  evidence_lock_sha256: evidenceSha,
  analysis_result_lock_sha256: resultLock.result_lock_sha256,
  candidate_sha256: candidateSha,
  publication_authorized: false,
  product_mutated: false,
  handoff_dir: handoffDir,
  next: 'OUTCOME_BLIND_PUBLICATION_GATE',
};
await fs.writeFile(path.join(receiptsDir, 'LIVING-AUDIT-RUN-RECEIPT.json'), JSON.stringify(receipt, null, 2) + '\n');

console.log('\n=== LEADERBOARD AUTOPSY LIVING AUDIT ===');
console.log('LIVING_AUDIT_ACQUISITION=PASS');
console.log(`AUDIT_DATE_UTC=${date}`);
console.log(`COHORT_POOLS=${TARGET_POOLS}`);
console.log(`COHORT_LOCK_SHA256=${cohortSha}`);
console.log(`EVIDENCE_LOCK_SHA256=${evidenceSha}`);
console.log(`ANALYSIS_RESULT_LOCK_SHA256=${resultLock.result_lock_sha256}`);
console.log(`CANDIDATE_SHA256=${candidateSha}`);
console.log('PUBLICATION_AUTHORIZED=NO');
console.log('PRODUCT_MUTATED=NO');
console.log(`HANDOFF_DIR=${handoffDir}`);
console.log('NEXT=OUTCOME_BLIND_PUBLICATION_GATE');
