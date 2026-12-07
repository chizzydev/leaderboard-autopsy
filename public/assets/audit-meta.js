const MONTHS = Object.freeze(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);

// Immutable legacy filename retained for the first completed audit.
export function auditArtifactFile(audit) {
  if (isLockedBenchmark(audit)) return 'sealed-benchmark.json';
  const date = auditDateUtc(audit);
  return date === '2026-12-02' ? `latest-audit-${date}.json` : `audit-${date}.json`;
}

function parseUtcDate(value) {
  const m = String(value ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new Error(`Invalid UTC audit date: ${value}`);
  return { raw: m[0], year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}

export function auditDatesUtc(audit) {
  const dates = [...new Set((audit?.cohort?.dates_utc ?? []).map(String))].sort();
  if (!dates.length && audit?.freshness?.audit_date_utc) dates.push(String(audit.freshness.audit_date_utc));
  if (!dates.length) throw new Error('Audit has no completed UTC date.');
  dates.forEach(parseUtcDate);
  return dates;
}

export function auditDateUtc(audit) {
  const dates = auditDatesUtc(audit);
  return dates.length === 1 ? dates[0] : null;
}

export function formatUtcDate(value, { year = true } = {}) {
  const d = parseUtcDate(value);
  return `${MONTHS[d.month - 1]} ${d.day}${year ? `, ${d.year}` : ''}`;
}

export function formatAuditDateRange(audit, { year = true } = {}) {
  const dates = auditDatesUtc(audit).map(parseUtcDate);
  if (dates.length === 1) return formatUtcDate(dates[0].raw, { year });

  const first = dates[0];
  const last = dates[dates.length - 1];
  const sameYear = first.year === last.year;
  const sameMonth = sameYear && first.month === last.month;

  if (sameMonth) {
    return `${MONTHS[first.month - 1]} ${first.day}–${last.day}${year ? `, ${first.year}` : ''}`;
  }

  if (sameYear) {
    return `${MONTHS[first.month - 1]} ${first.day}–${MONTHS[last.month - 1]} ${last.day}${year ? `, ${first.year}` : ''}`;
  }

  return `${formatUtcDate(first.raw, { year: true })}–${formatUtcDate(last.raw, { year: true })}`;
}

export function auditFileToken(audit) {
  const dates = auditDatesUtc(audit);
  if (dates.length === 1) return dates[0];
  const first = dates[0];
  const last = dates[dates.length - 1];
  if (first.slice(0, 8) === last.slice(0, 8)) return `${first}_${last.slice(-2)}`;
  return `${first}_${last}`;
}

export function auditKind(audit) {
  return audit?.kind === 'sealed_benchmark' ? 'benchmark' : 'completed';
}

export function isLockedBenchmark(audit) {
  return auditKind(audit) === 'benchmark';
}

export function auditDisplayLabel(audit, indexEntry = null) {
  if (isLockedBenchmark(audit)) return 'Locked Benchmark';
  return indexEntry?.kind === 'verified_audit' ? 'Verified Audit' : 'Latest Audit';
}

export function auditStatusLabel(audit, indexEntry = null) {
  if (isLockedBenchmark(audit)) return 'Locked benchmark';
  return indexEntry?.kind === 'verified_audit' ? 'Verified audit' : 'Fresh audit';
}

export function auditScopePhrase(audit, { includeArticle = true } = {}) {
  const date = formatAuditDateRange(audit);
  const body = isLockedBenchmark(audit) ? `${date} locked test set` : `${date} audit`;
  return includeArticle ? `the ${body}` : body;
}

export function auditScopeLabel(audit, indexEntry = null) {
  const prefix = isLockedBenchmark(audit)
    ? 'LOCKED TEST SET'
    : indexEntry?.kind === 'verified_audit'
      ? 'VERIFIED AUDIT'
      : 'LATEST AUDIT';
  return `${prefix} · ${formatAuditDateRange(audit).toUpperCase()}`;
}
