#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import bs58 from 'bs58';
import { Connection, PublicKey } from '@solana/web3.js';
import { DynamicBondingCurveClient, createDbcProgram } from '@meteora-ag/dynamic-bonding-curve-sdk';

const VERSION='LeaderboardAutopsy-E6B-Fresh-Evidence-v1.0.0';
const PARENT_PROTOCOL='5BAAEA5DF1FD562369F0CE284DD6109A64B0030CFAB96478F91ED0D5D6263CE7';
const ANNEX_LOCK='D298B2992FDE905E86D0F51582A8742AFE87B016DD4633C6C245B53062F66D3C';
const DBC_PROGRAM='dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN';
const EVENT_TAG=Buffer.from('e445a52e51cb9a1d','hex');
const WSOL='So11111111111111111111111111111111111111112';
const BASE_URL='https://pro-api.coingecko.com/api/v3';
const MAX_TX_VERSION=1;
const CREATION_LOOKBACK_SECONDS=30;
const MAX_HORIZON_SECONDS=120;
const CG_ENVELOPE_PAD_SECONDS=2;
const SIGNATURE_PAGE_LIMIT=1000;
const MAX_SIGNATURE_PAGES=100;

function arg(name,fallback=null){const i=process.argv.indexOf(name);return i>=0&&i+1<process.argv.length?process.argv[i+1]:fallback;}
const COHORT_LOCK=arg('--cohort-lock','');
const EXPECTED_POOLS=Number(arg('--expected-pools','140'));
if(!/^[A-Fa-f0-9]{64}$/.test(COHORT_LOCK)){console.error('FATAL: --cohort-lock SHA256 is required');process.exit(2);}
if(!Number.isInteger(EXPECTED_POOLS)||EXPECTED_POOLS<20)throw new Error('--expected-pools must be an integer >=20');
const R3A=path.resolve(arg('--r3a-run',''));
const OUT=path.resolve(arg('--out',path.join(process.cwd(),`LT-R6X-R3B-${Date.now()}`)));
const RPC_URL=arg('--rpc-url',process.env.SOLANA_RPC_URL||'https://api.mainnet.solana.com');
const RPC_GAP_MS=Number(arg('--rpc-gap-ms','750'));
const API_KEY=process.env.COINGECKO_API_KEY||'';
if(!R3A||R3A===path.resolve('')){console.error('FATAL: --r3a-run is required');process.exit(2);}
if(!API_KEY){console.error('FATAL: COINGECKO_API_KEY is not set');process.exit(2);}
if(!Number.isFinite(RPC_GAP_MS)||RPC_GAP_MS<250)throw new Error('--rpc-gap-ms must be >=250');

const dirs={
  data:path.join(OUT,'data'), evidence:path.join(OUT,'evidence'), receipts:path.join(OUT,'receipts'), logs:path.join(OUT,'logs'),
  cpSig:path.join(OUT,'checkpoints','signatures'), cpTx:path.join(OUT,'checkpoints','transactions'), cpCfg:path.join(OUT,'checkpoints','configs'),
  cpCg:path.join(OUT,'checkpoints','coingecko'), cpMint:path.join(OUT,'checkpoints','mints')
};
for(const d of Object.values(dirs))await fs.mkdir(d,{recursive:true});
const logPath=path.join(dirs.logs,'run.log');
function redactLogValue(s){let x=String(s);if(RPC_URL)x=x.split(RPC_URL).join('[REDACTED_RPC_URL]');if(API_KEY)x=x.split(API_KEY).join('[REDACTED_API_KEY]');return x;}
async function log(s){const line=`[${new Date().toISOString()}] ${redactLogValue(s)}`;console.log(line);await fs.appendFile(logPath,line+'\n');}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function sha(v){const b=Buffer.isBuffer(v)?v:Buffer.from(v);return crypto.createHash('sha256').update(b).digest('hex').toUpperCase();}
function stableObj(v){if(Array.isArray(v))return v.map(stableObj);if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v).sort())o[k]=stableObj(v[k]);return o;}return v;}
function stableString(v){return JSON.stringify(stableObj(v));}
function safeFile(s){return String(s).replace(/[^a-zA-Z0-9._-]/g,'_');}
function addr(v){if(v==null)return null;if(typeof v==='string')return v;if(typeof v?.toBase58==='function')return v.toBase58();if(typeof v?.toString==='function')return v.toString();return String(v);}
function integerString(v){if(v==null)return null;if(typeof v==='bigint')return v.toString();if(typeof v==='number'&&Number.isFinite(v))return String(Math.trunc(v));if(typeof v==='string'&&/^-?\d+$/.test(v))return v;if(typeof v?.toString==='function'){const s=v.toString();if(/^-?\d+$/.test(s))return s;}return null;}
function jsonSafe(v,seen=new WeakSet()){if(v==null||typeof v==='string'||typeof v==='number'||typeof v==='boolean')return v;if(typeof v==='bigint')return v.toString();if(Buffer.isBuffer(v)||v instanceof Uint8Array)return Buffer.from(v).toString('base64');if(typeof v?.toBase58==='function')return v.toBase58();if(typeof v?.toArrayLike==='function'&&v.constructor?.name==='BN')return v.toString(10);if(Array.isArray(v))return v.map(x=>jsonSafe(x,seen));if(typeof v==='object'){if(seen.has(v))return '[Circular]';seen.add(v);const o={};for(const[k,x]of Object.entries(v))o[k]=jsonSafe(x,seen);return o;}return String(v);}
function getAny(o,names){if(!o||typeof o!=='object')return null;for(const n of names)if(Object.prototype.hasOwnProperty.call(o,n))return o[n];const lc=new Map(Object.keys(o).map(k=>[k.toLowerCase(),k]));for(const n of names){const k=lc.get(n.toLowerCase());if(k)return o[k];}return null;}
function exactSolString(raw){if(raw==null)return null;let x=BigInt(raw);const neg=x<0n;if(neg)x=-x;const whole=x/1000000000n;const frac=(x%1000000000n).toString().padStart(9,'0').replace(/0+$/,'');return `${neg?'-':''}${whole}${frac?'.'+frac:''}`;}
function csvEscape(v){if(v===null||v===undefined)return'';const s=typeof v==='object'?JSON.stringify(v):String(v);return /[",\r\n]/.test(s)?`"${s.replaceAll('"','""')}"`:s;}
async function writeCsv(p,rows){if(!rows.length){await fs.writeFile(p,'');return;}const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))];const lines=[keys.join(',')];for(const r of rows)lines.push(keys.map(k=>csvEscape(r[k])).join(','));await fs.writeFile(p,lines.join('\n')+'\n');}
async function appendJsonl(p,obj){await fs.appendFile(p,JSON.stringify(obj)+'\n');}
function economicConfigSignature(cfg){const x=structuredClone(jsonSafe(cfg)||{});delete x.feeClaimer;delete x.leftoverReceiver;return sha(stableString(x));}
function parseSec(iso){const ms=Date.parse(iso);return Number.isFinite(ms)?Math.floor(ms/1000):null;}
function nameKey(s){return String(s||'').replaceAll('_','').toLowerCase();}

