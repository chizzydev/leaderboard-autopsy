#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const sourcePath = path.join(root, 'data', 'e6b', 'latest-audit-candidate.json');
const sourceManifestPath = path.join(root, 'data', 'e6b', 'HANDOFF-MANIFEST.json');
const publicAuditPath = path.join(root, 'public', 'audits', 'latest-audit-2026-12-02.json');
const publicCatalogPath = path.join(root, 'public', 'catalog', 'latest-token-metadata-2026-12-02.json');
const auditIndexPath = path.join(root, 'public', 'audits', 'index.json');

const SOURCE_CANDIDATE_SHA = '2B93933A256EC49702BFE6200BD96409382B2C0FBD2EA4D4C21D28DDE5187112';
const SEALED_BENCHMARK_SHA = '70FA47D6C1D190F189D55E019171AF7C26DD233733255948F70F65FA8C80F7B5';
const COHORT_LOCK = '6CA283EFA90919FA619148E21AEFEDD63B9DA339512E0A25EC011F819932DE79';
const EVIDENCE_LOCK = '266DA5C55A6ACA4BCED4EEA05395C0A16B82B3AD52DFFF9273369BA32E490F63';
const RESULT_LOCK = 'C26C2D0F13789AA0D186556A30F2BDA479F5AC444C76C9D4F65AE61E3A025F4B';

function sha(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').toUpperCase();
}

const sourceBytes = await fs.readFile(sourcePath);
if (sha(sourceBytes) !== SOURCE_CANDIDATE_SHA) throw new Error('E6B candidate source SHA mismatch');
const candidate = JSON.parse(sourceBytes);
const handoff = JSON.parse(await fs.readFile(sourceManifestPath, 'utf8'));
if (candidate.audit_id !== 'latest-audit-2026-12-02') throw new Error('Unexpected fresh audit id');
if (candidate.status !== 'SEALED_CANDIDATE') throw new Error('Source candidate must remain unpromoted');
if (candidate.freshness?.publication_authorized !== false) throw new Error('Source candidate publication flag drifted');
if (handoff.candidate_sha256 !== SOURCE_CANDIDATE_SHA) throw new Error('Handoff candidate parent mismatch');
if (handoff.cohort_lock_sha256 !== COHORT_LOCK || handoff.evidence_lock_sha256 !== EVIDENCE_LOCK) throw new Error('Fresh audit lock mismatch');
if (candidate.methodology?.result_lock_sha256 !== RESULT_LOCK) throw new Error('Fresh result lock mismatch');
if (candidate.cohort?.sealed_pools !== 140 || candidate.rows?.length !== 140) throw new Error('Fresh cohort size mismatch');
if (candidate.headline?.market_to_capital_changed_count !== 19) throw new Error('Fresh headline drift');
if (candidate.headline?.market_to_chain_overlap_count !== 19) throw new Error('Fresh Solana control drift');

const publicAudit = {
  ...candidate,
  status: 'FRESH',
  freshness: {
    state: 'FRESH',
    audit_date_utc: '2026-12-02',
    publication_authorized: true,
    source_candidate_sha256: SOURCE_CANDIDATE_SHA,
  },
  review: {
    e6c_publication_decision: 'APPROVED_SCOPED_RESULT',
    research_claim_authorized: false,
    scope: 'This completed Dec 2 audit may publish its observed rankings and comparisons. It does not upgrade the result into a universal Solana claim or trading signal.',
  },
};

const catalog = {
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

const index = {
  schema_version: 'leaderboard-autopsy.audit-index.v1',
  default_audit_id: 'latest-audit-2026-12-02',
  audits: [
    {
      audit_id: 'latest-audit-2026-12-02',
      kind: 'latest_audit',
      status: 'FRESH',
      label: 'Latest Audit',
      date_label: 'Dec 2, 2026',
      short_note: '140 launches · new completed day',
      audit_url: './audits/latest-audit-2026-12-02.json',
      catalog_url: './catalog/latest-token-metadata-2026-12-02.json',
    },
    {
      audit_id: 'sealed-benchmark-2026-11-28_30',
      kind: 'sealed_benchmark',
      status: 'SEALED',
      label: 'Locked Benchmark',
      date_label: 'Nov 28–30, 2026',
      short_note: '420 launches · locked test set',
      audit_url: './audits/sealed-benchmark.json',
      catalog_url: './catalog/sealed-token-metadata.json',
    },
  ],
  continuity: {
    sealed_benchmark_sha256: SEALED_BENCHMARK_SHA,
    latest_candidate_sha256: SOURCE_CANDIDATE_SHA,
    latest_cohort_lock_sha256: COHORT_LOCK,
    latest_evidence_lock_sha256: EVIDENCE_LOCK,
    latest_result_lock_sha256: RESULT_LOCK,
  },
};

await fs.mkdir(path.dirname(publicAuditPath), { recursive: true });
await fs.mkdir(path.dirname(publicCatalogPath), { recursive: true });
await fs.writeFile(publicAuditPath, JSON.stringify(publicAudit, null, 2) + '\n');
await fs.writeFile(publicCatalogPath, JSON.stringify(catalog, null, 2) + '\n');
await fs.writeFile(auditIndexPath, JSON.stringify(index, null, 2) + '\n');

console.log(`LATEST_AUDIT=${publicAuditPath}`);
console.log(`LATEST_AUDIT_SHA256=${sha(await fs.readFile(publicAuditPath))}`);
console.log(`LATEST_CATALOG_ROWS=${catalog.tokens.length}`);
console.log(`AUDIT_INDEX=${auditIndexPath}`);
console.log('DEFAULT_AUDIT=latest-audit-2026-12-02');
