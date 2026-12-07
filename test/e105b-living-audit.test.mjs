import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  assertCompletedUtcDate,
  newestCompletedUtcDate,
  sha256,
} from '../src/e105b/contracts.mjs';
import {
  buildPublicationPacket,
  catalogFromAudit,
  publicAuditFromCandidate,
  validateHandoffEvidence,
} from '../src/e105b/publication.mjs';
import { auditContext, buildMechanismReveal, buildViewModel, buildWinnerAudit } from '../src/ui-model.mjs';

const root = resolve(import.meta.dirname, '..');
const fixture = resolve(root, 'fixtures/e105b/dec2-handoff');
const json = async (p) => JSON.parse(await readFile(resolve(root, p), 'utf8'));
const fixtureJson = async (name) => JSON.parse(await readFile(resolve(fixture, name), 'utf8'));

const currentIndex = await json('public/audits/index.json');
const benchmark = await json('public/audits/sealed-benchmark.json');
const currentAudit = await json('public/audits/latest-audit-2026-12-02.json');
const currentCatalog = await json('public/catalog/latest-token-metadata-2026-12-02.json');
const fixtureCandidateBytes = await readFile(resolve(fixture, 'latest-audit-candidate.json'));
const fixtureCandidate = JSON.parse(fixtureCandidateBytes);
const fixtureHandoff = await fixtureJson('HANDOFF-MANIFEST.json');

test('completed-day resolver never selects the current partial UTC day', () => {
  const now = new Date('2026-12-04T16:30:00.000Z');
  assert.equal(newestCompletedUtcDate(now), '2026-12-03');
  assert.equal(assertCompletedUtcDate('2026-12-03', now), '2026-12-03');
  assert.throws(() => assertCompletedUtcDate('2026-12-04', now), /not a fully completed UTC day/);
});

test('vendored R3A/R3B/R3C worker bytes match their frozen vendor manifest', async () => {
  const manifest = await json('vendor/live-audit/VENDOR-MANIFEST.json');
  for (const [relative, expected] of Object.entries(manifest.files)) {
    const bytes = await readFile(resolve(root, 'vendor/live-audit', relative));
    assert.equal(sha256(bytes), expected, relative);
  }
  assert.equal(Object.keys(manifest.files).length, 11);
});

test('Dec-2 handoff independently reconciles result-lock outputs and candidate metrics', async () => {
  const cohortLock = await fixtureJson('cohort-lock.json');
  const evidenceLock = await fixtureJson('evidence-lock.json');
  const resultLock = await fixtureJson('analysis-result-lock.json');
  const analysisResultsBytes = await readFile(resolve(fixture, 'analysis-results.json'));
  const horizonStatesBytes = await readFile(resolve(fixture, 'pool-horizon-states.csv'));
  assert.equal(validateHandoffEvidence({
    handoff: fixtureHandoff,
    cohortLock,
    evidenceLock,
    resultLock,
    analysisResults: JSON.parse(analysisResultsBytes),
    analysisResultsBytes,
    horizonStatesBytes,
    candidate: fixtureCandidate,
  }), true);
});

test('Dec-2 living publication reconstruction is byte-identical to the promoted public audit and catalog', async () => {
  const candidateSha = sha256(fixtureCandidateBytes);
  const audit = publicAuditFromCandidate({ candidate: fixtureCandidate, candidateSha, auditDate: '2026-12-02' });
  const catalog = catalogFromAudit(audit);
  assert.deepEqual(audit, currentAudit);
  assert.deepEqual(catalog, currentCatalog);
  const bytes = Buffer.from(JSON.stringify(audit, null, 2) + '\n');
  assert.equal(sha256(bytes), 'B7000F602A6AAE5D59FF2C003170957EDF2905F0D6E3594CAB446E4F890F9927');
});

function syntheticFuture({ date = '2026-12-09', changed = 8 } = {}) {
  const candidate = structuredClone(fixtureCandidate);
  candidate.audit_id = `latest-audit-${date}`;
  candidate.title = `Latest Audit — ${date} UTC`;
  candidate.freshness.audit_date_utc = date;
  candidate.cohort.dates_utc = [date];
  candidate.headline.market_to_capital_changed_count = changed;
  candidate.headline.market_to_capital_top20_overlap_count = 20 - changed;
  candidate.hero_cases = { demotion: null, promotion: null };
  for (const row of candidate.rows) row.date_utc = date;
  const bytes = Buffer.from(JSON.stringify(candidate, null, 2) + '\n');
  const handoff = {
    ...fixtureHandoff,
    audit_date_utc: date,
    candidate_sha256: sha256(bytes),
  };
  return { candidate, bytes, handoff };
}