// -------- sealed parent verification --------
const lockPath=path.join(R3A,'data','LT-R6X-HOLDOUT-COHORT-LOCK.json');
const cohortPath=path.join(R3A,'data','SEALED-HOLDOUT-COHORT.json');
const lock=JSON.parse(await fs.readFile(lockPath,'utf8'));
const cohortFile=JSON.parse(await fs.readFile(cohortPath,'utf8'));
if(lock.cohort_lock_sha256!==COHORT_LOCK)throw new Error(`Cohort hash field mismatch ${lock.cohort_lock_sha256}`);
if(lock.parent_protocol_lock_sha256!==PARENT_PROTOCOL||lock.analysis_semantics_parent_annex_lock_sha256!==ANNEX_LOCK)throw new Error('Fresh cohort methodology parent mismatch');
const core={
  version:lock.version,parent_protocol_lock_sha256:lock.parent_protocol_lock_sha256,analysis_semantics_parent_annex_lock_sha256:lock.analysis_semantics_parent_annex_lock_sha256,fresh_audit_operationalization:lock.fresh_audit_operationalization,
  primary_dates_utc:lock.primary_dates_utc,backup_date_utc:lock.backup_date_utc,backup_activated:lock.backup_activated,
  selection_hash_definition:lock.selection_hash_definition,static_eligibility:lock.static_eligibility,members:lock.members
};
if(sha(stableString(core))!==COHORT_LOCK)throw new Error('Cohort canonical hash recomputation failed');
if(stableString(cohortFile)!==stableString(lock.members))throw new Error('SEALED-HOLDOUT-COHORT.json does not equal lock.members');
if(!Array.isArray(lock.members)||lock.members.length!==EXPECTED_POOLS)throw new Error(`Expected ${EXPECTED_POOLS} fresh members, got ${lock.members?.length}`);
if(lock.holdout_effect_data_seen!==false||lock.championship_hypothesis_tested!==false||lock.rank_inversion_claim_authorized!==false||lock.lt_r7_authorized!==false)throw new Error('Cohort inference lock not clean');

// -------- rate-limited network plumbing --------
let rpcCalls=0,rpcHttpRetries=0,rpcTransportRetries=0,rpcJsonRateRetries=0,rpcOperationRetries=0,rpcCheckpointHits=0;
let cgCalls=0,cgRetries=0,cgErrors=0,cgCheckpointHits=0;
let lastRpcAt=0,lastCgAt=0;
async function paceRpc(){const wait=Math.max(0,RPC_GAP_MS-(Date.now()-lastRpcAt));if(wait)await sleep(wait);}
async function paceCg(){const wait=Math.max(0,160-(Date.now()-lastCgAt));if(wait)await sleep(wait);}
function backoff(attempt,retryAfter=null){const h=Number.isFinite(retryAfter)&&retryAfter>0?retryAfter*1000:0;return Math.max(h,Math.min(120000,8000*(2**attempt)));}
async function rpcHttp(url,init,label='rpc'){
  let lastErr=null;
  for(let attempt=0;attempt<8;attempt++){
    await paceRpc();let res;
    try{rpcCalls++;lastRpcAt=Date.now();res=await fetch(url,init);}catch(e){lastErr=e;rpcTransportRetries++;const wait=backoff(attempt);await log(`RPC_TRANSPORT_RETRY label=${label} attempt=${attempt+1} wait_ms=${wait} error=${String(e?.message||e).slice(0,240)}`);await sleep(wait);continue;}
    if(res.status===429||res.status>=500){rpcHttpRetries++;const ra=Number(res.headers.get('retry-after'));const wait=backoff(attempt,ra);await log(`RPC_HTTP_RETRY label=${label} status=${res.status} attempt=${attempt+1} wait_ms=${wait}`);await sleep(wait);continue;}
    return res;
  }
  throw lastErr||new Error(`RPC HTTP retry budget exhausted label=${label}`);
}
async function rpcCall(method,params,label){
  for(let attempt=0;attempt<8;attempt++){
    const res=await rpcHttp(RPC_URL,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})},`${method}:${label}`);
    if(!res.ok){const t=await res.text();throw new Error(`RPC HTTP ${res.status} method=${method}: ${t.slice(0,500)}`);}
    const payload=await res.json();
    if(payload?.error){if(Number(payload.error.code)===429||/too many requests|rate limit/i.test(String(payload.error.message||''))){rpcJsonRateRetries++;const wait=backoff(attempt);await log(`RPC_JSON_RATE_RETRY method=${method} label=${label} attempt=${attempt+1} wait_ms=${wait}`);await sleep(wait);continue;}throw new Error(`RPC JSON error method=${method} code=${payload.error.code} message=${payload.error.message}`);}
    return payload?.result??null;
  }
  throw new Error(`RPC JSON retry budget exhausted method=${method} label=${label}`);
}
async function connectionFetch(url,init){return rpcHttp(url,init,'web3-connection');}
const connection=new Connection(RPC_URL,{commitment:'finalized',fetch:connectionFetch});
const client=new DynamicBondingCurveClient(connection,'finalized');
const program=createDbcProgram(connection,'finalized');
async function rpcOp(label,fn){let last;for(let i=0;i<6;i++){try{return await fn();}catch(e){last=e;rpcOperationRetries++;const wait=backoff(i);await log(`RPC_OP_RETRY label=${label} attempt=${i+1} wait_ms=${wait} error=${String(e?.message||e).slice(0,240)}`);await sleep(wait);}}throw last;}
async function cgGet(endpoint,params={},attempt=0){
  const url=new URL(BASE_URL+endpoint);for(const[k,v]of Object.entries(params))if(v!==undefined&&v!==null&&v!=='')url.searchParams.set(k,String(v));
  await paceCg();let res;
  try{cgCalls++;lastCgAt=Date.now();res=await fetch(url,{headers:{accept:'application/json','x-cg-pro-api-key':API_KEY,'user-agent':`${VERSION}/sealed-evidence`}});}catch(e){if(attempt<6){cgRetries++;const wait=Math.min(30000,800*(2**attempt));await sleep(wait);return cgGet(endpoint,params,attempt+1);}cgErrors++;throw e;}
  const text=await res.text();let body;try{body=text?JSON.parse(text):{};}catch{body={_non_json:text.slice(0,1000)};}
  if(!res.ok){if((res.status===429||res.status>=500)&&attempt<7){cgRetries++;const ra=Number(res.headers.get('retry-after'));const wait=Number.isFinite(ra)&&ra>0?ra*1000:Math.min(60000,1000*(2**attempt));await log(`CG_RETRY status=${res.status} wait_ms=${wait}`);await sleep(wait);return cgGet(endpoint,params,attempt+1);}cgErrors++;throw new Error(`CoinGecko HTTP ${res.status}: ${JSON.stringify(body).slice(0,800)}`);}
  return body;
}

