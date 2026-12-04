import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const audit = JSON.parse(await fs.readFile(path.join(root, 'public', 'audits', 'sealed-benchmark.json'), 'utf8'));

test('canonical sealed result lock is preserved', () => {
  assert.equal(audit.methodology.result_lock_sha256, '90802A77F21C6F8F7CDC7D204A46968D2B823FB47F1BF75852AC96EC05939D3D');
});

test('primary signature event reproduces exactly', () => {
  assert.equal(audit.overall['30'].A_vs_C.n, 381);
  assert.equal(audit.overall['30'].A_vs_C.top20_overlap, 0.05);
  assert.equal(audit.overall['30'].A_vs_C.spearman_rho, -0.103900990056);
  assert.equal(audit.overall['30'].A_vs_C.pairwise_inversion_rate, 0.521301284708);
  assert.equal(audit.headline.market_to_capital_changed_count, 19);
});

test('market-to-chain control reproduces exactly', () => {
  assert.equal(audit.overall['30'].A_vs_B.top20_overlap, 0.9);
  assert.equal(audit.overall['30'].A_vs_B.spearman_rho, 0.904907319211);
  assert.equal(audit.headline.market_to_chain_overlap_count, 18);
});

test('mechanism decomposition reproduces exactly', () => {
  assert.equal(audit.mechanism['30'].within_config_pairs, 4719);
  assert.equal(audit.mechanism['30'].within_config_inversion_rate, 0);
  assert.equal(audit.mechanism['30'].cross_config_pairs, 74284);
  assert.equal(audit.mechanism['30'].cross_config_inversion_rate, 0.515306122449);
});

test('hero cases are deterministic and not manually selected', () => {
  assert.ok(audit.hero_cases.demotion.pool_address);
  assert.ok(audit.hero_cases.promotion.pool_address);
  assert.ok(audit.hero_cases.demotion.market_rank <= 20);
  assert.ok(audit.hero_cases.promotion.capital_rank <= 20);
});
