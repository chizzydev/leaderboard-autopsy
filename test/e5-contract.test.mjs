import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { FRESH_CONTRACT, PUBLICATION_RULE } from '../src/e5/constants.mjs';
import { selectionHash, classifyStaticEligibility, stripToEffectBlindIdentity, assertEffectBlindRows, selectStaticCohort } from '../src/e5/cohort.mjs';

const root=resolve(import.meta.dirname,'..');
const rows=JSON.parse(await readFile(resolve(root,'fixtures/e5/candidates.json'),'utf8'));

test('E5 contract freezes target/horizons',()=>{
  assert.equal(FRESH_CONTRACT.target_per_utc_date,140);
  assert.deepEqual(FRESH_CONTRACT.horizons_seconds,[30,60,120]);
  assert.equal(FRESH_CONTRACT.primary_horizon_seconds,30);
});

test('selection hash is deterministic and protocol-bound',()=>{
  const a=selectionHash('2026-12-02','PoolA111');
  const b=selectionHash('2026-12-02','PoolA111');
  const c=selectionHash('2026-12-03','PoolA111');
  assert.equal(a,b); assert.notEqual(a,c); assert.match(a,/^[A-F0-9]{64}$/);
});

test('static eligibility enforces wSOL, fee, threshold, token type, native state',()=>{
  assert.equal(classifyStaticEligibility(rows[0]).eligible,true);
  assert.deepEqual(classifyStaticEligibility(rows[4]).reasons,['TRANSFER_FEE_NONZERO']);
  assert.deepEqual(classifyStaticEligibility(rows[5]).reasons,['MIGRATION_THRESHOLD_LT_1_SOL']);
});

test('effect-blind sanitizer removes outcome fields',()=>{
  const clean=stripToEffectBlindIdentity({...rows[0],price_change_percentage:999,volume_usd:123,rank:1});
  assert.equal(clean.price_change_percentage,undefined);
  assert.equal(clean.volume_usd,undefined);
  assert.equal(clean.rank,undefined);
  assert.doesNotThrow(()=>assertEffectBlindRows([clean]));
});

test('effect-blind guard rejects persisted outcome fields',()=>{
  assert.throws(()=>assertEffectBlindRows([{pool_address:'x',price_change_5m:4}]),/effect field persisted/);
});

test('static selection is hash ordered and target bounded',()=>{
  const out=selectStaticCohort(rows,{dateUtc:'2026-12-02',target:4});
  assert.equal(out.complete,true); assert.equal(out.selected.length,4);
  const hashes=out.selected.map(x=>x.selection_hash);
  assert.deepEqual(hashes,[...hashes].sort());
  assert.deepEqual(out.selected.map(x=>x.selection_ordinal),[1,2,3,4]);
});

test('insufficient cohort is explicit, never padded',()=>{
  const out=selectStaticCohort(rows,{dateUtc:'2026-12-02',target:5});
  assert.equal(out.complete,false); assert.equal(out.insufficient,true); assert.equal(out.selected.length,4);
});

test('browser cannot run heavy worker and silent fallback is forbidden',()=>{
  assert.equal(FRESH_CONTRACT.browser_may_run_heavy_worker,false);
  assert.equal(PUBLICATION_RULE.silent_fallback,false);
  assert.equal(PUBLICATION_RULE.publish_only_when,'EVIDENCE_SEAL_PASS');
});
