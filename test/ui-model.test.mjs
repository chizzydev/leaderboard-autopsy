import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildViewModel, buildCapitalAutopsy, overlapCount, changedCount } from '../src/ui-model.mjs';

const root = resolve(import.meta.dirname, '..');
const audit = JSON.parse(await readFile(resolve(root, 'public/audits/sealed-benchmark.json'), 'utf8'));
const catalog = JSON.parse(await readFile(resolve(root, 'public/catalog/sealed-token-metadata.json'), 'utf8'));

test('token catalog covers all sealed pools exactly once', () => {
  assert.equal(catalog.row_count, 420);
  assert.equal(new Set(catalog.tokens.map((x) => x.pool_address)).size, 420);
  assert.deepEqual(new Set(catalog.tokens.map((x) => x.pool_address)), new Set(audit.rows.map((x) => x.pool_address)));
});

test('signature event derives 19 of 20 changed rather than hard-coding it', () => {
  assert.equal(overlapCount(audit, 'market', 'capital'), 1);
  assert.equal(changedCount(audit, 'market', 'capital'), 19);
  const vm = buildViewModel(audit, catalog, 'capital-autopsy');
  assert.equal(vm.comparison.headline, '19 of 20 winners changed');
  assert.equal(vm.leaderboard.length, 20);
});

test('native-price control derives 18 of 20 remaining', () => {
  assert.equal(overlapCount(audit, 'market', 'chain'), 18);
  const vm = buildViewModel(audit, catalog, 'chain');
  assert.equal(vm.comparison.headline, '18 of 20 price winners remain');
  assert.match(vm.comparison.detail, /two price rankings mostly agree/i);
});

test('capital autopsy preserves original Market Top 20 and exposes exactly one survivor', () => {
  const autopsy = buildCapitalAutopsy(audit, catalog);
  assert.deepEqual(autopsy.map((x) => x.poolAddress), audit.leaderboards.market_top20);
  assert.equal(autopsy.filter((x) => x.survives).length, 1);
  assert.equal(autopsy.filter((x) => !x.survives).length, 19);
  assert.ok(autopsy.every((x) => x.targetRank == null || Number.isInteger(x.targetRank)));
});

test('all three view models use real metadata and rank-specific metrics', () => {
  for (const view of ['market', 'chain', 'capital']) {
    const vm = buildViewModel(audit, catalog, view);
    assert.equal(vm.leaderboard.length, 20);
    assert.ok(vm.leaderboard.every((row) => row.symbol.length > 0));
    assert.ok(vm.leaderboard.every((row) => row.poolAddress.length > 30));
  }
  assert.match(buildViewModel(audit, catalog, 'market').leaderboard[0].metric, /%$/);
  assert.match(buildViewModel(audit, catalog, 'capital').leaderboard[0].metric, /SOL$/);
});

test('Solana check explains that the comparison is about ranking, not raw percentages', () => {
  const vm = buildViewModel(audit, catalog, 'chain');
  assert.match(vm.meta.metricNote, /ranking check, not a percentage check/i);
  assert.match(vm.meta.metricNote, /same launches still appear near the top/i);
});

test('mechanism reveal reproduces frozen within-vs-cross config decomposition', async () => {
  const { buildMechanismReveal } = await import('../src/ui-model.mjs');
  const mechanism = buildMechanismReveal(audit, catalog);
  assert.equal(mechanism.within.pairs, 4719);
  assert.equal(mechanism.within.inversionRate, 0);
  assert.equal(mechanism.cross.pairs, 74284);
  assert.equal(mechanism.cross.inversionRate, 0.515306122449);
  assert.equal(mechanism.delta, 0.515306122449);
});

test('mechanism hero cases are derived from frozen audit hero selection', async () => {
  const { buildMechanismReveal } = await import('../src/ui-model.mjs');
  const mechanism = buildMechanismReveal(audit, catalog);
  assert.equal(mechanism.heroes.demotion.poolAddress, audit.hero_cases.demotion.pool_address);
  assert.equal(mechanism.heroes.demotion.marketRank, 17);
  assert.equal(mechanism.heroes.demotion.capitalRank, 357);
  assert.equal(mechanism.heroes.promotion.poolAddress, audit.hero_cases.promotion.pool_address);
  assert.equal(mechanism.heroes.promotion.marketRank, 304);
  assert.equal(mechanism.heroes.promotion.capitalRank, 7);
  assert.match(mechanism.heroes.demotion.selectionRule, /Chosen automatically/i);
  assert.match(mechanism.heroes.promotion.selectionRule, /Chosen automatically/i);
});

test('Why stage explains the result in plain English while keeping the exact numbers', () => {
  const vm = buildViewModel(audit, catalog, 'mechanism');
  assert.equal(vm.mode, 'mechanism');
  assert.equal(vm.leaderboard.length, 0);
  assert.equal(vm.comparison.headline, 'Same setup: 0% changed order. Different setups: 51.53%.');
  assert.match(vm.meta.metricNote, /do they stay in the same order/i);
  assert.match(vm.mechanism.caveat, /Token-2022/i);
  assert.match(vm.mechanism.caveat, /not a prediction of future returns/i);
});
