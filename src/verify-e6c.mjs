#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const readJson = async (rel) => JSON.parse(await fs.readFile(path.join(root, rel), 'utf8'));
const shaFile = async (rel) => crypto.createHash('sha256').update(await fs.readFile(path.join(root, rel))).digest('hex').toUpperCase();
function assert(ok, msg){ if(!ok) throw new Error(msg); }

const fresh = await readJson('public/audits/latest-audit-2026-12-02.json');
const source = await readJson('data/e6b/latest-audit-candidate.json');
const index = await readJson('public/audits/index.json');
const catalog = await readJson('public/catalog/latest-token-metadata-2026-12-02.json');
const handoff = await readJson('data/e6b/HANDOFF-MANIFEST.json');
const sealed = await readJson('public/audits/sealed-benchmark.json');

assert(await shaFile('data/e6b/latest-audit-candidate.json') === '2B93933A256EC49702BFE6200BD96409382B2C0FBD2EA4D4C21D28DDE5187112', 'E6B source candidate hash drift');
assert(source.status === 'SEALED_CANDIDATE' && source.freshness?.publication_authorized === false, 'Source candidate must remain unpromoted');
assert(fresh.status === 'FRESH' && fresh.freshness?.publication_authorized === true, 'Public fresh audit promotion missing');
assert(fresh.review?.research_claim_authorized === false, 'Scoped publication must not become a universal research claim');
assert(fresh.cohort?.sealed_pools === 140 && fresh.rows?.length === 140 && catalog.tokens?.length === 140, 'Fresh cohort/catalog size drift');
assert(fresh.cohort?.dates_utc?.length === 1 && fresh.cohort.dates_utc[0] === '2026-12-02', 'Fresh date drift');
assert(fresh.headline?.market_to_capital_changed_count === 19 && fresh.headline?.market_to_chain_overlap_count === 19, 'Fresh headline drift');
assert(fresh.overall?.['30']?.A_vs_C?.n === 121 && fresh.overall?.['30']?.B_vs_C?.n === 125, 'Fresh primary risk-set drift');
assert(fresh.overall?.['30']?.A_vs_C?.top20_overlap === 0.05, 'Fresh 1/20 overlap drift');
assert(fresh.mechanism?.['30']?.within_config_pairs === 552 && fresh.mechanism?.['30']?.within_config_inversion_rate === 0, 'Fresh same-setup mechanism drift');
assert(fresh.mechanism?.['30']?.cross_config_pairs === 7197 && Math.abs(fresh.mechanism?.['30']?.cross_config_inversion_rate - 0.568848131166) < 1e-12, 'Fresh cross-setup mechanism drift');
assert(fresh.hero_cases?.demotion?.pool_address === '5WdgDxtJiVyLUHXV3BZT6fvyKLGgZThWpUmCcEbCTr5Y' && fresh.hero_cases?.demotion?.market_rank === 1 && fresh.hero_cases?.demotion?.capital_rank === 111, 'Fresh deterministic demotion drift');
assert(fresh.hero_cases?.promotion?.pool_address === '4xchdZLgWRfkFvRvwcJRDvUniAPQpTCTmPMr4Jgq3svL' && fresh.hero_cases?.promotion?.market_rank === 110 && fresh.hero_cases?.promotion?.capital_rank === 4, 'Fresh deterministic promotion drift');
assert(fresh.methodology?.cohort_lock_sha256 === '6CA283EFA90919FA619148E21AEFEDD63B9DA339512E0A25EC011F819932DE79', 'Fresh cohort lock drift');
assert(fresh.methodology?.evidence_lock_sha256 === '266DA5C55A6ACA4BCED4EEA05395C0A16B82B3AD52DFFF9273369BA32E490F63', 'Fresh evidence lock drift');
assert(fresh.methodology?.result_lock_sha256 === 'C26C2D0F13789AA0D186556A30F2BDA479F5AC444C76C9D4F65AE61E3A025F4B', 'Fresh result lock drift');
assert(handoff.candidate_sha256 === fresh.freshness?.source_candidate_sha256, 'Fresh public audit lost candidate provenance');
assert(index.audits?.some(x => x.audit_id === index.default_audit_id && x.kind !== 'sealed_benchmark'), 'Audit selector default must be a completed non-benchmark audit');
assert(index.audits.some(x => x.audit_id === 'sealed-benchmark-2026-11-28_30') && index.audits.some(x => x.audit_id === 'latest-audit-2026-12-02'), 'Audit selector missing benchmark or original Dec-2 verified audit');
assert(await shaFile('public/audits/sealed-benchmark.json') === '70FA47D6C1D190F189D55E019171AF7C26DD233733255948F70F65FA8C80F7B5', 'Sealed benchmark was mutated');
assert(sealed.cohort?.sealed_pools === 420 && sealed.cohort?.dates_utc?.join(',') === '2026-11-28,2026-11-29,2026-11-30', 'Sealed benchmark scope drift');

const publicFiles = ['public/index.html','public/assets/app.js','public/assets/ui-model.js','public/assets/app.css','public/audits/index.json','public/audits/latest-audit-2026-12-02.json'];
const publicText = (await Promise.all(publicFiles.map(rel => fs.readFile(path.join(root, rel), 'utf8')))).join('\n');
for (const forbidden of ['COINGECKO_API_KEY','SOLANA_RPC_URL','getSignaturesForAddress','getTransaction(','mainnet.helius-rpc.com/?api-key=']) assert(!publicText.includes(forbidden), `Heavy-worker or secret surface leaked to public files: ${forbidden}`);
const html = await fs.readFile(path.join(root,'public/index.html'),'utf8');
assert(html.includes('CHOOSE AUDIT') && html.includes('NEW DAY CHECK'), 'E6C audit selection / replication UI missing');
assert(!/Spearman|Kendall|pairwise inversion/i.test(html), 'Public first-layer copy leaked research jargon');
assert(html.includes('Price') && html.includes('SOL in curve') && html.includes('Solana check') && html.includes('Why'), 'Plain-English four-stage flow drift');

console.log('E6C_VERIFY=PASS');
console.log(`DEFAULT_AUDIT=${index.default_audit_id}`);
console.log('FRESH_COHORT=140');
console.log('FRESH_MARKET_TO_CAPITAL_CHANGED=19');
console.log('FRESH_MARKET_TO_CHAIN_REMAIN=19');
console.log('FRESH_SAME_SETUP_INVERSION=0.000000000000');
console.log('FRESH_DIFFERENT_SETUP_INVERSION=0.568848131166');
console.log('SEALED_BENCHMARK_SHA256=70FA47D6C1D190F189D55E019171AF7C26DD233733255948F70F65FA8C80F7B5');
console.log('SEALED_BENCHMARK_SEPARATION=PASS');
console.log('PUBLIC_RUNTIME_SECRETS=NO');
