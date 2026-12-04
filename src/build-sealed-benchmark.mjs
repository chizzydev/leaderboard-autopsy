#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv } from './csv.mjs';
import { normalizeState, comparisonRows } from './model.mjs';
import { metricStats, mechanismStats, ordinalRanks } from './metrics.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const fixture = path.join(root, 'fixtures', 'sealed-benchmark');
const outPath = path.join(root, 'public', 'audits', 'sealed-benchmark.json');

const sourceRows = parseCsv(await fs.readFile(path.join(fixture, 'pool_horizon_states.csv'), 'utf8'));
const states = sourceRows.map(normalizeState);
if (states.length !== 1260) throw new Error(`expected 1260 horizon states, got ${states.length}`);

const byHorizon = new Map([30, 60, 120].map(h => [h, states.filter(r => r.horizon_seconds === h)]));
const overall = {}, mechanism = {};
for (const h of [30, 60, 120]) {
  const hs = byHorizon.get(h);
  overall[h] = {};
  for (const comp of ['A_vs_C', 'B_vs_C', 'A_vs_B']) overall[h][comp] = metricStats(comparisonRows(hs, comp), 'x', 'y');
  mechanism[h] = mechanismStats(hs.filter(r => r.active_through_horizon));
}

const primary = byHorizon.get(30);
const marketRows = primary.filter(r => r.active_through_horizon && r.board_a_observable);
const chainRows = primary.filter(r => r.active_through_horizon);
const marketRanks = ordinalRanks(marketRows.map(r => ({ ...r, value: r.A })), 'value');
const chainRanks = ordinalRanks(chainRows.map(r => ({ ...r, value: r.B })), 'value');
const capitalRanks = ordinalRanks(chainRows.map(r => ({ ...r, value: r.C })), 'value');
const marketTop20 = overall[30].A_vs_C.top20_x;
const capitalTop20 = overall[30].A_vs_C.top20_y;
const capitalTopSet = new Set(capitalTop20), marketTopSet = new Set(marketTop20);

const heroDemotion = marketTop20
  .map(pool => ({ pool_address: pool, market_rank: marketRanks.get(pool), capital_rank: capitalRanks.get(pool) }))
  .filter(x => x.capital_rank != null)
  .sort((a, b) => (b.capital_rank - b.market_rank) - (a.capital_rank - a.market_rank) || a.pool_address.localeCompare(b.pool_address))[0];

const heroPromotion = capitalTop20
  .filter(pool => !marketTopSet.has(pool))
  .map(pool => ({ pool_address: pool, market_rank: marketRanks.get(pool) ?? null, capital_rank: capitalRanks.get(pool) }))
  .sort((a, b) => {
    const ar = a.market_rank ?? Number.POSITIVE_INFINITY, br = b.market_rank ?? Number.POSITIVE_INFINITY;
    return (br - b.capital_rank) - (ar - a.capital_rank) || a.pool_address.localeCompare(b.pool_address);
  })[0];

const compactRows = primary.map(r => ({
  pool_address: r.pool_address,
  date_utc: r.date_utc,
  token_type: r.token_type,
  economic_config_signature: r.economic_config_signature,
  active: r.active_through_horizon,
  market_observable: r.board_a_observable,
  observation_divergent: r.observation_divergent,
  market_return: r.A_return,
  chain_return: r.B_return,
  retained_sol: r.C_sol,
  market_rank: marketRanks.get(r.pool_address) ?? null,
  chain_rank: chainRanks.get(r.pool_address) ?? null,
  capital_rank: capitalRanks.get(r.pool_address) ?? null,
  native_swaps: r.native_swaps,
  visible_trades: r.mapped_visible_trades,
  visible_signatures: r.mapped_visible_signatures,
  unique_visible_traders: r.unique_visible_traders
}));

const resultLock = JSON.parse(await fs.readFile(path.join(fixture, 'r3c-result-lock.json'), 'utf8'));
const audit = {
  schema_version: 'leaderboard-autopsy.audit.v1',
  audit_id: 'sealed-benchmark-2026-11-28_30',
  kind: 'sealed_benchmark',
  status: 'SEALED',
  title: 'Sealed Benchmark — Nov 28–30, 2026 UTC',
  primary_horizon_seconds: 30,
  horizons_seconds: [30, 60, 120],
  methodology: {
    protocol_lock_sha256: '5BAAEA5DF1FD562369F0CE284DD6109A64B0030CFAB96478F91ED0D5D6263CE7',
    implementation_annex_lock_sha256: 'D298B2992FDE905E86D0F51582A8742AFE87B016DD4633C6C245B53062F66D3C',
    cohort_lock_sha256: '50ADC78C7CB1204ECD66AC850CFF7E9CE09A4417BAF7167A8EBB03A60EA85A63',
    evidence_lock_sha256: '53254C423BC915B7C178426527406658BA69D5B37E1DAAAD0C7556244B88A767',
    analysis_implementation_lock_sha256: 'BC0FD8E44E4D32D4168F6A1704B8925E1265E681CD3F1250BF6EF8D064774C04',
    result_lock_sha256: resultLock.result_lock_sha256
  },
  cohort: {
    sealed_pools: 420,
    dates_utc: ['2026-11-28', '2026-11-29', '2026-11-30'],
    primary_bc_risk_set: overall[30].B_vs_C.n,
    primary_market_observable: overall[30].A_vs_C.n
  },
  headline: {
    market_to_capital_top20_overlap_count: Math.round(overall[30].A_vs_C.top20_overlap * 20),
    market_to_capital_changed_count: 20 - Math.round(overall[30].A_vs_C.top20_overlap * 20),
    market_to_chain_overlap_count: Math.round(overall[30].A_vs_B.top20_overlap * 20),
    market_to_chain_changed_count: 20 - Math.round(overall[30].A_vs_B.top20_overlap * 20)
  },
  overall,
  mechanism,
  leaderboards: {
    market_top20: marketTop20,
    chain_top20: overall[30].A_vs_B.top20_y,
    capital_top20: capitalTop20
  },
  hero_cases: { demotion: heroDemotion, promotion: heroPromotion },
  caveats: {
    config_balanced_attenuation: true,
    token_type_concentration: 'Primary inversion is concentrated in the dominant Token-2022 population; do not generalize universally across all Solana launch types.',
    retained_capital_semantics: 'retained_sol is protocol-native retained wSOL quote capital, not a universal measure of true demand or future returns.'
  },
  rows: compactRows
};

await fs.mkdir(path.dirname(outPath), { recursive: true });
await fs.writeFile(outPath, JSON.stringify(audit, null, 2) + '\n');
console.log(`BUILT=${outPath}`);
console.log(`MARKET_TO_CAPITAL_CHANGED=${audit.headline.market_to_capital_changed_count}`);
console.log(`MARKET_TO_CHAIN_REMAIN=${audit.headline.market_to_chain_overlap_count}`);
console.log(`HERO_DEMOTION=${heroDemotion.pool_address}:${heroDemotion.market_rank}->${heroDemotion.capital_rank}`);
console.log(`HERO_PROMOTION=${heroPromotion.pool_address}:${heroPromotion.market_rank ?? 'UNOBSERVABLE'}->${heroPromotion.capital_rank}`);
