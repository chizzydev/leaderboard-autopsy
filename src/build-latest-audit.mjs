#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { publicAuditFromCandidate, catalogFromAudit } from './e105b/publication.mjs';
import { SEALED_BENCHMARK_SHA, sha256 } from './e105b/contracts.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const sourcePath = path.join(root, 'data', 'e6b', 'latest-audit-candidate.json');
const sourceManifestPath = path.join(root, 'data', 'e6b', 'HANDOFF-MANIFEST.json');
const benchmarkPath = path.join(root, 'public', 'audits', 'sealed-benchmark.json');
const indexPath = path.join(root, 'public', 'audits', 'index.json');

const SOURCE_CANDIDATE_SHA = '2B93933A256EC49702BFE6200BD96409382B2C0FBD2EA4D4C21D28DDE5187112';

const candidateBytes = await fs.readFile(sourcePath);
if (sha256(candidateBytes) !== SOURCE_CANDIDATE_SHA) throw new Error('E6B candidate source SHA mismatch');
const candidate = JSON.parse(candidateBytes);
const handoff = JSON.parse(await fs.readFile(sourceManifestPath, 'utf8'));
const benchmarkBytes = await fs.readFile(benchmarkPath);
if (sha256(benchmarkBytes) !== SEALED_BENCHMARK_SHA) throw new Error('Sealed benchmark SHA mismatch');

const auditDate = candidate.freshness?.audit_date_utc ?? candidate.cohort?.dates_utc?.[0];
if (!/^\d{4}-\d{2}-\d{2}$/.test(String(auditDate ?? ''))) throw new Error('Baseline candidate date missing.');
if (handoff.candidate_sha256 !== SOURCE_CANDIDATE_SHA) throw new Error('Baseline handoff candidate mismatch.');
if (candidate.status !== 'SEALED_CANDIDATE' || candidate.freshness?.publication_authorized !== false) {
  throw new Error('Baseline source candidate must remain unpromoted.');
}

const expectedAudit = publicAuditFromCandidate({
  candidate,
  candidateSha: SOURCE_CANDIDATE_SHA,
  auditDate,
});
const expectedAuditBytes = Buffer.from(JSON.stringify(expectedAudit, null, 2) + '\n');
const baselineAuditPath = path.join(root, 'public', 'audits', `latest-audit-${auditDate}.json`);
const baselineAuditBytes = await fs.readFile(baselineAuditPath);
if (!baselineAuditBytes.equals(expectedAuditBytes)) throw new Error('Original verified audit no longer reproduces from its sealed candidate.');

const expectedCatalog = catalogFromAudit(expectedAudit);
const expectedCatalogBytes = Buffer.from(JSON.stringify(expectedCatalog, null, 2) + '\n');
const baselineCatalogPath = path.join(root, 'public', 'catalog', `latest-token-metadata-${auditDate}.json`);
const baselineCatalogBytes = await fs.readFile(baselineCatalogPath);
if (!baselineCatalogBytes.equals(expectedCatalogBytes)) throw new Error('Original verified audit catalog no longer reproduces.');

const index = JSON.parse(await fs.readFile(indexPath, 'utf8'));
if (!(index.audits ?? []).some((entry) => entry.audit_id === candidate.audit_id)) {
  throw new Error('Original verified audit disappeared from the audit index.');
}

console.log(`BASELINE_VERIFIED_AUDIT=${candidate.audit_id}`);
console.log(`BASELINE_AUDIT_SHA256=${sha256(baselineAuditBytes)}`);
console.log(`BASELINE_CATALOG_SHA256=${sha256(baselineCatalogBytes)}`);
console.log('LIVING_HISTORY_MUTATED=NO');
