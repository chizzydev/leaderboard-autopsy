import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { auditContext, buildComparison, buildMechanismReveal, buildViewModel } from '../src/ui-model.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const readJson = async rel => JSON.parse(await fs.readFile(path.join(root, rel), 'utf8'));
const sha = async rel => crypto.createHash('sha256').update(await fs.readFile(path.join(root, rel))).digest('hex').toUpperCase();
const fresh = await readJson('public/audits/latest-audit-2026-12-02.json');
const source = await readJson('data/e6b/latest-audit-candidate.json');
const catalog = await readJson('public/catalog/latest-token-metadata-2026-12-02.json');
const index = await readJson('public/audits/index.json');
const sealed = await readJson('public/audits/sealed-benchmark.json');

test('E6B source candidate remains cryptographically unchanged and unpromoted', async () => {
  assert.equal(await sha('data/e6b/latest-audit-candidate.json'), '2B93933A256EC49702BFE6200BD96409382B2C0FBD2EA4D4C21D28DDE5187112');
  assert.equal(source.status, 'SEALED_CANDIDATE');
  assert.equal(source.freshness.publication_authorized, false);
});

test('E6C promotes only the reviewed public derivative', () => {
  assert.equal(fresh.status, 'FRESH');
  assert.equal(fresh.freshness.publication_authorized, true);
  assert.equal(fresh.review.research_claim_authorized, false);
});

test('latest audit stays separate from the sealed benchmark', async () => {
  assert.equal(fresh.audit_id, 'latest-audit-2026-12-02');
  assert.equal(fresh.cohort.sealed_pools, 140);
  assert.equal(sealed.cohort.sealed_pools, 420);
  assert.equal(await sha('public/audits/sealed-benchmark.json'), '70FA47D6C1D190F189D55E019171AF7C26DD233733255948F70F65FA8C80F7B5');
});

test('audit selector preserves the original verified audit and locked benchmark while allowing living history', () => {
  assert.ok(index.audits.some(x => x.audit_id === fresh.audit_id));
  assert.ok(index.audits.some(x => x.audit_id === sealed.audit_id));
  assert.ok(index.audits.some(x => x.audit_id === index.default_audit_id && x.kind !== 'sealed_benchmark'));
});

test('fresh audit reproduces 19 of 20 market-to-capital changes', () => {
  assert.equal(fresh.headline.market_to_capital_changed_count, 19);
  assert.equal(fresh.headline.market_to_capital_top20_overlap_count, 1);
  assert.equal(buildComparison(fresh, 'capital').headline, '19 of 20 winners changed');
});

test('fresh Solana price check keeps 19 of 20 market winners', () => {
  assert.equal(fresh.headline.market_to_chain_overlap_count, 19);
  assert.equal(buildComparison(fresh, 'chain').headline, '19 of 20 price winners remain');
});

test('fresh primary risk sets remain 125 native and 121 market-observable', () => {
  assert.equal(fresh.overall['30'].B_vs_C.n, 125);
  assert.equal(fresh.overall['30'].A_vs_C.n, 121);
});

test('fresh mechanism reveal keeps exact same-vs-different setup result', () => {
  const mechanism = buildMechanismReveal(fresh, catalog);
  assert.equal(mechanism.within.pairs, 552);
  assert.equal(mechanism.within.inversionRate, 0);
  assert.equal(mechanism.cross.pairs, 7197);
  assert.equal(mechanism.cross.inversionRate, 0.568848131166);
});

test('fresh hero demotion is deterministic market #1 to capital #111', () => {
  const vm = buildViewModel(fresh, catalog, 'mechanism');
  assert.equal(vm.mechanism.heroes.demotion.poolAddress, '5WdgDxtJiVyLUHXV3BZT6fvyKLGgZThWpUmCcEbCTr5Y');
  assert.equal(vm.mechanism.heroes.demotion.marketRankLabel, '#1');
  assert.equal(vm.mechanism.heroes.demotion.capitalRankLabel, '#111');
});

test('fresh hero promotion is deterministic market #110 to capital #4', () => {
  const vm = buildViewModel(fresh, catalog, 'mechanism');
  assert.equal(vm.mechanism.heroes.promotion.poolAddress, '4xchdZLgWRfkFvRvwcJRDvUniAPQpTCTmPMr4Jgq3svL');
  assert.equal(vm.mechanism.heroes.promotion.marketRankLabel, '#110');
  assert.equal(vm.mechanism.heroes.promotion.capitalRankLabel, '#4');
});

test('fresh audit context says new day without calling it live market state', () => {
  const ctx = auditContext(fresh);
  assert.equal(ctx.fresh, true);
  assert.match(ctx.noteText, /selected the launches before calculating the rankings/i);
  assert.doesNotMatch(ctx.noteText, /live now|real-time/i);
});

test('benchmark context remains a locked test set', () => {
  const ctx = auditContext(sealed);
  assert.equal(ctx.fresh, false);
  assert.equal(ctx.noteLabel, 'LOCKED TEST SET');
});

test('fresh catalog covers every fresh row exactly once', () => {
  assert.equal(catalog.tokens.length, 140);
  assert.equal(new Set(catalog.tokens.map(x => x.pool_address)).size, 140);
  assert.deepEqual(new Set(catalog.tokens.map(x => x.pool_address)), new Set(fresh.rows.map(x => x.pool_address)));
});

test('fresh public file keeps exact cohort, evidence and result locks', () => {
  assert.equal(fresh.methodology.cohort_lock_sha256, '6CA283EFA90919FA619148E21AEFEDD63B9DA339512E0A25EC011F819932DE79');
  assert.equal(fresh.methodology.evidence_lock_sha256, '266DA5C55A6ACA4BCED4EEA05395C0A16B82B3AD52DFFF9273369BA32E490F63');
  assert.equal(fresh.methodology.result_lock_sha256, 'C26C2D0F13789AA0D186556A30F2BDA479F5AC444C76C9D4F65AE61E3A025F4B');
});

test('public first-layer HTML keeps audit selection plain and research jargon out', async () => {
  const html = await fs.readFile(path.join(root,'public/index.html'),'utf8');
  assert.match(html, /CHOOSE AUDIT/);
  assert.match(html, /NEW DAY CHECK/);
  assert.doesNotMatch(html, /Spearman|Kendall|pairwise inversion/i);
});

test('public browser files contain no worker calls or runtime secret names', async () => {
  const rels=['public/index.html','public/assets/app.js','public/assets/ui-model.js','public/assets/app.css'];
  const text=(await Promise.all(rels.map(r=>fs.readFile(path.join(root,r),'utf8')))).join('\n');
  for(const forbidden of ['COINGECKO_API_KEY','SOLANA_RPC_URL','getSignaturesForAddress','getTransaction(']) assert.equal(text.includes(forbidden), false, forbidden);
});
