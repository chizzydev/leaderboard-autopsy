import { formatUtcDate } from '../audit-meta.js';
import {
  METHOD_VERSION,
  SEALED_BENCHMARK_SHA,
  TARGET_POOLS,
  entryAuditDate,
  isDailyEntry,
  requireUtcDate,
  sha256,
} from './contracts.mjs';

function assertSha(value, label) {
  if (!/^[A-F0-9]{64}$/.test(String(value ?? ''))) throw new Error(`${label} must be an uppercase SHA-256.`);
}

function requireArray(value, label) {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array.`);
  return value;
}


export function validateHandoffEvidence({
  handoff,
  cohortLock,
  evidenceLock,
  resultLock,
  analysisResults,
  analysisResultsBytes,
  horizonStatesBytes,
  candidate,
}) {
  if (cohortLock.cohort_lock_sha256 !== handoff.cohort_lock_sha256) throw new Error('Handoff/cohort lock disagreement.');
  if (evidenceLock.evidence_lock_sha256 !== handoff.evidence_lock_sha256) throw new Error('Handoff/evidence lock disagreement.');
  if (evidenceLock.parent_cohort_lock_sha256 !== handoff.cohort_lock_sha256) throw new Error('Evidence lock lost cohort parent.');
  if (handoff.analysis_result_lock_sha256 && resultLock.result_lock_sha256 !== handoff.analysis_result_lock_sha256) throw new Error('Handoff/result lock disagreement.');
  if (resultLock.parent_evidence_lock_sha256 !== handoff.evidence_lock_sha256) throw new Error('Result lock lost evidence parent.');

  const expectedResultsHash = resultLock.output_sha256?.['data/LT-R6X-R3C-RESULTS.json'];
  const expectedStatesHash = resultLock.output_sha256?.['data/pool_horizon_states.csv'];
  if (!expectedResultsHash || sha256(analysisResultsBytes) !== expectedResultsHash) throw new Error('Analysis-results bytes do not match result lock.');
  if (!expectedStatesHash || sha256(horizonStatesBytes) !== expectedStatesHash) throw new Error('Horizon-state bytes do not match result lock.');

  if (analysisResults.parent_evidence_lock_sha256 !== handoff.evidence_lock_sha256) throw new Error('Analysis results lost evidence parent.');
  if (analysisResults.analysis_semantics_parent_lock_sha256 !== resultLock.analysis_semantics_parent_lock_sha256) {
    throw new Error('Analysis semantics lock disagreement.');
  }

  const aC = analysisResults.overall?.['30']?.A_vs_C;
  const aB = analysisResults.overall?.['30']?.A_vs_B;
  const mechanism = analysisResults.mechanism?.['30'];
  if (!aC || !aB || !mechanism) throw new Error('Primary analysis metrics missing from handoff.');

  const overlapAC = Math.round(Number(aC.top20_overlap) * 20);
  const overlapAB = Math.round(Number(aB.top20_overlap) * 20);
  if (candidate.headline?.market_to_capital_top20_overlap_count !== overlapAC) throw new Error('Candidate A↔C overlap disagrees with sealed analysis.');
  if (candidate.headline?.market_to_capital_changed_count !== 20 - overlapAC) throw new Error('Candidate A↔C changed count disagrees with sealed analysis.');
  if (candidate.headline?.market_to_chain_overlap_count !== overlapAB) throw new Error('Candidate A↔B overlap disagrees with sealed analysis.');
  if (candidate.headline?.market_to_chain_changed_count !== 20 - overlapAB) throw new Error('Candidate A↔B changed count disagrees with sealed analysis.');
  if (JSON.stringify(candidate.leaderboards?.market_top20) !== JSON.stringify(aC.top20_x)) throw new Error('Candidate market Top 20 disagrees with sealed analysis.');
  if (JSON.stringify(candidate.leaderboards?.capital_top20) !== JSON.stringify(aC.top20_y)) throw new Error('Candidate capital Top 20 disagrees with sealed analysis.');
  if (JSON.stringify(candidate.leaderboards?.chain_top20) !== JSON.stringify(aB.top20_y)) throw new Error('Candidate chain Top 20 disagrees with sealed analysis.');
  if (JSON.stringify(candidate.mechanism?.['30']) !== JSON.stringify(mechanism)) throw new Error('Candidate 30s mechanism disagrees with sealed analysis.');

  return true;
}

export function validateLivingCandidate({ candidate, candidateBytes, handoff, date }) {
  const auditDate = requireUtcDate(date);
  const candidateSha = sha256(candidateBytes);

  if (handoff.audit_date_utc !== auditDate) throw new Error('Handoff audit date mismatch.');
  if (handoff.target_pools !== TARGET_POOLS) throw new Error(`Handoff target must remain ${TARGET_POOLS}.`);
  if (handoff.candidate_sha256 !== candidateSha) throw new Error('Candidate SHA does not match handoff.');
  if (candidate.audit_id !== `latest-audit-${auditDate}`) throw new Error('Candidate audit id/date mismatch.');
  if (candidate.status !== 'SEALED_CANDIDATE') throw new Error('Living candidate must remain SEALED_CANDIDATE before publication.');
  if (candidate.freshness?.publication_authorized !== false) throw new Error('Candidate publication flag must remain false.');
  if (candidate.freshness?.audit_date_utc !== auditDate) throw new Error('Candidate freshness date mismatch.');
  if (candidate.cohort?.sealed_pools !== TARGET_POOLS) throw new Error(`Candidate cohort must contain ${TARGET_POOLS} sealed pools.`);
  if (requireArray(candidate.rows, 'candidate.rows').length !== TARGET_POOLS) throw new Error(`Candidate rows must contain ${TARGET_POOLS} pools.`);
  if (candidate.cohort?.dates_utc?.length !== 1 || candidate.cohort.dates_utc[0] !== auditDate) throw new Error('Candidate cohort date mismatch.');

  const method = candidate.methodology ?? {};
  if (method.cohort_lock_sha256 !== handoff.cohort_lock_sha256) throw new Error('Candidate cohort lock mismatch.');
  if (method.evidence_lock_sha256 !== handoff.evidence_lock_sha256) throw new Error('Candidate evidence lock mismatch.');
  if (!method.result_lock_sha256) throw new Error('Candidate result lock missing.');
  if (handoff.analysis_result_lock_sha256 && method.result_lock_sha256 !== handoff.analysis_result_lock_sha256) {
    throw new Error('Candidate result lock mismatch.');
  }
  assertSha(method.cohort_lock_sha256, 'cohort lock');
  assertSha(method.evidence_lock_sha256, 'evidence lock');
  assertSha(method.result_lock_sha256, 'result lock');

  // Intentionally no threshold on headline, overlap, correlation, inversion, or hero direction.
  return { auditDate, candidateSha };
}

export function publicAuditFromCandidate({ candidate, candidateSha, auditDate }) {
  return {
    ...candidate,
    status: 'FRESH',
    freshness: {
      state: 'FRESH',
      audit_date_utc: auditDate,
      publication_authorized: true,
      source_candidate_sha256: candidateSha,
    },
    review: {
      e6c_publication_decision: 'APPROVED_SCOPED_RESULT',
      research_claim_authorized: false,
      scope: `This completed ${formatUtcDate(auditDate, { year: false })} audit may publish its observed rankings and comparisons. It does not upgrade the result into a universal Solana claim or trading signal.`,
    },
  };
}

export function catalogFromAudit(publicAudit) {
  return {
    schema_version: 'leaderboard-autopsy.token-catalog.v1',
    audit_id: publicAudit.audit_id,
    tokens: publicAudit.rows.map((row) => ({
      pool_address: row.pool_address,
      base_token_address: row.base_token_address,
      base_token_symbol: row.token_symbol,
      base_token_name: row.token_name,
      pool_created_at: null,
    })),
  };
}

function dailyEntryFor({ publicAudit, auditDate, auditPath, catalogPath, latest }) {
  return {
    audit_id: publicAudit.audit_id,
    kind: latest ? 'latest_audit' : 'verified_audit',
    status: latest ? 'FRESH' : 'VERIFIED',
    label: latest ? 'Latest Audit' : 'Verified Audit',
    date_label: formatUtcDate(auditDate),
    audit_date_utc: auditDate,
    short_note: `${publicAudit.cohort.sealed_pools} launches · ${latest ? 'new completed day' : 'verified completed day'}`,
    audit_url: `./audits/${auditPath}`,
    catalog_url: `./catalog/${catalogPath}`,
  };
}

function normalizeExistingDaily(entry, latest) {
  const date = entryAuditDate(entry);
  if (!date) throw new Error(`Daily audit entry has no parseable date: ${entry?.audit_id}`);
  return {
    ...entry,
    kind: latest ? 'latest_audit' : 'verified_audit',
    status: latest ? 'FRESH' : 'VERIFIED',
    label: latest ? 'Latest Audit' : 'Verified Audit',
    audit_date_utc: date,
    short_note: `${String(entry.short_note ?? '').split('·')[0].trim() || '140 launches'} · ${latest ? 'new completed day' : 'verified completed day'}`,
  };
}

export function updatedAuditIndex({ currentIndex, benchmark, publicAudit, handoff, candidateSha, auditDate, auditFileName, catalogFileName }) {
  if (sha256(Buffer.from(JSON.stringify(benchmark, null, 2) + '\n')) !== SEALED_BENCHMARK_SHA) {
    throw new Error('Sealed benchmark bytes/serialization drift in publication context.');
  }

  const benchmarkEntry = currentIndex.audits?.find((entry) => entry.kind === 'sealed_benchmark');
  if (!benchmarkEntry) throw new Error('Locked Benchmark entry missing from audit index.');

  const newEntry = dailyEntryFor({
    publicAudit,
    auditDate,
    auditPath: auditFileName,
    catalogPath: catalogFileName,
    latest: true,
  });

  const dailyById = new Map();
  for (const entry of currentIndex.audits ?? []) {
    if (!isDailyEntry(entry)) continue;
    dailyById.set(entry.audit_id, entry);
  }
  dailyById.set(newEntry.audit_id, newEntry);

  const daily = [...dailyById.values()]
    .map((entry) => ({ entry, date: entryAuditDate(entry) }))
    .sort((a, b) => b.date.localeCompare(a.date));

  const normalizedDaily = daily.map(({ entry }, index) =>
    entry.audit_id === newEntry.audit_id
      ? dailyEntryFor({
          publicAudit,
          auditDate,
          auditPath: auditFileName,
          catalogPath: catalogFileName,
          latest: index === 0,
        })
      : normalizeExistingDaily(entry, index === 0)
  );

  const latestEntry = normalizedDaily[0];
  if (!latestEntry) throw new Error('No daily audit remained after publication indexing.');
  const publicationBecomesLatest = latestEntry.audit_id === publicAudit.audit_id;
  const continuity = publicationBecomesLatest
    ? {
        sealed_benchmark_sha256: SEALED_BENCHMARK_SHA,
        latest_candidate_sha256: candidateSha,
        latest_cohort_lock_sha256: handoff.cohort_lock_sha256,
        latest_evidence_lock_sha256: handoff.evidence_lock_sha256,
        latest_result_lock_sha256: publicAudit.methodology.result_lock_sha256,
      }
    : { ...currentIndex.continuity };

  if (!publicationBecomesLatest) {
    const requiredLatestLocks = [
      continuity.latest_candidate_sha256,
      continuity.latest_cohort_lock_sha256,
      continuity.latest_evidence_lock_sha256,
      continuity.latest_result_lock_sha256,
    ];
    if (requiredLatestLocks.some((value) => !/^[A-F0-9]{64}$/.test(String(value ?? '')))) {
      throw new Error('Backfill cannot preserve Latest because current continuity locks are incomplete.');
    }
  }

  return {
    schema_version: 'leaderboard-autopsy.audit-index.v1',
    default_audit_id: latestEntry.audit_id,
    reference_benchmark: {
      audit_id: benchmark.audit_id,
      market_to_capital_changed_count: Number(benchmark.headline?.market_to_capital_changed_count),
      market_to_chain_overlap_count: Number(benchmark.headline?.market_to_chain_overlap_count),
    },
    history: {
      method_version: METHOD_VERSION,
      latest_verified_date_utc: entryAuditDate(latestEntry),
      verified_audit_count: normalizedDaily.length,
    },
    audits: [...normalizedDaily, benchmarkEntry],
    continuity,
  };
}

export function buildPublicationPacket({ candidate, candidateBytes, handoff, currentIndex, benchmark, date }) {
  const { auditDate, candidateSha } = validateLivingCandidate({ candidate, candidateBytes, handoff, date });
  const publicAudit = publicAuditFromCandidate({ candidate, candidateSha, auditDate });
  const catalog = catalogFromAudit(publicAudit);

  const auditFileName = `audit-${auditDate}.json`;
  const catalogFileName = `token-metadata-${auditDate}.json`;
  const auditBytes = Buffer.from(JSON.stringify(publicAudit, null, 2) + '\n');
  const catalogBytes = Buffer.from(JSON.stringify(catalog, null, 2) + '\n');
  const index = updatedAuditIndex({
    currentIndex,
    benchmark,
    publicAudit,
    handoff,
    candidateSha,
    auditDate,
    auditFileName,
    catalogFileName,
  });
  const indexBytes = Buffer.from(JSON.stringify(index, null, 2) + '\n');

  return {
    auditDate,
    candidateSha,
    publicAudit,
    catalog,
    index,
    auditFileName,
    catalogFileName,
    auditBytes,
    catalogBytes,
    indexBytes,
    auditSha: sha256(auditBytes),
    catalogSha: sha256(catalogBytes),
    indexSha: sha256(indexBytes),
  };
}
