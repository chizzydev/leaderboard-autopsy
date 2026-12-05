import crypto from 'node:crypto';

export const LIVING_AUDIT_VERSION = 'leaderboard-autopsy.living-audit.v1.1';
export const METHOD_VERSION = 'meteora-dbc-wsol-e6b-v1';
export const TARGET_POOLS = 140;
export const PROTOCOL_LOCK = '5BAAEA5DF1FD562369F0CE284DD6109A64B0030CFAB96478F91ED0D5D6263CE7';
export const ANNEX_LOCK = 'D298B2992FDE905E86D0F51582A8742AFE87B016DD4633C6C245B53062F66D3C';
export const ANALYSIS_SEMANTICS_LOCK = 'BC0FD8E44E4D32D4168F6A1704B8925E1265E681CD3F1250BF6EF8D064774C04';
export const SEALED_BENCHMARK_SHA = '70FA47D6C1D190F189D55E019171AF7C26DD233733255948F70F65FA8C80F7B5';

export function sha256(bytes) {
  return crypto.createHash('sha256').update(bytes).digest('hex').toUpperCase();
}

export function requireUtcDate(value) {
  const date = String(value ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Audit date must be YYYY-MM-DD: ${value}`);
  const ms = Date.parse(`${date}T00:00:00.000Z`);
  if (!Number.isFinite(ms)) throw new Error(`Invalid UTC date: ${date}`);
  const roundTrip = new Date(ms).toISOString().slice(0, 10);
  if (roundTrip !== date) throw new Error(`Invalid UTC date: ${date}`);
  return date;
}

export function utcToday(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString().slice(0, 10);
}

export function newestCompletedUtcDate(now = new Date()) {
  const todayMs = Date.parse(`${utcToday(now)}T00:00:00.000Z`);
  return new Date(todayMs - 86_400_000).toISOString().slice(0, 10);
}

export function assertCompletedUtcDate(date, now = new Date()) {
  const d = requireUtcDate(date);
  const end = Date.parse(`${d}T00:00:00.000Z`) + 86_400_000;
  if (end > now.getTime()) throw new Error(`Audit date ${d} is not a fully completed UTC day.`);
  return d;
}

export function auditDateFromId(id) {
  const m = String(id ?? '').match(/(\d{4}-\d{2}-\d{2})$/);
  return m ? m[1] : null;
}

export function entryAuditDate(entry) {
  return entry?.audit_date_utc || auditDateFromId(entry?.audit_id);
}

export function isDailyEntry(entry) {
  return entry?.kind !== 'sealed_benchmark';
}

export function stableObject(value) {
  if (Array.isArray(value)) return value.map(stableObject);
  if (value && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort()) out[key] = stableObject(value[key]);
    return out;
  }
  return value;
}