test('outcome-blind packet accepts an inconvenient future result and creates immutable history metadata', () => {
  const { candidate, bytes, handoff } = syntheticFuture({ changed: 8 });
  const packet = buildPublicationPacket({
    candidate,
    candidateBytes: bytes,
    handoff,
    currentIndex,
    benchmark,
    date: '2026-12-09',
  });
  assert.equal(packet.publicAudit.headline.market_to_capital_changed_count, 8);
  assert.equal(packet.index.default_audit_id, 'latest-audit-2026-12-09');
  assert.equal(packet.index.history.latest_verified_date_utc, '2026-12-09');
  const existingDailyAuditCount = currentIndex.audits.filter((entry) => entry.kind !== 'sealed_benchmark').length;
  assert.equal(packet.index.history.verified_audit_count, existingDailyAuditCount + 1);
  const previous = packet.index.audits.find((entry) => entry.audit_id === 'latest-audit-2026-12-02');
  assert.equal(previous.kind, 'verified_audit');
  assert.equal(previous.status, 'VERIFIED');
  assert.equal(previous.label, 'Verified Audit');
  assert.equal(packet.auditFileName, 'audit-2026-12-09.json');
  assert.equal(packet.catalogFileName, 'token-metadata-2026-12-09.json');
});

test('older valid backfill becomes history without stealing Latest or latest continuity locks', () => {
  const newerCandidate = structuredClone(currentAudit);
  newerCandidate.audit_id = 'latest-audit-2026-12-03';
  newerCandidate.title = 'Latest Audit — 2026-12-03 UTC';
  newerCandidate.freshness.audit_date_utc = '2026-12-03';
  newerCandidate.methodology = {
    ...newerCandidate.methodology,
    cohort_lock_sha256: 'A'.repeat(64),
    evidence_lock_sha256: 'B'.repeat(64),
    result_lock_sha256: 'C'.repeat(64),
  };
  const newerIndex = structuredClone(currentIndex);
  // This scenario explicitly models Dec 3 as Latest. Later real publications
  // must not silently change the test's starting condition.
  newerIndex.audits = newerIndex.audits.filter((entry) => entry.kind === 'sealed_benchmark');
  newerIndex.default_audit_id = newerCandidate.audit_id;
  newerIndex.audits.unshift({
    audit_id: newerCandidate.audit_id,
    kind: 'latest_audit',
    status: 'FRESH',
    label: 'Latest Audit',
    date_label: 'Dec 3, 2026',
    audit_date_utc: '2026-12-03',
    short_note: '140 launches · new completed day',
    audit_url: './audits/audit-2026-12-03.json',
    catalog_url: './catalog/token-metadata-2026-12-03.json',
  });
  newerIndex.continuity = {
    sealed_benchmark_sha256: newerIndex.continuity.sealed_benchmark_sha256,
    latest_candidate_sha256: 'D'.repeat(64),
    latest_cohort_lock_sha256: 'A'.repeat(64),
    latest_evidence_lock_sha256: 'B'.repeat(64),
    latest_result_lock_sha256: 'C'.repeat(64),
  };

  const packet = buildPublicationPacket({
    candidate: fixtureCandidate,
    candidateBytes: fixtureCandidateBytes,
    handoff: fixtureHandoff,
    currentIndex: newerIndex,
    benchmark,
    date: '2026-12-02',
  });

  assert.equal(packet.index.default_audit_id, 'latest-audit-2026-12-03');
  assert.equal(packet.index.history.latest_verified_date_utc, '2026-12-03');
  assert.deepEqual(packet.index.continuity, newerIndex.continuity);
  const backfill = packet.index.audits.find((entry) => entry.audit_id === fixtureCandidate.audit_id);
  assert.equal(backfill.kind, 'verified_audit');
  assert.equal(backfill.status, 'VERIFIED');
});

test('historical audit UI labels are derived from index role without mutating immutable audit bytes', () => {
  const historicalEntry = {
    audit_id: currentAudit.audit_id,
    kind: 'verified_audit',
    status: 'VERIFIED',
    label: 'Verified Audit',
  };
  const ctx = auditContext(currentAudit, historicalEntry);
  assert.equal(ctx.badgeLabel, 'Verified audit');
  assert.equal(ctx.fresh, false);
  const pool = currentAudit.hero_cases.demotion.pool_address;
  const card = buildWinnerAudit(currentAudit, currentCatalog, pool, historicalEntry);
  assert.equal(card.scopeLabel, 'VERIFIED AUDIT · DEC 2, 2026');
});


test('historical token autopsy resolves presentation from the selected audit entry', async () => {
  const app = await readFile(resolve(root, 'public/assets/app.js'), 'utf8');
  assert.match(
    app,
    /function openTokenAutopsy[\s\S]*?auditContext\(state\.audit, state\.selectedAuditEntry\)/,
  );
});

test('valid audits are not required to manufacture hero cases', () => {
  const noHeroes = structuredClone(currentAudit);
  noHeroes.hero_cases = { demotion: null, promotion: null };
  const reveal = buildMechanismReveal(noHeroes, currentCatalog);
  assert.equal(reveal.heroes.demotion, null);
  assert.equal(reveal.heroes.promotion, null);
});

