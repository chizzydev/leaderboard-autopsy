import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { auditContext, buildReplicationNote, buildTokenAutopsy, buildWinnerAudit } from './ui-model.mjs';

const root = resolve(import.meta.dirname, '..');
const read = (p) => readFile(resolve(root, p), 'utf8');
const json = async (p) => JSON.parse(await read(p));

const latest = await json('public/audits/latest-audit-2026-12-02.json');
const catalog = await json('public/catalog/latest-token-metadata-2026-12-02.json');
const index = await json('public/audits/index.json');
const html = await read('public/index.html');
const app = await read('public/assets/app.js');
const uiSource = await read('src/ui-model.mjs');
const uiBrowser = await read('public/assets/ui-model.js');
const metaSource = await read('src/audit-meta.js');
const metaBrowser = await read('public/assets/audit-meta.js');
const latestBuilder = await read('src/build-latest-audit.mjs');
const resilienceBuilder = await read('src/build-resilience-manifest.mjs');

assert.equal(uiBrowser, uiSource, 'Browser UI model must be generated from source');
assert.equal(metaBrowser, metaSource, 'Browser audit metadata contract must be generated from source');

for (const [name, text] of [
  ['ui model', uiSource],
  ['browser app', app],
  ['static HTML', html],
]) {
  assert.doesNotMatch(text, /Dec 2, 2026|2026-12-02|The original locked test set also changed 19 of 20/,
    `${name} still contains a current-audit presentation hardcode`);
}

assert.doesNotMatch(latestBuilder, /market_to_capital_changed_count\s*!==\s*19|market_to_chain_overlap_count\s*!==\s*19/,
  'Latest-audit builder must not require a favorable headline outcome');
assert.doesNotMatch(latestBuilder, /'2026-12-02'|"2026-12-02"/,
  'Latest-audit builder must derive its date from the candidate');
assert.doesNotMatch(resilienceBuilder, /latest-audit-2026-12-02|latest-token-metadata-2026-12-02/,
  'Resilience builder must discover completed payloads from the audit index');
assert.match(resilienceBuilder, /for \(const entry of index\.audits\)/);

const ctx = auditContext(latest);
assert.equal(ctx.dateLabel, 'Dec 2, 2026');
assert.equal(ctx.shortDateLabel, 'Dec 2');
assert.equal(ctx.fileToken, '2026-12-02');

const heroPool = latest.hero_cases.demotion.pool_address;
const autopsy = buildTokenAutopsy(latest, catalog, heroPool);
const winner = buildWinnerAudit(latest, catalog, heroPool);
assert.match(autopsy.supportedClaim, /Dec 2, 2026 audit/);
assert.equal(winner.scopeLabel, 'LATEST AUDIT · DEC 2, 2026');
assert.match(winner.fileName, /-2026-12-02\.svg$/);

const replication = buildReplicationNote(latest, index);
assert.equal(replication.strong, 'The original locked test set also changed 19 of 20.');
assert.equal(replication.text, 'Same locked analysis math, separate cohort. The Dec 2 audit repeated the headline result without replacing the benchmark.');

console.log('E10_5_A_VERIFY=PASS');
console.log('DYNAMIC_AUDIT_CONTEXT=PASS');
console.log('NO_CURRENT_DATE_PRESENTATION_HARDCODE=PASS');
console.log('OUTCOME_BLIND_LATEST_BUILDER=PASS');
console.log('INDEX_DRIVEN_RESILIENCE=PASS');
