import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildTokenAutopsy } from '../src/ui-model.mjs';

const root = resolve(import.meta.dirname, '..');
const latest = JSON.parse(await readFile(resolve(root, 'public/audits/latest-audit-2026-12-02.json'), 'utf8'));
const latestCatalog = JSON.parse(await readFile(resolve(root, 'public/catalog/latest-token-metadata-2026-12-02.json'), 'utf8'));
const benchmark = JSON.parse(await readFile(resolve(root, 'public/audits/sealed-benchmark.json'), 'utf8'));
const benchmarkCatalog = JSON.parse(await readFile(resolve(root, 'public/catalog/sealed-token-metadata.json'), 'utf8'));

const freshDemotion = latest.hero_cases.demotion.pool_address;
const freshPromotion = latest.hero_cases.promotion.pool_address;
const sealedDemotion = benchmark.hero_cases.demotion.pool_address;

test('fresh deterministic demotion autopsy is #1 by price and #111 by SOL in curve', () => {
  const a = buildTokenAutopsy(latest, latestCatalog, freshDemotion);
  assert.equal(a.marketRank, 1);
  assert.equal(a.capitalRank, 111);
  assert.equal(a.chainRank, 1);
  assert.match(a.summary, /Price put .* in the Top 20/i);
  assert.match(a.summary, /#111/);
});

test('fresh deterministic promotion autopsy is #110 by price and #4 by SOL in curve', () => {
  const a = buildTokenAutopsy(latest, latestCatalog, freshPromotion);
  assert.equal(a.marketRank, 110);
  assert.equal(a.capitalRank, 4);
  assert.match(a.summary, /outside the Top 20/i);
  assert.match(a.summary, /#4/);
});

test('supported claim is scoped to the selected fresh audit and reports all three ranks', () => {
  const a = buildTokenAutopsy(latest, latestCatalog, freshDemotion);
  assert.match(a.supportedClaim, /Dec 2, 2026 audit/);
  assert.match(a.supportedClaim, /ranked #1 by CoinGecko price change/);
  assert.match(a.supportedClaim, /#111 by SOL in its Meteora launch curve after 30 seconds/);
  assert.match(a.supportedClaim, /#1 by Solana-native price change/);
});

test('benchmark supported claim stays scoped to the locked Nov 28–30 test set', () => {
  const a = buildTokenAutopsy(benchmark, benchmarkCatalog, sealedDemotion);
  assert.match(a.supportedClaim, /Nov 28–30, 2026 locked test set/);
  assert.match(a.supportedClaim, /ranked #17 by CoinGecko price change/);
  assert.match(a.supportedClaim, /#357 by SOL in its Meteora launch curve after 30 seconds/);
});

test('claim boundary rejects demand, manipulation, sponsor blame and prediction claims', () => {
  const a = buildTokenAutopsy(latest, latestCatalog, freshDemotion);
  assert.match(a.claimBoundary, /does not prove total demand/i);
  assert.match(a.claimBoundary, /manipulation/i);
  assert.match(a.claimBoundary, /CoinGecko was wrong/i);
  assert.match(a.claimBoundary, /what the token will do next/i);
});

test('autopsy exposes activity counts without inventing a score', () => {
  const a = buildTokenAutopsy(latest, latestCatalog, freshDemotion);
  assert.equal(a.nativeSwaps, 12);
  assert.equal(a.visibleTrades, 12);
  assert.equal(typeof a.uniqueVisibleTraders, 'number');
  assert.equal('score' in a, false);
});

test('setup group size is derived from exact setup identity', () => {
  const a = buildTokenAutopsy(latest, latestCatalog, freshDemotion);
  const row = latest.rows.find((r) => r.pool_address === freshDemotion);
  const expected = latest.rows.filter((r) => r.economic_config_signature === row.economic_config_signature).length;
  assert.equal(a.setupGroupSize, expected);
  assert.ok(a.setupGroupSize >= 1);
});

test('observation note reflects the actual per-token divergence flag', () => {
  const clean = latest.rows.find((r) => r.market_observable && !r.observation_divergent);
  const a = buildTokenAutopsy(latest, latestCatalog, clean.pool_address);
  assert.equal(a.observationDivergent, false);
  assert.match(a.observationNote, /No market-vs-chain observation difference was flagged/i);
  const divergent = latest.rows.find((r) => r.observation_divergent);
  if (divergent) {
    const b = buildTokenAutopsy(latest, latestCatalog, divergent.pool_address);
    assert.equal(b.observationDivergent, true);
    assert.match(b.observationNote, /extra caution/i);
  }
});

test('technical proof keeps exact pool, mint and setup ID available behind details', () => {
  const a = buildTokenAutopsy(latest, latestCatalog, freshDemotion);
  assert.equal(a.technical.poolAddress, freshDemotion);
  assert.ok(a.technical.baseMint);
  assert.match(a.technical.setupId, /^[A-F0-9]{64}$/);
});

test('public HTML keeps Token Autopsy secondary to the four-stage path', async () => {
  const html = await readFile(resolve(root, 'public/index.html'), 'utf8');
  assert.match(html, /TOKEN AUTOPSY/);
  assert.match(html, /CLAIM CHECK/);
  assert.match(html, /What can you safely say\?/);
  const mainStages = [...html.matchAll(/class="view-tab/g)].length;
  assert.equal(mainStages, 4);
  assert.doesNotMatch(html, /data-stage="autopsy"/);
});

test('public app exposes autopsy from rows and hero cases without runtime APIs', async () => {
  const js = await readFile(resolve(root, 'public/assets/app.js'), 'utf8');
  assert.match(js, /Open autopsy/);
  assert.match(js, /Open token autopsy/);
  assert.match(js, /buildTokenAutopsy/);
  assert.doesNotMatch(js, /SOLANA_RPC_URL|COINGECKO_API_KEY|getSignaturesForAddress|getTransaction/);
});

test('Claim Check copies only the derived supported sentence', async () => {
  const js = await readFile(resolve(root, 'public/assets/app.js'), 'utf8');
  assert.match(js, /navigator\.clipboard\.writeText\(state\.currentAutopsy\.supportedClaim\)/);
  assert.doesNotMatch(js, /Buy now|Sell now|price target|trading score/i);
});
