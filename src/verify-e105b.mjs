import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildPublicationPacket, validateHandoffEvidence } from './e105b/publication.mjs';
import { sha256 } from './e105b/contracts.mjs';
import { auditContext, buildViewModel } from './ui-model.mjs';

const root = resolve(import.meta.dirname, '..');
const read = (p) => readFile(resolve(root, p));
const json = async (p) => JSON.parse(await readFile(resolve(root, p), 'utf8'));

const latestBytes = await read('public/audits/latest-audit-2026-12-02.json');
const benchmarkBytes = await read('public/audits/sealed-benchmark.json');
assert.equal(sha256(latestBytes), 'B7000F602A6AAE5D59FF2C003170957EDF2905F0D6E3594CAB446E4F890F9927');
assert.equal(sha256(benchmarkBytes), '70FA47D6C1D190F189D55E019171AF7C26DD233733255948F70F65FA8C80F7B5');

const fixtureRoot = resolve(root, 'fixtures/e105b/dec2-handoff');
const handoff = JSON.parse(await readFile(resolve(fixtureRoot, 'HANDOFF-MANIFEST.json'), 'utf8'));
const candidateBytes = await readFile(resolve(fixtureRoot, 'latest-audit-candidate.json'));
const candidate = JSON.parse(candidateBytes);
const cohortLock = JSON.parse(await readFile(resolve(fixtureRoot, 'cohort-lock.json'), 'utf8'));
const evidenceLock = JSON.parse(await readFile(resolve(fixtureRoot, 'evidence-lock.json'), 'utf8'));
const resultLock = JSON.parse(await readFile(resolve(fixtureRoot, 'analysis-result-lock.json'), 'utf8'));
const analysisResultsBytes = await readFile(resolve(fixtureRoot, 'analysis-results.json'));
const horizonStatesBytes = await readFile(resolve(fixtureRoot, 'pool-horizon-states.csv'));
validateHandoffEvidence({
  handoff,
  cohortLock,
  evidenceLock,
  resultLock,
  analysisResults: JSON.parse(analysisResultsBytes),
  analysisResultsBytes,
  horizonStatesBytes,
  candidate,
});

const currentIndex = await json('public/audits/index.json');
const benchmark = JSON.parse(benchmarkBytes);
const packet = buildPublicationPacket({
  candidate,
  candidateBytes,
  handoff,
  currentIndex,
  benchmark,
  date: '2026-12-02',
});
assert.equal(packet.auditSha, 'B7000F602A6AAE5D59FF2C003170957EDF2905F0D6E3594CAB446E4F890F9927');