// -------- Meteora event decoding --------
function messageProgramId(tx,ix){
  if(ix?.programId)return addr(ix.programId);
  const msg=tx?.transaction?.message;const idx=ix?.programIdIndex;if(msg==null||idx==null)return null;
  const staticKeys=(msg.staticAccountKeys||msg.accountKeys||[]).map(k=>typeof k==='string'?k:(k?.pubkey||k));
  if(idx<staticKeys.length)return addr(staticKeys[idx]);
  const j=idx-staticKeys.length;const w=tx?.meta?.loadedAddresses?.writable||[];if(j<w.length)return addr(w[j]);
  const r=tx?.meta?.loadedAddresses?.readonly||[];return addr(r[j-w.length]);
}
function decodeEvents(tx){
  const out=[];let globalOrdinal=0;
  for(const group of tx?.meta?.innerInstructions||[]){let innerOrdinal=0;for(const ix of group.instructions||[]){innerOrdinal++;if(messageProgramId(tx,ix)!==DBC_PROGRAM||typeof ix.data!=='string')continue;let raw;try{raw=Buffer.from(bs58.decode(ix.data));}catch{continue;}if(raw.length<16||!raw.subarray(0,8).equals(EVENT_TAG))continue;let evt=null;try{evt=program.coder.events.decode(raw.subarray(8).toString('base64'));}catch{}if(evt){globalOrdinal++;out.push({event_global_ordinal:globalOrdinal,parent_index:group.index,inner_ordinal:innerOrdinal,name:evt.name,data:evt.data,raw_cpi_data_base58:ix.data});}}}
  return out;
}
function swapFields(evt){
  const d=evt.data||{};const sr=getAny(d,['swapResult','swap_result'])||{};const sp=getAny(d,['swapParameters','swap_parameters'])||{};const trade=Number(integerString(getAny(d,['tradeDirection','trade_direction'])));
  const f={event_name:evt.name,event_pool:addr(getAny(d,['pool'])),event_config:addr(getAny(d,['config'])),event_direction:trade===1?'buy':trade===0?'sell':'unknown',event_trade_direction_raw:Number.isFinite(trade)?trade:null,event_swap_mode:integerString(getAny(sp,['swapMode','swap_mode'])),event_included_fee_input_raw:integerString(getAny(sr,['includedFeeInputAmount','included_fee_input_amount'])),event_excluded_fee_input_raw:integerString(getAny(sr,['excludedFeeInputAmount','excluded_fee_input_amount'])),event_amount_left_raw:integerString(getAny(sr,['amountLeft','amount_left'])),event_output_raw:integerString(getAny(sr,['outputAmount','output_amount'])),event_next_sqrt_price_raw:integerString(getAny(sr,['nextSqrtPrice','next_sqrt_price'])),event_trading_fee_raw:integerString(getAny(sr,['tradingFee','trading_fee'])),event_protocol_fee_raw:integerString(getAny(sr,['protocolFee','protocol_fee'])),event_referral_fee_raw:integerString(getAny(sr,['referralFee','referral_fee'])),event_quote_reserve_raw:integerString(getAny(d,['quoteReserveAmount','quote_reserve_amount'])),event_migration_threshold_raw:integerString(getAny(d,['migrationThreshold','migration_threshold'])),event_current_timestamp_raw:integerString(getAny(d,['currentTimestamp','current_timestamp']))};
  if(!['buy','sell'].includes(f.event_direction)||f.event_quote_reserve_raw==null||f.event_next_sqrt_price_raw==null||f.event_migration_threshold_raw==null)throw new Error(`EvtSwap2 missing critical fields name=${evt.name}`);
  if(f.event_direction==='buy'&&f.event_excluded_fee_input_raw==null)throw new Error('EvtSwap2 buy missing excludedFeeInputAmount');
  if(f.event_direction==='sell'&&f.event_output_raw==null)throw new Error('EvtSwap2 sell missing outputAmount');
  const exc=BigInt(f.event_excluded_fee_input_raw||'0'),out=BigInt(f.event_output_raw||'0'),tf=BigInt(f.event_trading_fee_raw||'0'),pf=BigInt(f.event_protocol_fee_raw||'0'),rf=BigInt(f.event_referral_fee_raw||'0'),post=BigInt(f.event_quote_reserve_raw);
  const delta=f.event_direction==='buy'?exc:-(out+tf+pf+rf);
  f.event_quote_reserve_delta_raw=delta.toString();f.event_quote_reserve_pre_raw=(post-delta).toString();
  return f;
}
function eventOrderKey(e){return [Number(e.slot)||0,Number.isFinite(Number(e.transaction_index))?Number(e.transaction_index):Number.MAX_SAFE_INTEGER,Number(e.parent_index)||0,Number(e.inner_ordinal)||0,String(e.signature)];}
function cmpOrder(a,b){const A=eventOrderKey(a),B=eventOrderKey(b);for(let i=0;i<4;i++)if(A[i]!==B[i])return A[i]-B[i];return A[4].localeCompare(B[4]);}
function chainOrder(events){
  // Reserve predecessor/successor state is authoritative. Slot/transaction/event order
  // only resolves a true duplicate-predecessor ambiguity; it never vetoes a valid state edge.
  const unused=new Set(events.map((_,i)=>i));const ordered=[];let current='0';
  while(unused.size){const candidates=[...unused].filter(i=>events[i].event_quote_reserve_pre_raw===current).sort((i,j)=>cmpOrder(events[i],events[j]));if(!candidates.length)break;const i=candidates[0],e=events[i];ordered.push(e);unused.delete(i);current=e.event_quote_reserve_raw;}
  return {ordered,unconsumed:[...unused].map(i=>events[i]),complete:events.length>0&&ordered.length===events.length&&ordered[0].event_quote_reserve_pre_raw==='0'};
}
function runSelfTests(){
  const a={signature:'Z',slot:10,transaction_index:2,parent_index:1,inner_ordinal:1,event_quote_reserve_pre_raw:'0',event_quote_reserve_raw:'100'};
  const b={signature:'A',slot:10,transaction_index:1,parent_index:1,inner_ordinal:1,event_quote_reserve_pre_raw:'100',event_quote_reserve_raw:'150'};
  const c={signature:'B',slot:11,transaction_index:0,parent_index:1,inner_ordinal:1,event_quote_reserve_pre_raw:'150',event_quote_reserve_raw:'25'};
  const x=chainOrder([b,c,a]);
  if(!x.complete||x.ordered.map(e=>e.signature).join(',')!=='Z,A,B')throw new Error('SELF_TEST_FAIL reserve-chain authority');
  if(sha(stableString({b:2,a:1}))!==sha(stableString({a:1,b:2})))throw new Error('SELF_TEST_FAIL canonical hash');
}
runSelfTests();

