import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDecimal } from '../src/rational.mjs';
import { metricStats } from '../src/metrics.mjs';

test('perfect agreement has rho=1, tau=1, zero inversion', () => {
  const r = [3,2,1].map((v,i) => ({ pool_address: `P${i}`, x: parseDecimal(v), y: parseDecimal(v) }));
  const m = metricStats(r, 'x', 'y');
  assert.equal(m.spearman_rho, 1);
  assert.equal(m.kendall_tau_b, 1);
  assert.equal(m.pairwise_inversion_rate, 0);
});

test('perfect reversal has rho=-1, tau=-1, full inversion', () => {
  const r = [3,2,1].map((v,i) => ({ pool_address: `P${i}`, x: parseDecimal(v), y: parseDecimal(4-v) }));
  const m = metricStats(r, 'x', 'y');
  assert.equal(m.spearman_rho, -1);
  assert.equal(m.kendall_tau_b, -1);
  assert.equal(m.pairwise_inversion_rate, 1);
});
