export const E9_CACHE_SCHEMA = 'leaderboard-autopsy.e9-cache.v1';
export const E9_CACHE_PREFIX = 'leaderboard-autopsy:e9:';

export function normalizeSha256(value) {
  const text = String(value ?? '').trim().toUpperCase();
  if (!/^[A-F0-9]{64}$/.test(text)) throw new Error('Invalid SHA-256 value.');
  return text;
}

export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(String(text));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function cacheKey(kind, id = 'root') {
  return `${E9_CACHE_PREFIX}${kind}:${id}`;
}

export function makeCacheRecord({ kind, id = 'root', text, sha256, savedAt = Date.now() }) {
  return {
    schema: E9_CACHE_SCHEMA,
    kind,
    id,
    savedAt: Number(savedAt),
    sha256: normalizeSha256(sha256),
    text: String(text),
  };
}

export async function validateCacheRecord(record, { kind, id = 'root', expectedSha256 } = {}) {
  if (!record || record.schema !== E9_CACHE_SCHEMA) return { ok: false, reason: 'schema' };
  if (kind && record.kind !== kind) return { ok: false, reason: 'kind' };
  if (id && record.id !== id) return { ok: false, reason: 'id' };
  if (!Number.isFinite(record.savedAt) || record.savedAt <= 0) return { ok: false, reason: 'timestamp' };
  if (typeof record.text !== 'string') return { ok: false, reason: 'text' };
  let stored;
  try { stored = normalizeSha256(record.sha256); } catch { return { ok: false, reason: 'stored-hash' }; }
  if (expectedSha256 && stored !== normalizeSha256(expectedSha256)) return { ok: false, reason: 'expected-hash' };
  const actual = await sha256Hex(record.text);
  if (actual !== stored) return { ok: false, reason: 'content-hash' };
  return { ok: true, record, ageMs: Math.max(0, Date.now() - record.savedAt) };
}

export function cacheAgeLabel(ageMs) {
  const minutes = Math.max(0, Math.floor(Number(ageMs) / 60000));
  if (minutes < 1) return 'saved less than a minute ago';
  if (minutes < 60) return `saved ${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `saved ${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  return `saved ${days} day${days === 1 ? '' : 's'} ago`;
}

export function deliveryState(mode, detail = '') {
  if (mode === 'stale') {
    return {
      mode,
      label: 'CACHED AUDIT',
      headline: 'Refresh unavailable — showing the last verified copy from this browser.',
      detail,
      retry: true,
    };
  }
  if (mode === 'incomplete') {
    return {
      mode,
      label: 'AUDIT UNAVAILABLE',
      headline: 'This audit could not be verified in the browser.',
      detail,
      retry: true,
    };
  }
  if (mode === 'switch-failed') {
    return {
      mode,
      label: 'AUDIT SWITCH FAILED',
      headline: 'The selected audit could not be opened. Your current verified audit is unchanged.',
      detail,
      retry: true,
    };
  }
  return { mode: 'live', label: '', headline: '', detail: '', retry: false };
}
