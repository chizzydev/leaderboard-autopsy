export function validateAudit(audit) {
  const errors = [];
  const req = (cond, msg) => { if (!cond) errors.push(msg); };
  req(audit && typeof audit === 'object', 'audit must be object');
  req(audit.schema_version === 'leaderboard-autopsy.audit.v1', 'bad schema_version');
  req(['sealed_benchmark', 'latest', 'historical'].includes(audit.kind), 'bad kind');
  req(['SEALED', 'FRESH', 'STALE', 'INCOMPLETE'].includes(audit.status), 'bad status');
  req(audit.primary_horizon_seconds === 30, 'primary horizon must be 30s');
  req(Array.isArray(audit.rows) && audit.rows.length === 420, 'sealed benchmark must contain 420 primary rows');
  req(audit.methodology?.result_lock_sha256?.length === 64, 'missing result lock');
  req(audit.headline?.market_to_capital_changed_count === 19, 'sealed headline drift: expected 19/20 changed');
  req(audit.headline?.market_to_chain_overlap_count === 18, 'sealed control drift: expected 18/20 remain');
  req(audit.mechanism?.['30']?.within_config_inversion_rate === 0, 'sealed mechanism drift: within config');
  req(audit.mechanism?.['30']?.cross_config_inversion_rate === 0.515306122449, 'sealed mechanism drift: cross config');
  return { ok: errors.length === 0, errors };
}
