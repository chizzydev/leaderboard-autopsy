#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { buildPublicationPacket, validateHandoffEvidence } from './publication.mjs';
import { validateCohortSelectionProof } from './selection-proof.mjs';
import { requireUtcDate, sha256 } from './contracts.mjs';

function arg(name, fallback = null) {
  const index = process.argv.indexOf(name);
  return index >= 0 && index + 1 < process.argv.length ? process.argv[index + 1] : fallback;
}

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const handoffDir = path.resolve(arg('--handoff', ''));
const requestedDate = requireUtcDate(arg('--date', ''));
const apply = process.argv.includes('--apply');

if (!handoffDir || handoffDir === path.resolve('')) throw new Error('--handoff is required.');

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function readMaybe(file) {
  try { return await fs.readFile(file); } catch (error) {
    if (error?.code === 'ENOENT') return null;
    throw error;
  }
}

async function assertImmutableOrMissing(file, bytes, label) {
  const existing = await readMaybe(file);
  if (!existing) return 'MISSING';
  if (!existing.equals(bytes)) {
    throw new Error(`${label} already exists with different bytes. Historical audit immutability violation: ${file}`);
  }
  return 'IDENTICAL';
}

const handoffPath = path.join(handoffDir, 'HANDOFF-MANIFEST.json');
const candidatePath = path.join(handoffDir, 'latest-audit-candidate.json');
const candidateBytes = await fs.readFile(candidatePath);
const candidate = JSON.parse(candidateBytes);
const handoff = await readJson(handoffPath);

if (handoff.audit_date_utc !== requestedDate) throw new Error('CLI date/handoff date mismatch.');

for (const [name, expectedSha] of Object.entries(handoff.files ?? {})) {
  const bytes = await fs.readFile(path.join(handoffDir, name));
  const actual = sha256(bytes);
  if (actual !== expectedSha) throw new Error(`Handoff file hash mismatch: ${name}`);
}

const cohortLock = await readJson(path.join(handoffDir, 'cohort-lock.json'));
const cohortReceipt = await readJson(path.join(handoffDir, 'cohort-receipt.json'));
if (handoff.schema_version === 'leaderboard-autopsy.living-audit-handoff.v1.1') {
  const proof = validateCohortSelectionProof({
    handoff,
    cohortLock,
    cohortReceipt,
    discoveryBytes: await fs.readFile(path.join(handoffDir, 'cohort-discovery-inventory.csv')),
    hashOrderBytes: await fs.readFile(path.join(handoffDir, 'cohort-hash-order.csv')),
    staticClassificationBytes: await fs.readFile(path.join(handoffDir, 'cohort-static-classification.csv')),
  });
  console.log(`COHORT_SELECTION_PROOF=PASS exact=${proof.exactDatePools} wsol=${proof.wsolCandidates} considered=${proof.considered} selected=${proof.selected}`);
} else {
  throw new Error(`Living publication requires handoff schema v1.1 selection proof; got ${handoff.schema_version}`);
}
const evidenceLock = await readJson(path.join(handoffDir, 'evidence-lock.json'));
const resultLock = await readJson(path.join(handoffDir, 'analysis-result-lock.json'));
const analysisResultsBytes = await fs.readFile(path.join(handoffDir, 'analysis-results.json'));
const analysisResults = JSON.parse(analysisResultsBytes);
const horizonStatesBytes = await fs.readFile(path.join(handoffDir, 'pool-horizon-states.csv'));
validateHandoffEvidence({
  handoff,
  cohortLock,
  evidenceLock,
  resultLock,
  analysisResults,
  analysisResultsBytes,
  horizonStatesBytes,
  candidate,
});

const benchmark = await readJson(path.join(root, 'public', 'audits', 'sealed-benchmark.json'));
const currentIndex = await readJson(path.join(root, 'public', 'audits', 'index.json'));
const packet = buildPublicationPacket({
  candidate,
  candidateBytes,
  handoff,
  currentIndex,
  benchmark,
  date: requestedDate,
});

const auditPath = path.join(root, 'public', 'audits', packet.auditFileName);
const catalogPath = path.join(root, 'public', 'catalog', packet.catalogFileName);
const evidenceDir = path.join(root, 'data', 'verified-audits', requestedDate);
const indexPath = path.join(root, 'public', 'audits', 'index.json');

const auditState = await assertImmutableOrMissing(auditPath, packet.auditBytes, 'Dated audit');
const catalogState = await assertImmutableOrMissing(catalogPath, packet.catalogBytes, 'Dated catalog');

const evidenceNames = [
  'HANDOFF-MANIFEST.json',
  ...Object.keys(handoff.files ?? {}).sort(),
];
for (const name of evidenceNames) {
  const source = path.join(handoffDir, name);
  const bytes = await fs.readFile(source);
  await assertImmutableOrMissing(path.join(evidenceDir, name), bytes, `Evidence ${name}`);
}

const receipt = {
  schema_version: 'leaderboard-autopsy.living-audit-publication-receipt.v1',
  audit_date_utc: requestedDate,
  candidate_sha256: packet.candidateSha,
  public_audit_sha256: packet.auditSha,
  public_catalog_sha256: packet.catalogSha,
  prospective_index_sha256: packet.indexSha,
  cohort_lock_sha256: handoff.cohort_lock_sha256,
  evidence_lock_sha256: handoff.evidence_lock_sha256,
  result_lock_sha256: candidate.methodology.result_lock_sha256,
  outcome_blind_publication_gate: true,
  headline_result_used_as_gate: false,
  publication_authorized: apply,
};
const receiptBytes = Buffer.from(JSON.stringify(receipt, null, 2) + '\n');
await assertImmutableOrMissing(path.join(evidenceDir, 'PUBLICATION-RECEIPT.json'), receiptBytes, 'Publication receipt');

console.log(`PUBLICATION_DATE=${requestedDate}`);
console.log(`DATED_AUDIT_STATE=${auditState}`);
console.log(`DATED_CATALOG_STATE=${catalogState}`);
console.log(`PUBLIC_AUDIT_SHA256=${packet.auditSha}`);
console.log(`PUBLIC_CATALOG_SHA256=${packet.catalogSha}`);
console.log(`PROSPECTIVE_INDEX_SHA256=${packet.indexSha}`);
console.log('OUTCOME_BLIND_PUBLICATION_GATE=PASS');

if (!apply) {
  console.log('PUBLICATION_APPLIED=NO');
  console.log('PRODUCT_MUTATED=NO');
  console.log('NEXT=RERUN_WITH_--apply_AFTER_REVIEW');
  process.exit(0);
}

await fs.mkdir(path.dirname(auditPath), { recursive: true });
await fs.mkdir(path.dirname(catalogPath), { recursive: true });
await fs.mkdir(evidenceDir, { recursive: true });

await fs.writeFile(auditPath, packet.auditBytes);
await fs.writeFile(catalogPath, packet.catalogBytes);
for (const name of evidenceNames) {
  await fs.copyFile(path.join(handoffDir, name), path.join(evidenceDir, name));
}
await fs.writeFile(path.join(evidenceDir, 'PUBLICATION-RECEIPT.json'), receiptBytes);
await fs.writeFile(indexPath, packet.indexBytes);

console.log('PUBLICATION_APPLIED=YES');
console.log('PUBLICATION_COMMITTED=NO');
console.log(`EVIDENCE_DIR=${evidenceDir}`);
console.log('NEXT=FULL_REPOSITORY_CI_BEFORE_COMMIT');
