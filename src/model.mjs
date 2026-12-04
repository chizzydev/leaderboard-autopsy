import { parseDecimal } from './rational.mjs';

const bool = v => String(v).toLowerCase() === 'true';
const int = v => Number.parseInt(v, 10);

export function normalizeState(row) {
  const active = bool(row.active_through_horizon);
  const aObservable = bool(row.board_a_observable);
  return {
    pool_address: row.pool_address,
    date_utc: row.date_utc,
    token_type: row.token_type,
    economic_config_signature: row.economic_config_signature,
    native_creator: row.native_creator,
    horizon_seconds: int(row.horizon_seconds),
    active_through_horizon: active,
    board_a_observable: aObservable,
    observation_divergent: bool(row.observation_divergent),
    native_swaps: int(row.native_swaps),
    mapped_visible_trades: int(row.mapped_visible_trades),
    mapped_visible_signatures: int(row.mapped_visible_signatures),
    unique_visible_traders: int(row.unique_visible_traders),
    A: aObservable && row.A_return ? parseDecimal(row.A_return) : null,
    B: active && row.B_return ? parseDecimal(row.B_return) : null,
    C: active && row.C_sol ? parseDecimal(row.C_sol) : null,
    A_return: row.A_return || null,
    B_return: row.B_return || null,
    C_sol: row.C_sol || null
  };
}

export function comparisonRows(states, comparison) {
  if (comparison === 'A_vs_C') return states.filter(r => r.active_through_horizon && r.board_a_observable).map(r => ({ ...r, x: r.A, y: r.C }));
  if (comparison === 'B_vs_C') return states.filter(r => r.active_through_horizon).map(r => ({ ...r, x: r.B, y: r.C }));
  if (comparison === 'A_vs_B') return states.filter(r => r.active_through_horizon && r.board_a_observable).map(r => ({ ...r, x: r.A, y: r.B }));
  throw new Error(`unknown comparison ${comparison}`);
}
