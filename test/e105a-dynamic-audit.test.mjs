import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { auditContext, buildMechanismReveal, buildReplicationNote, buildTokenAutopsy, buildWinnerAudit } from '../src/ui-model.mjs';
import { auditFileToken, auditScopeLabel, auditScopePhrase, formatAuditDateRange } from '../src/audit-meta.js';

const root = resolve(import.meta.dirname, '..');
const fresh = JSON.parse(await readFile(resolve(root, 'public/audits/latest-audit-2026-12-02.json'), 'utf8'));
const catalog = JSON.parse(await readFile(resolve(root, 'public/catalog/latest-token-metadata-2026-12-02.json'), 'utf8'));
const index = JSON.parse(await readFile(resolve(root, 'public/audits/index.json'), 'utf8'));
const benchmark = JSON.parse(await readFile(resolve(root, 'public/audits/sealed-benchmark.json'), 'utf8'));

function futureAudit(date = '2026-12-09') {
  const a = structuredClone(fresh);
  a.audit_id = `latest-audit-${date}`;
  a.title = `Latest Audit — ${date} UTC`;
  a.freshness.audit_date_utc = date;
  a.cohort.dates_utc = [date];
  for (const row of a.rows) row.date_utc = date;
  return a;
}

function setChangedCount(audit, changed) {
  const market = [...audit.leaderboards.market_top20];
  const desiredOverlap = 20 - changed;
  const outside = audit.leaderboards.capital_top20.filter((pool) => !market.includes(pool));
  assert.ok(outside.length >= changed, 'fixture needs enough non-market capital winners');
  audit.leaderboards.capital_top20 = [...market.slice(0, desiredOverlap), ...outside.slice(0, changed)];
}

test('audit metadata derives a future completed date without Dec-2 knowledge', () => {
  const audit = futureAudit();
  const ctx = auditContext(audit);
  assert.equal(ctx.dateLabel, 'Dec 9, 2026');
  assert.equal(ctx.shortDateLabel, 'Dec 9');
  assert.equal(ctx.marketKicker, 'FRESH AUDIT · DEC 9, 2026');
  assert.match(ctx.scopeText, /Dec 9, 2026/);
  assert.match(ctx.evidenceBody, /^This Dec 9 audit reused/);
  assert.equal(auditFileToken(audit), '2026-12-09');
  assert.equal(auditScopePhrase(audit), 'the Dec 9, 2026 audit');
  assert.equal(auditScopeLabel(audit), 'LATEST AUDIT · DEC 9, 2026');
});

test('Claim Check, Winner Audit and Why caveat inherit the selected future audit date', () => {
  const audit = futureAudit();
  const pool = audit.hero_cases.demotion.pool_address;
  const autopsy = buildTokenAutopsy(audit, catalog, pool);
  const winner = buildWinnerAudit(audit, catalog, pool);
  const why = buildMechanismReveal(audit, catalog);
  assert.match(autopsy.supportedClaim, /Dec 9, 2026 audit/);
  assert.doesNotMatch(autopsy.supportedClaim, /Dec 2/);
  assert.equal(winner.scopeLabel, 'LATEST AUDIT · DEC 9, 2026');
  assert.match(winner.fileName, /-2026-12-09\.svg$/);
  assert.match(winner.shareText, /Dec 9, 2026 audit/);
  assert.match(why.caveat, /completed Dec 9, 2026 fresh audit/);
});

test('replication note reports an inconvenient future result instead of pretending it repeated 19/20', () => {
  const audit = futureAudit();
  setChangedCount(audit, 8);
  const note = buildReplicationNote(audit, index);
  assert.equal(note.strong, 'The original locked test set also changed 19 of 20.');
  assert.equal(note.text, 'Same locked analysis math, separate cohort. The Dec 9 audit changed 8 of 20 while the benchmark changed 19 of 20.');
});

test('locked benchmark range formatting remains unchanged', () => {
  assert.equal(formatAuditDateRange(benchmark), 'Nov 28–30, 2026');
  assert.equal(auditFileToken(benchmark), '2026-11-28_30');
  assert.equal(auditScopePhrase(benchmark), 'the Nov 28–30, 2026 locked test set');
  assert.equal(auditScopeLabel(benchmark), 'LOCKED TEST SET · NOV 28–30, 2026');
});

test('audit index carries benchmark comparison metadata separately from current audit outcome', () => {
  assert.equal(index.reference_benchmark.audit_id, benchmark.audit_id);
  assert.equal(index.reference_benchmark.market_to_capital_changed_count, 19);
  assert.ok(index.audits.some((entry) => entry.audit_id === fresh.audit_id));
  assert.ok(index.audits.some((entry) => entry.audit_id === index.default_audit_id && entry.kind !== 'sealed_benchmark'));
});