// -------- checkpoints --------
async function enumerateSignatures(member){
  const file=path.join(dirs.cpSig,`${safeFile(member.pool_address)}.json`);
  try{const c=JSON.parse(await fs.readFile(file,'utf8'));if(c?.complete===true&&c?.pool_address===member.pool_address){rpcCheckpointHits++;return c;}}catch{}
  const createdSec=parseSec(member.pool_created_at);if(createdSec==null)throw new Error(`invalid pool_created_at ${member.pool_address}`);
  let before=null,page=0,done=false;const rows=[];const pages=[];
  while(!done){page++;const cfg={limit:SIGNATURE_PAGE_LIMIT,commitment:'finalized'};if(before)cfg.before=before;const batch=await rpcCall('getSignaturesForAddress',[member.pool_address,cfg],`sig:${member.cohort_ordinal}:${page}`)||[];pages.push({page,rows:batch.length});rows.push(...batch);const finite=batch.map(x=>Number(x.blockTime)).filter(Number.isFinite);const oldest=finite.length?Math.min(...finite):Infinity;if(batch.length<SIGNATURE_PAGE_LIMIT||oldest<createdSec-CREATION_LOOKBACK_SECONDS)done=true;else before=batch[batch.length-1]?.signature;if(page>=MAX_SIGNATURE_PAGES&&!done)throw new Error(`Signature pagination safety limit reached pool=${member.pool_address}`);}
  const dedup=[...new Map(rows.map(x=>[x.signature,x])).values()];const rec={version:VERSION,pool_address:member.pool_address,pool_created_at:member.pool_created_at,complete:true,pages,rows:dedup};await fs.writeFile(file,JSON.stringify(rec));return rec;
}
async function fetchTransaction(signature){
  const file=path.join(dirs.cpTx,`${safeFile(signature)}.json`);
  try{const c=JSON.parse(await fs.readFile(file,'utf8'));rpcCheckpointHits++;return c;}catch{}
  const tx=await rpcCall('getTransaction',[signature,{encoding:'json',commitment:'finalized',maxSupportedTransactionVersion:MAX_TX_VERSION}],`tx:${signature.slice(0,12)}`);
  if(tx)await fs.writeFile(file,JSON.stringify(tx));return tx;
}
async function fetchConfig(configAddress){
  const file=path.join(dirs.cpCfg,`${safeFile(configAddress)}.json`);
  try{const c=JSON.parse(await fs.readFile(file,'utf8'));rpcCheckpointHits++;return c;}catch{}
  const cfg=await rpcOp(`config:${configAddress}`,()=>client.state.getPoolConfig(new PublicKey(configAddress)));if(!cfg)throw new Error(`Config decode null ${configAddress}`);const state=jsonSafe(cfg);await fs.writeFile(file,JSON.stringify(state));return state;
}
async function fetchMintEvidence(mints){
  const file=path.join(dirs.cpMint,'mint-evidence.json');try{const c=JSON.parse(await fs.readFile(file,'utf8'));if(c?.complete&&Array.isArray(c.rows)){rpcCheckpointHits++;return c.rows;}}catch{}
  const rows=[];for(let i=0;i<mints.length;i+=100){const batch=mints.slice(i,i+100);const result=await rpcCall('getMultipleAccounts',[batch,{encoding:'base64',commitment:'finalized'}],`mints:${i}`);const vals=result?.value||[];if(vals.length!==batch.length)throw new Error('getMultipleAccounts length mismatch');for(let j=0;j<batch.length;j++){const v=vals[j];if(!v)throw new Error(`Mint account missing ${batch[j]}`);const b=Buffer.from(v.data?.[0]||'','base64');if(b.length<45)throw new Error(`Mint account too short ${batch[j]}`);rows.push({mint:batch[j],owner:v.owner,decimals:b[44],data_len:b.length});}}
  await fs.writeFile(file,JSON.stringify({complete:true,rows}));return rows;
}
async function fetchCgRange(member,t0Sec){
  const file=path.join(dirs.cpCg,`${safeFile(member.pool_address)}.json`);const from=t0Sec-CG_ENVELOPE_PAD_SECONDS,to=t0Sec+MAX_HORIZON_SECONDS+CG_ENVELOPE_PAD_SECONDS;
  try{const c=JSON.parse(await fs.readFile(file,'utf8'));if(c?.complete&&c?.from===from&&c?.to===to&&c?.include_anomalous===false){cgCheckpointHits++;return c;}}catch{}
  let cursor=null,page=0;const data=[];const pages=[];
  do{page++;const payload=await cgGet(`/onchain/networks/solana/pools/${encodeURIComponent(member.pool_address)}/trades/range`,{from,to,token:'base',include_anomalous:'false',per_page:300,cursor});const d=Array.isArray(payload?.data)?payload.data:[];data.push(...d);cursor=payload?.meta?.next_cursor||null;pages.push({page,rows:d.length,next_cursor_present:!!cursor});if(page>=100&&cursor)throw new Error(`CoinGecko pagination safety limit pool=${member.pool_address}`);}while(cursor);
  const rec={complete:true,pool_address:member.pool_address,from,to,include_anomalous:false,token:'base',pages,data};await fs.writeFile(file,JSON.stringify(rec));return rec;
}
function normalizeCg(member,item){const a=item?.attributes||{};const tx=a.tx_hash||null;if(!tx)return null;const from=String(a.from_token_address||''),to=String(a.to_token_address||'');let direction='other';if(from===member.quote_token_address&&to===member.base_token_address)direction='buy';else if(from===member.base_token_address&&to===member.quote_token_address)direction='sell';return {cohort_ordinal:member.cohort_ordinal,date_utc:member.date_utc,pool_address:member.pool_address,cg_item_id:item?.id??null,tx_hash:tx,block_timestamp:a.block_timestamp??null,trader:a.tx_from_address??null,cg_kind:a.kind??null,direction,from_token_address:from,to_token_address:to,from_token_amount:a.from_token_amount==null?null:String(a.from_token_amount),to_token_amount:a.to_token_amount==null?null:String(a.to_token_amount),is_anomalous:a.is_anomalous===true};}

