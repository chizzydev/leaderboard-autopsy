export const E5_VERSION = 'LeaderboardAutopsy-E5-v1.0.0';

export const FRESH_CONTRACT = Object.freeze({
  schema_version: 'leaderboard-autopsy.fresh-contract.v1',
  parent_protocol_lock_sha256: '5BAAEA5DF1FD562369F0CE284DD6109A64B0030CFAB96478F91ED0D5D6263CE7',
  parent_implementation_annex_lock_sha256: 'D298B2992FDE905E86D0F51582A8742AFE87B016DD4633C6C245B53062F66D3C',
  scientific_parent_r3c_result_lock_sha256: '90802A77F21C6F8F7CDC7D204A46968D2B823FB47F1BF75852AC96EC05939D3D',
  sealed_benchmark_sha256: '70FA47D6C1D190F189D55E019171AF7C26DD233733255948F70F65FA8C80F7B5',
  network: 'solana',
  launchpad: 'meteora_dbc',
  quote_mint: 'So11111111111111111111111111111111111111112',
  target_per_utc_date: 140,
  migration_threshold_lamports_min: 1_000_000_000,
  transfer_fee_bps_required: 0,
  token_types_allowed: ['SPL', 'TOKEN_2022', 0, 1],
  horizons_seconds: [30, 60, 120],
  primary_horizon_seconds: 30,
  market_observation_include_anomalous: false,
  market_observation_window_seconds: { before_t0: 2, after_t0: 122 },
  selection_hash_rule: 'SHA256(parent_protocol_lock_sha256 + YYYY-MM-DD + pool_address)',
  browser_may_run_heavy_worker: false,
  public_refresh_states: ['SEALED_BENCHMARK', 'FRESH', 'STALE', 'INCOMPLETE']
});

export const PIPELINE_STAGES = Object.freeze([
  'DISCOVERY',
  'STATIC_SELECTION',
  'EVIDENCE_ACQUISITION',
  'NATIVE_RECONSTRUCTION',
  'AUDIT_COMPUTE',
  'EVIDENCE_SEAL',
  'PUBLIC_DATASET_BUILD'
]);

export const PUBLICATION_RULE = Object.freeze({
  publish_only_when: 'EVIDENCE_SEAL_PASS',
  live_browser_fetch: false,
  failure_behavior: 'KEEP_LAST_SUCCESSFUL_AUDIT_WITH_EXPLICIT_STATUS',
  silent_fallback: false
});

export const EFFECT_FIELD_PATTERNS = Object.freeze([
  /price/i,
  /return/i,
  /volume/i,
  /reserve.*usd/i,
  /fdv/i,
  /market.?cap/i,
  /trade.?count/i,
  /buy.?count/i,
  /sell.?count/i,
  /price.?change/i,
  /winner/i,
  /rank/i,
  /spearman/i,
  /kendall/i,
  /inversion/i
]);
