import { FRESH_CONTRACT, EFFECT_FIELD_PATTERNS } from './constants.mjs';
import { sha256Text } from './hash.mjs';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function selectionHash(dateUtc, poolAddress, protocolLock = FRESH_CONTRACT.parent_protocol_lock_sha256) {
  if (!DATE_RE.test(dateUtc)) throw new Error(`invalid UTC date: ${dateUtc}`);
  if (!poolAddress) throw new Error('pool_address required');
  return sha256Text(`${protocolLock}${dateUtc}${poolAddress}`);
}

export function isAllowedTokenType(v) {
  return FRESH_CONTRACT.token_types_allowed.some(x => String(x) === String(v));
}

export function classifyStaticEligibility(row) {
  const reasons = [];
  if (row.quote_mint !== FRESH_CONTRACT.quote_mint) reasons.push('QUOTE_NOT_WSOL');
  if (Number(row.transfer_fee_bps) !== FRESH_CONTRACT.transfer_fee_bps_required) reasons.push('TRANSFER_FEE_NONZERO');
  if (!isAllowedTokenType(row.token_type)) reasons.push('UNSUPPORTED_TOKEN_TYPE');
  if (Number(row.migration_threshold_lamports) < FRESH_CONTRACT.migration_threshold_lamports_min) reasons.push('MIGRATION_THRESHOLD_LT_1_SOL');
  if (row.native_state_valid !== true) reasons.push('INVALID_NATIVE_STATE');
  return { eligible: reasons.length === 0, reasons };
}

export function hasEffectField(row) {
  return Object.keys(row).some(key => EFFECT_FIELD_PATTERNS.some(rx => rx.test(key)));
}

export function stripToEffectBlindIdentity(row) {
  const keep = [
    'pool_address','base_mint','quote_mint','pool_created_at','date_utc','network','dex_id',
    'config_address','token_type','transfer_fee_bps','migration_threshold_lamports',
    'native_state_valid','native_creator','economic_config_signature'
  ];
  return Object.fromEntries(keep.filter(k => row[k] !== undefined).map(k => [k,row[k]]));
}

export function assertEffectBlindRows(rows) {
  for (const row of rows) {
    if (hasEffectField(row)) throw new Error(`effect field persisted for ${row.pool_address || 'unknown pool'}`);
  }
}

export function selectStaticCohort(rows, { dateUtc, target = FRESH_CONTRACT.target_per_utc_date } = {}) {
  if (!DATE_RE.test(dateUtc || '')) throw new Error('dateUtc must be YYYY-MM-DD');
  const seenPools = new Set();
  const seenMints = new Set();
  const classified = [];
  for (const source of rows) {
    const row = stripToEffectBlindIdentity(source);
    if (row.date_utc !== dateUtc) continue;
    if (!row.pool_address || !row.base_mint) continue;
    if (seenPools.has(row.pool_address)) continue;
    seenPools.add(row.pool_address);
    const staticStatus = classifyStaticEligibility(row);
    classified.push({
      ...row,
      selection_hash: selectionHash(dateUtc, row.pool_address),
      eligible: staticStatus.eligible,
      exclusion_reasons: staticStatus.reasons
    });
  }
  classified.sort((a,b) => a.selection_hash.localeCompare(b.selection_hash) || a.pool_address.localeCompare(b.pool_address));
  const selected = [];
  for (const row of classified) {
    if (!row.eligible) continue;
    if (seenMints.has(row.base_mint)) continue;
    selected.push({ ...row, selection_ordinal: selected.length + 1 });
    seenMints.add(row.base_mint);
    if (selected.length === target) break;
  }
  return {
    date_utc: dateUtc,
    target,
    discovered: classified.length,
    selected,
    complete: selected.length === target,
    insufficient: selected.length < target,
    consumed_through_hash: selected.at(-1)?.selection_hash ?? null
  };
}