// -------- config/mint preflight --------
await log(`${VERSION} START cohort=${COHORT_LOCK} pools=${lock.members.length} out=${OUT}`);
await log(`RPC=[REDACTED] rpc_gap_ms=${RPC_GAP_MS} max_tx_version=${MAX_TX_VERSION}`);
const configMembers=new Map();for(const m of lock.members){if(!configMembers.has(m.native_config))configMembers.set(m.native_config,[]);configMembers.get(m.native_config).push(m);}
const configRows=[];const configBy=new Map();let ci=0;
for(const [configAddress,members] of configMembers){ci++;if(ci===1||ci%20===0||ci===configMembers.size)await log(`CONFIG_PROGRESS ${ci}/${configMembers.size}`);const state=await fetchConfig(configAddress);const sig=economicConfigSignature(state);const sealed=new Set(members.map(x=>x.economic_config_signature));if(sealed.size!==1||!sealed.has(sig))throw new Error(`Economic config signature drift config=${configAddress} recomputed=${sig} sealed=${[...sealed].join('|')}`);const threshold=integerString(getAny(state,['migrationQuoteThreshold','migration_quote_threshold']));const tokenDecimal=Number(getAny(state,['tokenDecimal','token_decimal']));const sqrtStart=integerString(getAny(state,['sqrtStartPrice','sqrt_start_price']));if(!threshold||!Number.isFinite(tokenDecimal)||!sqrtStart)throw new Error(`Config fields incomplete ${configAddress}`);const quoteMint=addr(getAny(state,['quoteMint','quote_mint']));if(quoteMint!==WSOL)throw new Error(`Config quote mint drift config=${configAddress} quote=${quoteMint}`);const row={config_address:configAddress,economic_config_signature:sig,config_state_sha256:sha(stableString(state)),quote_mint:quoteMint,sqrt_start_price_raw:sqrtStart,migration_sqrt_price_raw:integerString(getAny(state,['migrationSqrtPrice','migration_sqrt_price'])),migration_quote_threshold_raw:threshold,token_decimal:tokenDecimal,token_type:Number(getAny(state,['tokenType','token_type'])),collect_fee_mode:Number(getAny(state,['collectFeeMode','collect_fee_mode'])),config_version:Number(getAny(state,['version'])),sealed_member_count:members.length};configRows.push(row);configBy.set(configAddress,row);}
const mintRows=await fetchMintEvidence([...new Set(lock.members.map(x=>x.native_base_mint))]);const mintBy=new Map(mintRows.map(x=>[x.mint,x]));for(const m of lock.members){const cfg=configBy.get(m.native_config),mint=mintBy.get(m.native_base_mint);if(!cfg||!mint)throw new Error(`Static evidence join missing ${m.pool_address}`);if(Number(cfg.token_decimal)!==Number(mint.decimals))throw new Error(`Base decimal mismatch pool=${m.pool_address} cfg=${cfg.token_decimal} mint=${mint.decimals}`);}
await writeCsv(path.join(dirs.data,'config_static_evidence.csv'),configRows);
await writeCsv(path.join(dirs.data,'mint_decimal_evidence.csv'),mintRows);
await writeCsv(path.join(dirs.data,'verified_sealed_cohort.csv'),lock.members);

