import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCohortSelectionProof } from '../src/e105b/selection-proof.mjs';
import { PROTOCOL_LOCK } from '../src/e105b/contracts.mjs';
import crypto from 'node:crypto';

const date='2026-12-03';
const sha=(s)=>crypto.createHash('sha256').update(s).digest('hex').toUpperCase();
const sel=(pool)=>sha(`${PROTOCOL_LOCK}${date}${pool}`);
const csv=(headers, rows)=>Buffer.from([headers.join(','),...rows.map(r=>headers.map(h=>r[h]??'').join(','))].join('\n')+'\n');

function fixture({tamperPrefix=false,effectColumn=false}={}) {
  const all=[];
  for(let i=0;i<142;i++){
    const pool=`pool-${String(i).padStart(3,'0')}`;
    all.push({
      date_utc:date,pool_address:pool,pool_created_at:`${date}T00:00:${String(i%60).padStart(2,'0')}.000Z`,
      base_token_address:`mint-${i}`,quote_token_address:'So11111111111111111111111111111111111111112',
      base_token_symbol:`T${i}`,base_token_name:`Token ${i}`,quote_token_symbol:'SOL',dex_id:'meteora-dbc',network_id:'solana',
      selection_hash:sel(pool)
    });
  }
  all.sort((a,b)=>a.selection_hash.localeCompare(b.selection_hash)||a.pool_address.localeCompare(b.pool_address));
  all.forEach((r,i)=>r.hash_ordinal=i+1);
  const considered=all.map((r,i)=>({
    ...r,
    native_base_mint:r.base_token_address,native_quote_mint:r.quote_token_address,native_config:`cfg-${i}`,
    native_creator:`creator-${i}`,migration_quote_threshold_raw:'1000000000',migration_quote_threshold_sol:'1',
    transfer_fee_bps:'0',token_type:'1',economic_config_signature:`sig-${i}`,
    static_eligible:i>=2?'true':'false',static_exclusion_reasons:i>=2?'':'EXCLUDED'
  }));
  if(tamperPrefix) considered[10].pool_address='tampered-pool';
  const eligible=considered.filter(r=>r.static_eligible==='true').slice(0,140);
  const members=eligible.map((r,i)=>({
    cohort_ordinal:i+1,date_utc:date,pool_address:r.pool_address,pool_created_at:r.pool_created_at,selection_hash:r.selection_hash,
    base_token_address:r.base_token_address,quote_token_address:r.quote_token_address,native_base_mint:r.native_base_mint,
    native_quote_mint:r.native_quote_mint,native_config:r.native_config,native_creator:r.native_creator,
    migration_quote_threshold_raw:r.migration_quote_threshold_raw,migration_quote_threshold_sol:r.migration_quote_threshold_sol,
    transfer_fee_bps:0,token_type:1,economic_config_signature:r.economic_config_signature
  }));
  const dh=['date_utc','pool_address','pool_created_at','base_token_address','base_token_symbol','base_token_name','quote_token_address','quote_token_symbol','dex_id','network_id'];
  if(effectColumn) dh.push('volume_usd');
  const hh=['date_utc','hash_ordinal','pool_address','pool_created_at','selection_hash','base_token_address','base_token_symbol','base_token_name','quote_token_address','quote_token_symbol','dex_id','network_id'];
  const ch=['date_utc','hash_ordinal','pool_address','pool_created_at','selection_hash','base_token_address','quote_token_address','native_base_mint','native_quote_mint','native_config','native_creator','migration_quote_threshold_raw','migration_quote_threshold_sol','transfer_fee_bps','token_type','economic_config_signature','static_eligible','static_exclusion_reasons'];
  return {
    handoff:{audit_date_utc:date},
    cohortLock:{members},
    cohortReceipt:{per_date:[{date,exact_date_pool_count:142,wsol_candidate_count:142,considered_count:142,static_selected_count:140,target:140}]},
    discoveryBytes:csv(dh,all.map(r=>({...r,volume_usd:effectColumn?'999':''}))),
    hashOrderBytes:csv(hh,all),
    staticClassificationBytes:csv(ch,considered),
  };
}

test('selection proof independently validates exact effect-blind consumed prefix',()=>{
  const result=validateCohortSelectionProof(fixture());
  assert.equal(result.selected,140);
  assert.equal(result.considered,142);
});

test('selection proof rejects a classification row that is not the exact hash prefix',()=>{
  assert.throws(()=>validateCohortSelectionProof(fixture({tamperPrefix:true})),/exact consumed hash prefix|selection hash mismatch/i);
});

test('selection proof rejects effect-bearing discovery columns',()=>{
  assert.throws(()=>validateCohortSelectionProof(fixture({effectColumn:true})),/Effect-bearing discovery column/i);
});
