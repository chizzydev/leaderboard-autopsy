import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import crypto from 'node:crypto';
import { buildWinnerAudit, winnerAuditSvg } from '../src/ui-model.mjs';

const root = resolve(import.meta.dirname, '..');
const readJson = async rel => JSON.parse(await readFile(resolve(root, rel), 'utf8'));
const sha = async rel => crypto.createHash('sha256').update(await readFile(resolve(root, rel))).digest('hex').toUpperCase();
const latest = await readJson('public/audits/latest-audit-2026-12-02.json');
const latestCatalog = await readJson('public/catalog/latest-token-metadata-2026-12-02.json');
const benchmark = await readJson('public/audits/sealed-benchmark.json');
const benchmarkCatalog = await readJson('public/catalog/sealed-token-metadata.json');
const freshDemotion = latest.hero_cases.demotion.pool_address;
const sealedDemotion = benchmark.hero_cases.demotion.pool_address;

test('fresh deterministic Winner Audit keeps #1 → #111 with Solana price #1', () => {
  const w = buildWinnerAudit(latest, latestCatalog, freshDemotion);
  assert.equal(w.price.rankLabel, '#1');
  assert.equal(w.capital.rankLabel, '#111');
  assert.equal(w.chain.rankLabel, '#1');
  assert.match(w.takeaway, /Both price measures put this launch in their Top 20/);
  assert.match(w.takeaway, /ranked it #111/);
});

test('fresh Winner Audit carries the exact audit-wide 19/20 context', () => {
  const w = buildWinnerAudit(latest, latestCatalog, freshDemotion);
  assert.equal(w.changedCount, 19);
  assert.equal(w.changedLabel, '19 of 20');
  assert.equal(w.chainOverlap, 19);
  assert.equal(w.chainOverlapLabel, '19 of 20');
});

test('Winner Audit keeps exact same-vs-different setup mechanism context', () => {
  const w = buildWinnerAudit(latest, latestCatalog, freshDemotion);
  assert.equal(w.sameSetupLabel, '0%');
  assert.equal(w.sameSetupPairs, 552);
  assert.equal(w.differentSetupLabel, '56.88%');
  assert.equal(w.differentSetupPairs, 7197);
});

test('share text is scoped, useful and not a trading claim', () => {
  const w = buildWinnerAudit(latest, latestCatalog, freshDemotion);
  assert.match(w.shareText, /Dec 2, 2026 audit/);
  assert.match(w.shareText, /#1 by CoinGecko price change/);
  assert.match(w.shareText, /#111 by SOL in its Meteora launch curve after 30 seconds/);
  assert.match(w.shareText, /19 of 20 price winners changed/);
  assert.match(w.shareText, /not a trading signal/i);
  assert.doesNotMatch(w.shareText, /true demand|manipulation|buy now|sell now|price target/i);
});

test('locked benchmark Winner Audit stays scoped to Nov 28–30 and preserves #17 → #357', () => {
  const w = buildWinnerAudit(benchmark, benchmarkCatalog, sealedDemotion);
  assert.match(w.scopeLabel, /LOCKED TEST SET/);
  assert.match(w.scope, /Nov 28–30, 2026 locked test set/);
  assert.equal(w.price.rankLabel, '#17');
  assert.equal(w.capital.rankLabel, '#357');
  assert.match(w.shareText, /Nov 28–30, 2026 locked test set/);
});

test('Winner Audit exposes exact proof locks from the selected audit', () => {
  const w = buildWinnerAudit(latest, latestCatalog, freshDemotion);
  assert.equal(w.proof.cohort, latest.methodology.cohort_lock_sha256);
  assert.equal(w.proof.evidence, latest.methodology.evidence_lock_sha256);
  assert.equal(w.proof.result, latest.methodology.result_lock_sha256);
});

test('share SVG is deterministic 1200×740 and carries the rank story', () => {
  const w = buildWinnerAudit(latest, latestCatalog, freshDemotion);
  const a = winnerAuditSvg(w);
  const b = winnerAuditSvg(w);
  assert.equal(a, b);
  assert.match(a, /width="1200" height="740"/);
  assert.match(a, />#1</);
  assert.match(a, />#111</);
  assert.match(a, /19\/20 price winners leave the reserve Top 20/);
  assert.match(a, /19\/20 stay in the native price Top 20/);
  assert.match(a, /121 market-observable/);
  assert.match(a, /125 ungraduated/);
});

test('share SVG contains scope, attribution and proof but no unsupported claim', () => {
  const svg = winnerAuditSvg(buildWinnerAudit(latest, latestCatalog, freshDemotion));
  assert.match(svg, /LATEST AUDIT · DEC 2, 2026/);
  assert.match(svg, /CoinGecko API/);
  assert.match(svg, /Cohort .*Evidence .*Result/);
  assert.match(svg, /Not a trading signal or prediction/);
  assert.doesNotMatch(svg, /true demand|manipulation|CoinGecko was wrong|price target|buy now/i);
});

test('Winner Audit filename is deterministic and filesystem-safe', () => {
  const w = buildWinnerAudit(latest, latestCatalog, freshDemotion);
  assert.match(w.fileName, /^leaderboard-autopsy-[a-z0-9-]+-2026-12-02\.svg$/);
  assert.doesNotMatch(w.fileName, /[\\/:*?"<>|]/);
});

test('public HTML keeps Winner Audit secondary to the four-stage path', async () => {
  const html = await readFile(resolve(root, 'public/index.html'), 'utf8');
  assert.match(html, /WINNER AUDIT/);
  assert.match(html, /Save share card \(\.svg\)/);
  assert.equal([...html.matchAll(/class="view-tab/g)].length, 4);
  assert.doesNotMatch(html, /data-stage="winner/);
});

test('browser implementation generates and saves the share card locally', async () => {
  const js = await readFile(resolve(root, 'public/assets/app.js'), 'utf8');
  assert.match(js, /winnerAuditSvg\(state\.currentWinnerAudit\)/);
  assert.match(js, /new Blob\(\[svg\]/);
  assert.match(js, /URL\.createObjectURL\(blob\)/);
  assert.match(js, /link\.download = state\.currentWinnerAudit\.fileName/);
  assert.doesNotMatch(js, /html2canvas|screenshot service|cloudinary|imgur/i);
});

test('browser copy action copies only the derived Winner Audit share text and parents stay byte-identical', async () => {
  const js = await readFile(resolve(root, 'public/assets/app.js'), 'utf8');
  assert.match(js, /navigator\.clipboard\.writeText\(state\.currentWinnerAudit\.shareText\)/);
  assert.equal(await sha('public/audits/latest-audit-2026-12-02.json'), 'B7000F602A6AAE5D59FF2C003170957EDF2905F0D6E3594CAB446E4F890F9927');
  assert.equal(await sha('public/audits/sealed-benchmark.json'), '70FA47D6C1D190F189D55E019171AF7C26DD233733255948F70F65FA8C80F7B5');
});