// -------- per-pool evidence acquisition --------
const poolRows=[],swapRows=[],curveRows=[],cgRows=[],mappingRows=[],sigWindowObjects=[],txEvidenceObjects=[],cgRawObjects=[];const acquisitionErrors=[];
for(let pi=0;pi<lock.members.length;pi++){
  const m=lock.members[pi];if(pi===0||((pi+1)%10)===0||pi===lock.members.length-1)await log(`POOL_PROGRESS ${pi+1}/${lock.members.length} ordinal=${m.cohort_ordinal} ${m.pool_address}`);
  try{
    const createdSec=parseSec(m.pool_created_at);const sigRec=await enumerateSignatures(m);const relevant=sigRec.rows.filter(x=>x.err==null&&Number.isFinite(Number(x.blockTime))&&Number(x.blockTime)>=createdSec-CREATION_LOOKBACK_SECONDS).sort((a,b)=>Number(a.blockTime)-Number(b.blockTime)||Number(a.slot)-Number(b.slot)||String(a.signature).localeCompare(String(b.signature)));
    const groups=new Map();for(const r of relevant){const sec=Number(r.blockTime);if(!groups.has(sec))groups.set(sec,[]);groups.get(sec).push(r);}const seconds=[...groups.keys()].sort((a,b)=>a-b);
    let tentativeT0=null;const fetched=new Map();const nativeEvents=[];const curveEvents=[];
    async function fetchGroup(sec){for(const sr of groups.get(sec)||[]){if(fetched.has(sr.signature))continue;const tx=await fetchTransaction(sr.signature);if(!tx)throw new Error(`getTransaction returned null signature=${sr.signature}`);fetched.set(sr.signature,tx);const evts=tx.meta?.err==null?decodeEvents(tx):[];const compact={pool_address:m.pool_address,signature:sr.signature,slot:sr.slot,block_time:sr.blockTime,transaction_index:tx.transactionIndex??null,tx_version:tx.version??'legacy',tx_success:tx.meta?.err==null,event_cpi:evts.map(e=>({event_global_ordinal:e.event_global_ordinal,parent_index:e.parent_index,inner_ordinal:e.inner_ordinal,name:e.name,raw_cpi_data_base58:e.raw_cpi_data_base58,event_pool:addr(getAny(e.data,['pool']))}))};txEvidenceObjects.push(compact);
        for(const e of evts){const k=nameKey(e.name),pool=addr(getAny(e.data,['pool']));if(pool!==m.pool_address)continue;if(k==='evtswap2'||k==='evtswap2withtransferhook'){const f=swapFields(e);nativeEvents.push({cohort_ordinal:m.cohort_ordinal,date_utc:m.date_utc,pool_address:m.pool_address,signature:sr.signature,slot:sr.slot,block_time:sr.blockTime,block_time_iso:new Date(Number(sr.blockTime)*1000).toISOString(),transaction_index:tx.transactionIndex??null,tx_version:tx.version??'legacy',parent_index:e.parent_index,inner_ordinal:e.inner_ordinal,event_global_ordinal:e.event_global_ordinal,raw_cpi_data_base58:e.raw_cpi_data_base58,...f});}else if(k.includes('evtcurvecomplete')){curveEvents.push({cohort_ordinal:m.cohort_ordinal,date_utc:m.date_utc,pool_address:m.pool_address,signature:sr.signature,slot:sr.slot,block_time:sr.blockTime,block_time_iso:new Date(Number(sr.blockTime)*1000).toISOString(),transaction_index:tx.transactionIndex??null,tx_version:tx.version??'legacy',parent_index:e.parent_index,inner_ordinal:e.inner_ordinal,event_global_ordinal:e.event_global_ordinal,raw_cpi_data_base58:e.raw_cpi_data_base58,event_name:e.name,event_data_json:JSON.stringify(jsonSafe(e.data))});}}
      }}
    for(const sec of seconds){await fetchGroup(sec);if(nativeEvents.some(e=>Number(e.block_time)===sec)){tentativeT0=sec;break;}}
    if(tentativeT0==null){poolRows.push({cohort_ordinal:m.cohort_ordinal,date_utc:m.date_utc,pool_address:m.pool_address,pool_created_at:m.pool_created_at,status:'NO_NATIVE_T0',signature_history_rows:sigRec.rows.length,signature_pages:sigRec.pages.length,native_chain_complete_zero_start:false});sigWindowObjects.push({pool_address:m.pool_address,pool_created_at:m.pool_created_at,t0_sec:null,rows:relevant});continue;}
    const cutoff=tentativeT0+MAX_HORIZON_SECONDS;for(const sec of seconds){if(sec<=tentativeT0||sec>cutoff)continue;await fetchGroup(sec);}
    for(const e of nativeEvents){if(e.event_config!==m.native_config)throw new Error(`EvtSwap2 config mismatch pool=${m.pool_address} event=${e.event_config} sealed=${m.native_config}`);if(e.event_migration_threshold_raw!==String(m.migration_quote_threshold_raw))throw new Error(`EvtSwap2 threshold mismatch pool=${m.pool_address} event=${e.event_migration_threshold_raw} sealed=${m.migration_quote_threshold_raw}`);}const chain=chainOrder(nativeEvents);if(!chain.ordered.length)throw new Error(`No ordered native swap chain ${m.pool_address}`);const t0=chain.ordered[0];const t0Sec=Number(t0.block_time);if(t0.event_quote_reserve_pre_raw!=='0')throw new Error(`Native root does not start at zero ${m.pool_address}`);
    // Keep only events that are truly in the frozen max window relative to chain T0, then rebuild/verify.
    const in120=nativeEvents.filter(e=>Number(e.block_time)>=t0Sec&&Number(e.block_time)<=t0Sec+MAX_HORIZON_SECONDS);const chain120=chainOrder(in120);for(let i=0;i<chain120.ordered.length;i++){const e=chain120.ordered[i];swapRows.push({...e,chain_ordinal:i+1,elapsed_seconds:Number(e.block_time)-t0Sec});}
    for(const e of curveEvents.filter(x=>Number(x.block_time)>=t0Sec&&Number(x.block_time)<=t0Sec+MAX_HORIZON_SECONDS))curveRows.push({...e,elapsed_seconds:Number(e.block_time)-t0Sec});
    const sigWindow=relevant.filter(x=>Number(x.blockTime)>=createdSec-CREATION_LOOKBACK_SECONDS&&Number(x.blockTime)<=t0Sec+MAX_HORIZON_SECONDS+1);sigWindowObjects.push({pool_address:m.pool_address,pool_created_at:m.pool_created_at,t0_sec:t0Sec,cutoff_120_sec:t0Sec+MAX_HORIZON_SECONDS,signature_history_rows:sigRec.rows.length,signature_pages:sigRec.pages.length,rows:sigWindow});
    const cg=await fetchCgRange(m,t0Sec);cgRawObjects.push(cg);const normalized=(cg.data||[]).map(x=>normalizeCg(m,x)).filter(Boolean);for(const r of normalized)cgRows.push(r);
    const nativeBySig=new Map();for(const e of chain120.ordered){if(!nativeBySig.has(e.signature))nativeBySig.set(e.signature,[]);nativeBySig.get(e.signature).push(e);}const cgBySig=new Map();for(const r of normalized){if(!cgBySig.has(r.tx_hash))cgBySig.set(r.tx_hash,[]);cgBySig.get(r.tx_hash).push(r);}const allSigs=new Set([...nativeBySig.keys(),...cgBySig.keys()]);for(const sig of allSigs){const ne=nativeBySig.get(sig)||[],ce=cgBySig.get(sig)||[];mappingRows.push({cohort_ordinal:m.cohort_ordinal,date_utc:m.date_utc,pool_address:m.pool_address,signature:sig,native_swap_event_count:ne.length,cg_trade_item_count:ce.length,native_chain_ordinals:ne.map(x=>chain120.ordered.indexOf(x)+1).join('|'),native_block_time:ne[0]?.block_time??null,cg_block_timestamps:ce.map(x=>x.block_timestamp).join('|'),mapped_one_to_one:ne.length===1&&ce.length===1});}
    poolRows.push({cohort_ordinal:m.cohort_ordinal,date_utc:m.date_utc,pool_address:m.pool_address,pool_created_at:m.pool_created_at,status:chain120.complete?'ACQUIRED':'CHAIN_INTEGRITY_FAIL',signature_history_rows:sigRec.rows.length,signature_pages:sigRec.pages.length,successful_signatures_considered:relevant.length,transactions_fetched_for_native_window:fetched.size,native_t0_signature:t0.signature,native_t0_slot:t0.slot,native_t0_block_time:t0Sec,native_t0_block_time_iso:new Date(t0Sec*1000).toISOString(),native_chain_complete_zero_start:chain120.complete,native_chain_event_count_120:chain120.ordered.length,native_chain_unconsumed_count_120:chain120.unconsumed.length,curve_complete_events_120:curveEvents.filter(x=>Number(x.block_time)>=t0Sec&&Number(x.block_time)<=t0Sec+MAX_HORIZON_SECONDS).length,cg_range_trade_items:normalized.length,cg_range_from_sec:cg.from,cg_range_to_sec:cg.to});
  }catch(e){acquisitionErrors.push({cohort_ordinal:m.cohort_ordinal,pool_address:m.pool_address,error:String(e?.stack||e)});await log(`POOL_ERROR ordinal=${m.cohort_ordinal} pool=${m.pool_address} error=${String(e?.message||e).slice(0,500)}`);}
}