test('publication authority contains no favorable-result threshold gate', async () => {
  const source = await readFile(resolve(root, 'src/e105b/publication.mjs'), 'utf8');
  // Publication may verify candidate values against sealed analysis. What is forbidden is
  // using a favorable *fixed outcome* as publication control flow.
  assert.doesNotMatch(source, /market_to_capital_changed_count\s*(?:===|!==|>=|<=|>|<)\s*19\b/);
  assert.doesNotMatch(source, /market_to_chain_overlap_count\s*(?:===|!==|>=|<=|>|<)\s*19\b/);
  assert.doesNotMatch(source, /spearman_rho\s*(?:>=|>)\s*0\.(?:8|9)\d*/i);
  assert.doesNotMatch(source, /top20_overlap\s*(?:>=|>)\s*0\.(?:8|9)\d*/i);
  assert.doesNotMatch(source, /hero_kill_trigger/i);
  assert.match(source, /Intentionally no threshold on headline, overlap, correlation, inversion, or hero direction/);
});

test('scheduled workflow is dormant by default, uses repository secrets and has no PAT contract', async () => {
  const workflow = await readFile(resolve(root, '.github/workflows/living-audit.yml'), 'utf8');
  assert.match(workflow, /cron: '17 4 \* \* \*'/);
  assert.match(workflow, /cron: '43 10 \* \* \*'/);
  assert.match(workflow, /vars\.LIVING_AUDIT_ENABLED == 'true'/);
  assert.match(workflow, /secrets\.COINGECKO_API_KEY/);
  assert.match(workflow, /secrets\.SOLANA_RPC_URL/);
  assert.match(workflow, /permissions:\s+contents: write\s+actions: write/s);
  assert.doesNotMatch(workflow, /\bPERSONAL_ACCESS_TOKEN\b|github_pat_|ghp_/i);
  assert.match(workflow, /Full product CI before publication commit/);
  assert.match(workflow, /gh workflow run ci\.yml --ref main/);
});

test('publication diff guard enumerates individual untracked evidence files', async () => {
  const source = await readFile(resolve(root, 'src/e105b/verify-publication-diff.mjs'), 'utf8');
  assert.match(source, /--untracked-files=all/);
});

test('normal product build verifies Dec-2 baseline without owning the living Latest pointer', async () => {
  const source = await readFile(resolve(root, 'src/build-latest-audit.mjs'), 'utf8');
  assert.match(source, /LIVING_HISTORY_MUTATED=NO/);
  assert.doesNotMatch(source, /writeFile\(indexPath/);
});

test('audit picker keeps previous verified audits behind a secondary disclosure', async () => {
  const app = await readFile(resolve(root, 'public/assets/app.js'), 'utf8');
  const css = await readFile(resolve(root, 'public/assets/app.css'), 'utf8');
  assert.match(app, /Previous verified audits/);
  assert.match(app, /entry\.kind === 'verified_audit'/);
  assert.match(css, /\.audit-history/);
});

test('resilience verifier and living verifier are history-aware after publication', async () => {
  const e9 = await readFile(resolve(root, 'src/verify-e9.mjs'), 'utf8');
  assert.doesNotMatch(e9, /Object\.keys\(manifest\.files\)\.length\s*,\s*5/);
  assert.match(e9, /expectedResilienceUrls/);
  assert.match(e9, /auditIndex\.audits/);
  const verifyLiving = await readFile(resolve(root, 'src/verify-e105b.mjs'), 'utf8');
  assert.match(verifyLiving, /liveDefaultEntry/);
  assert.match(verifyLiving, /LIVING_DEFAULT_CONTRACT=PASS/);
});


test('previous verified audit is a third presentation state, not a locked benchmark', async () => {
  const historicalEntry = {
    audit_id: currentAudit.audit_id,
    kind: 'verified_audit',
    status: 'VERIFIED',
    label: 'Verified Audit',
  };
  const ctx = auditContext(currentAudit, historicalEntry);
  assert.equal(ctx.fresh, false);
  assert.equal(ctx.historical, true);
  assert.equal(ctx.locked, false);
  assert.equal(ctx.noteLabel, 'VERIFIED AUDIT');
  assert.equal(ctx.heroProof, '140 launches. Same locked method. Previously verified day.');
  assert.equal(ctx.marketKicker, 'VERIFIED AUDIT · DEC 2, 2026');
  assert.match(ctx.noteStrong, /Dec 2, 2026\. 140 launches\. Evidence sealed before publication\./);
  assert.match(ctx.scopeText, /140 selected; 15 graduated by 30s; 125 ungraduated; 121 market-observable/);
  assert.doesNotMatch(ctx.scopeText, /locked Meteora test set/i);
  assert.equal(ctx.evidenceTitle, 'A completed day, verified from sealed evidence.');

  const why = buildViewModel(currentAudit, currentCatalog, 'mechanism', historicalEntry);
  assert.match(why.mechanism.caveat, /completed Dec 2, 2026 verified audit/i);
  assert.doesNotMatch(why.mechanism.caveat, /fresh audit/i);

  const app = await readFile(resolve(root, 'public/assets/app.js'), 'utf8');
  assert.match(app, /TOKEN AUTOPSY · VERIFIED AUDIT/);
  assert.match(app, /This verified audit applied the same locked method to an earlier completed day/);
});