const liveIndex = await json('public/audits/index.json');
const liveDefaultEntry = liveIndex.audits.find((entry) => entry.audit_id === liveIndex.default_audit_id);
assert.ok(liveDefaultEntry && liveDefaultEntry.kind !== 'sealed_benchmark', 'Living default audit missing');
const publicPathFromUrl = (url) => {
  const value = String(url ?? '');
  assert.match(value, /^\.\//, `Living URL must be public-relative: ${value}`);
  return `public/${value.slice(2)}`;
};
const liveDefaultAudit = await json(publicPathFromUrl(liveDefaultEntry.audit_url));
const liveDefaultCatalog = await json(publicPathFromUrl(liveDefaultEntry.catalog_url));
assert.equal(liveDefaultAudit.audit_id, liveDefaultEntry.audit_id, 'Index/default audit identity mismatch');
const liveDefaultDate = liveDefaultEntry.audit_date_utc ?? liveDefaultAudit.freshness?.audit_date_utc;
assert.equal(liveDefaultAudit.freshness?.audit_date_utc, liveDefaultDate, 'Index/default audit date mismatch');
assert.equal(liveDefaultAudit.cohort?.sealed_pools, 140, 'Living default cohort size drift');
assert.equal(liveDefaultAudit.rows?.length, 140, 'Living default row count drift');
assert.equal(liveDefaultCatalog.tokens?.length, 140, 'Living default catalog size drift');
assert.equal(liveDefaultAudit.status, 'FRESH', 'Living default must be FRESH');
assert.equal(liveDefaultAudit.freshness?.publication_authorized, true, 'Living default publication authorization missing');
if (liveIndex.history) {
  assert.equal(liveIndex.history.latest_verified_date_utc, liveDefaultDate, 'Living history/latest date mismatch');
}

if (liveDefaultDate === '2026-12-03') {
  assert.equal(liveDefaultAudit.headline?.market_to_capital_changed_count, 18, 'Dec-3 living headline drift');
  assert.equal(liveDefaultAudit.headline?.market_to_chain_overlap_count, 18, 'Dec-3 Solana control drift');
  assert.equal(liveDefaultAudit.mechanism?.['30']?.within_config_pairs, 314, 'Dec-3 same-setup pair count drift');
  assert.equal(liveDefaultAudit.mechanism?.['30']?.within_config_inversion_rate, 0, 'Dec-3 same-setup inversion drift');
  assert.equal(liveDefaultAudit.mechanism?.['30']?.cross_config_pairs, 7686, 'Dec-3 cross-setup pair count drift');
  assert.ok(Math.abs(liveDefaultAudit.mechanism?.['30']?.cross_config_inversion_rate - 0.514571948998) < 1e-12, 'Dec-3 cross-setup inversion drift');
  assert.equal(liveIndex.continuity?.latest_cohort_lock_sha256, 'AD79FA3605428E9759A5DD9BDB63F596F21AC9804AAE0755223245A5E9499472');
  assert.equal(liveIndex.continuity?.latest_evidence_lock_sha256, 'E0F4C0CC50DC1F1034748B6CE24F92284B09100979AA2958449645B4B975E83F');
  assert.equal(liveIndex.continuity?.latest_result_lock_sha256, 'CAD7BE9B707F13F21BCC982558FB80C02E2AA030468B010C20EC3CE62B7DADAB');
}



const historicalEntry = {
  audit_id: 'latest-audit-2026-12-02',
  kind: 'verified_audit',
  status: 'VERIFIED',
  label: 'Verified Audit',
};
const historicalCtx = auditContext(JSON.parse(latestBytes), historicalEntry);
assert.equal(historicalCtx.historical, true, 'Previous verified audit must be a historical state');
assert.equal(historicalCtx.locked, false, 'Previous verified audit must not be treated as the Locked Benchmark');
assert.equal(historicalCtx.noteLabel, 'VERIFIED AUDIT');
assert.match(historicalCtx.heroProof, /Previously verified day/);
assert.match(historicalCtx.scopeText, /140 selected; 15 graduated by 30s; 125 ungraduated; 121 market-observable/);
assert.doesNotMatch(historicalCtx.scopeText, /locked Meteora test set/i);
const historicalWhy = buildViewModel(
  JSON.parse(latestBytes),
  await json('public/catalog/latest-token-metadata-2026-12-02.json'),
  'mechanism',
  historicalEntry,
);
assert.match(historicalWhy.mechanism.caveat, /verified audit/i);
assert.doesNotMatch(historicalWhy.mechanism.caveat, /fresh audit/i);
const browserAppSource = await readFile(resolve(root, 'public/assets/app.js'), 'utf8');
assert.match(browserAppSource, /TOKEN AUTOPSY · VERIFIED AUDIT/);
assert.match(browserAppSource, /function openTokenAutopsy[\s\S]*?auditContext\(state\.audit, state\.selectedAuditEntry\)/, 'Token Autopsy must resolve historical state from the selected audit entry');
assert.match(browserAppSource, /This verified audit applied the same locked method to an earlier completed day/);

const workflow = await readFile(resolve(root, '.github/workflows/living-audit.yml'), 'utf8');
assert.match(workflow, /LIVING_AUDIT_ENABLED/);
assert.match(workflow, /COINGECKO_API_KEY/);
assert.match(workflow, /SOLANA_RPC_URL/);
assert.match(workflow, /Full product CI before publication commit/);
assert.match(workflow, /gh workflow run ci\.yml --ref main/);
assert.doesNotMatch(workflow, /\bPERSONAL_ACCESS_TOKEN\b|github_pat_|ghp_/i);

const publicationSource = await readFile(resolve(root, 'src/e105b/publication.mjs'), 'utf8');
assert.doesNotMatch(publicationSource, /market_to_capital_changed_count\s*(?:===|!==|>=|<=|>|<)\s*19\b/);
assert.doesNotMatch(publicationSource, /market_to_chain_overlap_count\s*(?:===|!==|>=|<=|>|<)\s*19\b/);
assert.doesNotMatch(publicationSource, /spearman_rho\s*(?:>=|>)\s*0\.(?:8|9)\d*/i);
assert.doesNotMatch(publicationSource, /top20_overlap\s*(?:>=|>)\s*0\.(?:8|9)\d*/i);
assert.doesNotMatch(publicationSource, /hero_kill_trigger/i);


const livingRunner = await readFile(resolve(root, 'src/e105b/run-living-audit.mjs'), 'utf8');
for (const required of ['cohort-discovery-inventory.csv','cohort-hash-order.csv','cohort-static-classification.csv']) {
  assert.match(livingRunner, new RegExp(required.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
}
const livePublisher = await readFile(resolve(root, 'src/e105b/publish-living-audit.mjs'), 'utf8');
assert.match(livePublisher, /COHORT_SELECTION_PROOF=PASS/);
assert.match(livePublisher, /handoff\.v1\.1/);

const diffGuard = await readFile(resolve(root, 'src/e105b/verify-publication-diff.mjs'), 'utf8');
assert.match(diffGuard, /--untracked-files=all/);

const buildLatest = await readFile(resolve(root, 'src/build-latest-audit.mjs'), 'utf8');
assert.match(buildLatest, /LIVING_HISTORY_MUTATED=NO/);
assert.doesNotMatch(buildLatest, /writeFile\(indexPath/);

const packageJson = await json('package.json');
for (const required of ['live:prepare','live:vendor:verify','live:audit','live:publish','verify:e105b']) {
  assert.ok(packageJson.scripts?.[required], `Missing package script ${required}`);
}

console.log('E10_5_B_VERIFY=PASS');
console.log(`LIVING_DEFAULT_AUDIT=${liveDefaultEntry.audit_id}`);
console.log(`LIVING_DEFAULT_DATE=${liveDefaultDate}`);
console.log('LIVING_DEFAULT_CONTRACT=PASS');
console.log('HISTORICAL_AUDIT_PRESENTATION=PASS');
console.log('LIVING_WORKER_VENDOR=PASS');
console.log('COHORT_SELECTION_PROOF_CONTRACT=PASS');
console.log('DEC2_REPLAY=PASS');
console.log('OUTCOME_BLIND_PUBLICATION=PASS');
console.log('IMMUTABLE_HISTORY_CONTRACT=PASS');
console.log('SCHEDULE_GUARD=PASS');
console.log('REMOTE_CI_DISPATCH_CONTRACT=PASS');