// If a technical error occurred, persist partial diagnostics but do not create an evidence lock.
await writeCsv(path.join(dirs.data,'pool_native_acquisition.csv'),poolRows);
await writeCsv(path.join(dirs.data,'native_swap_events.csv'),swapRows);
await writeCsv(path.join(dirs.data,'curve_complete_events.csv'),curveRows);
await writeCsv(path.join(dirs.data,'coingecko_market_trades.csv'),cgRows);
await writeCsv(path.join(dirs.data,'observation_signature_mapping.csv'),mappingRows);
await fs.writeFile(path.join(dirs.evidence,'signature_windows.jsonl'),sigWindowObjects.map(x=>JSON.stringify(x)).join('\n')+(sigWindowObjects.length?'\n':''));
await fs.writeFile(path.join(dirs.evidence,'transaction_event_evidence.jsonl'),txEvidenceObjects.map(x=>JSON.stringify(x)).join('\n')+(txEvidenceObjects.length?'\n':''));
await fs.writeFile(path.join(dirs.evidence,'coingecko_raw_ranges.jsonl'),cgRawObjects.map(x=>JSON.stringify(x)).join('\n')+(cgRawObjects.length?'\n':''));
if(acquisitionErrors.length){await fs.writeFile(path.join(dirs.receipts,'LT-R6X-R3B-ERRORS.json'),JSON.stringify(acquisitionErrors,null,2)+'\n');const partial=`=== ${VERSION} ===\nOUTCOME=INCOMPLETE\nSEALED_POOLS=${lock.members.length}\nPOOLS_WITH_TECHNICAL_ERRORS=${acquisitionErrors.length}\nEVIDENCE_LOCK_CREATED=NO\nRETRY_SAME_OUTPUT_DIR=YES\nOUTPUT_DIR=${OUT}\n`;await fs.writeFile(path.join(dirs.receipts,'LT-R6X-R3B-SUMMARY.txt'),partial);console.log(partial.trim());process.exit(3);}

// -------- immutable evidence seal (before any effect statistic) --------
const lockedFiles=['data/verified_sealed_cohort.csv','data/config_static_evidence.csv','data/mint_decimal_evidence.csv','data/pool_native_acquisition.csv','data/native_swap_events.csv','data/curve_complete_events.csv','data/coingecko_market_trades.csv','data/observation_signature_mapping.csv','evidence/signature_windows.jsonl','evidence/transaction_event_evidence.jsonl','evidence/coingecko_raw_ranges.jsonl'];
const fileHashes={};for(const rel of lockedFiles)fileHashes[rel]=sha(await fs.readFile(path.join(OUT,...rel.split('/'))));
const evidenceCore={version:VERSION,parent_protocol_lock_sha256:PARENT_PROTOCOL,analysis_semantics_parent_annex_lock_sha256:ANNEX_LOCK,parent_cohort_lock_sha256:COHORT_LOCK,sealed_pool_count:lock.members.length,acquisition_rules:{solana_commitment:'finalized',max_supported_transaction_version:MAX_TX_VERSION,signature_source:'getSignaturesForAddress(pool address), newest-to-oldest until before pool_created_at - 30s',native_t0:'first successful EvtSwap2 root with inferred pre-swap quote reserve = 0',native_max_horizon_seconds:MAX_HORIZON_SECONDS,coin_gecko_board_a_feed:'pool trades/range, token=base, include_anomalous=false',coin_gecko_envelope:'native T0 - 2s through native T0 + 122s',effect_statistics_computed:false},file_sha256:fileHashes};
const evidenceLockSha=sha(stableString(evidenceCore));const evidenceLock={...evidenceCore,evidence_lock_sha256:evidenceLockSha,inference_lock:{championship_effect_computed:false,rank_inversion_computed:false,top20_computed:false,lt_r7_authorized:false},sealed_at:new Date().toISOString()};
await fs.writeFile(path.join(dirs.data,'LT-R6X-EVIDENCE-LOCK.json'),JSON.stringify(evidenceLock,null,2)+'\n');
const statusCounts={};for(const r of poolRows)statusCounts[r.status]=(statusCounts[r.status]||0)+1;
const receipt={version:VERSION,outcome:'PASS',parent_protocol_lock_sha256:PARENT_PROTOCOL,analysis_semantics_parent_annex_lock_sha256:ANNEX_LOCK,parent_cohort_lock_sha256:COHORT_LOCK,evidence_lock_sha256:evidenceLockSha,counts:{sealed_pools:lock.members.length,pool_status_counts:statusCounts,config_count:configRows.length,mint_count:mintRows.length,rpc_calls:rpcCalls,rpc_http_retries:rpcHttpRetries,rpc_transport_retries:rpcTransportRetries,rpc_json_rate_retries:rpcJsonRateRetries,rpc_operation_retries:rpcOperationRetries,rpc_checkpoint_hits:rpcCheckpointHits,coingecko_calls:cgCalls,coingecko_retries:cgRetries,coingecko_errors:cgErrors,coingecko_checkpoint_hits:cgCheckpointHits},inference_lock:{championship_effect_computed:false,rank_inversion_computed:false,top20_computed:false,lt_r7_authorized:false}};
await fs.writeFile(path.join(dirs.receipts,'LT-R6X-R3B-RECEIPT.json'),JSON.stringify(receipt,null,2)+'\n');
const summary=[`=== ${VERSION} ===`,'OUTCOME=PASS',`PARENT_COHORT_LOCK_SHA256=${COHORT_LOCK}`,`EVIDENCE_LOCK_SHA256=${evidenceLockSha}`,`SEALED_POOLS=${lock.members.length}`,`POOL_STATUS_COUNTS=${JSON.stringify(statusCounts)}`,`CONFIGS_VERIFIED=${configRows.length}`,`MINTS_VERIFIED=${mintRows.length}`,`RPC_CALLS=${rpcCalls}`,`COINGECKO_CALLS=${cgCalls}`,'EFFECT_STATISTICS_COMPUTED=NO','TOP20_COMPUTED=NO','RANK_INVERSION_COMPUTED=NO','LT_R7_AUTHORIZED=NO',`OUTPUT_DIR=${OUT}`].join('\n')+'\n';
await fs.writeFile(path.join(dirs.receipts,'LT-R6X-R3B-SUMMARY.txt'),summary);
const sums=[];for(const rel of [...lockedFiles,'data/LT-R6X-EVIDENCE-LOCK.json','receipts/LT-R6X-R3B-RECEIPT.json','receipts/LT-R6X-R3B-SUMMARY.txt'])sums.push(`${sha(await fs.readFile(path.join(OUT,...rel.split('/'))))}  ${rel}`);await fs.writeFile(path.join(dirs.receipts,'SHA256SUMS.txt'),sums.join('\n')+'\n');
console.log(summary.trim());
