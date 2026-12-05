#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import { Connection, PublicKey } from '@solana/web3.js';
import { DynamicBondingCurveClient } from '@meteora-ag/dynamic-bonding-curve-sdk';

const VERSION='LeaderboardAutopsy-E6B-Fresh-Cohort-v1.0.0';
const PARENT_PROTOCOL='5BAAEA5DF1FD562369F0CE284DD6109A64B0030CFAB96478F91ED0D5D6263CE7';
const ANNEX_LOCK='D298B2992FDE905E86D0F51582A8742AFE87B016DD4633C6C245B53062F66D3C';
const BASE_URL='https://pro-api.coingecko.com/api/v3';
const NETWORK='solana';
const DEX='meteora-dbc';
const WSOL='So11111111111111111111111111111111111111112';
// E6B parameterizes the product audit date. The original holdout dates remain only in the frozen parent annex.
let PRIMARY_DATES=[];
let BACKUP_DATE=null;
const INITIAL_PRESAMPLE=320;
const EXPANSION_CHUNK=160;
const PRIMARY_TARGET=140;
const BACKUP_TRIGGER_TOTAL=0;
const MINIMUM_STATIC_SELECTED=140;
const PREFERRED_STATIC_SELECTED=140;
const PAGE_SIZE=20;
const MAX_PAGES_PER_DATE=500;
const AGE_PADDING_HOURS=0.75;

function arg(name,fallback=null){const i=process.argv.indexOf(name);return i>=0&&i+1<process.argv.length?process.argv[i+1]:fallback;}
const TARGET_DATE=arg('--date','');
if(!/^\d{4}-\d{2}-\d{2}$/.test(TARGET_DATE)){console.error('FATAL: --date YYYY-MM-DD is required');process.exit(2);}
PRIMARY_DATES=[TARGET_DATE];
const R2GA=path.resolve(arg('--r2ga-run',''));
const OUT=path.resolve(arg('--out',path.join(process.cwd(),`LT-R6X-R3A-${Date.now()}`)));
const RPC_URL=arg('--rpc-url',process.env.SOLANA_RPC_URL||'https://api.mainnet.solana.com');
const API_KEY=process.env.COINGECKO_API_KEY||'';
if(!R2GA||R2GA===path.resolve('')){console.error('FATAL: --r2ga-run is required');process.exit(2);}
if(!API_KEY){console.error('FATAL: COINGECKO_API_KEY is not set');process.exit(2);}

const dirs={data:path.join(OUT,'data'),receipts:path.join(OUT,'receipts'),logs:path.join(OUT,'logs'),checkpoints:path.join(OUT,'checkpoints')};
for(const d of Object.values(dirs))await fs.mkdir(d,{recursive:true});
const logPath=path.join(dirs.logs,'run.log');
function redactLogValue(s){let x=String(s);if(RPC_URL)x=x.split(RPC_URL).join('[REDACTED_RPC_URL]');if(API_KEY)x=x.split(API_KEY).join('[REDACTED_API_KEY]');return x;}
async function log(s){const x=`[${new Date().toISOString()}] ${redactLogValue(s)}`;console.log(x);await fs.appendFile(logPath,x+'\n');}
function sleep(ms){return new Promise(r=>setTimeout(r,ms));}
function sha(v){const b=Buffer.isBuffer(v)?v:Buffer.from(v);return crypto.createHash('sha256').update(b).digest('hex').toUpperCase();}
function stable(v){if(Array.isArray(v))return v.map(stable);if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v).sort())o[k]=stable(v[k]);return o;}return v;}
function safeFile(s){return String(s).replace(/[^a-zA-Z0-9._-]/g,'_');}
function addr(v){if(v==null)return null;if(typeof v==='string')return v;if(typeof v?.toBase58==='function')return v.toBase58();if(typeof v?.toString==='function')return v.toString();return String(v);}
function integerString(v){if(v==null)return null;if(typeof v==='bigint')return v.toString();if(typeof v==='number'&&Number.isFinite(v))return String(Math.trunc(v));if(typeof v==='string'&&/^-?\d+$/.test(v))return v;if(typeof v?.toString==='function'){const s=v.toString();if(/^-?\d+$/.test(s))return s;}return null;}
function jsonSafe(v,seen=new WeakSet()){if(v==null||typeof v==='string'||typeof v==='number'||typeof v==='boolean')return v;if(typeof v==='bigint')return v.toString();if(Buffer.isBuffer(v)||v instanceof Uint8Array)return Buffer.from(v).toString('base64');if(typeof v?.toBase58==='function')return v.toBase58();if(typeof v?.toArrayLike==='function'&&v.constructor?.name==='BN')return v.toString(10);if(Array.isArray(v))return v.map(x=>jsonSafe(x,seen));if(typeof v==='object'){if(seen.has(v))return '[Circular]';seen.add(v);const o={};for(const [k,x] of Object.entries(v))o[k]=jsonSafe(x,seen);return o;}return String(v);}
function getAny(o,names){if(!o||typeof o!=='object')return null;for(const n of names)if(Object.prototype.hasOwnProperty.call(o,n))return o[n];const lc=new Map(Object.keys(o).map(k=>[k.toLowerCase(),k]));for(const n of names){const k=lc.get(n.toLowerCase());if(k)return o[k];}return null;}
function csvEscape(v){if(v===null||v===undefined)return'';const s=typeof v==='object'?JSON.stringify(v):String(v);return /[",\r\n]/.test(s)?`"${s.replaceAll('"','""')}"`:s;}
async function writeCsv(p,rows){if(!rows.length){await fs.writeFile(p,'');return;}const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))];const lines=[keys.join(',')];for(const r of rows)lines.push(keys.map(k=>csvEscape(r[k])).join(','));await fs.writeFile(p,lines.join('\n')+'\n');}
function dateBounds(date){const start=new Date(`${date}T00:00:00.000Z`);const end=new Date(start.getTime()+86400000);return{start,end};}
function inferredAddress(resource){const a=resource?.attributes?.address;if(a)return a;const id=resource?.id||'';const prefix=`${NETWORK}_`;return id.startsWith(prefix)?id.slice(prefix.length):null;}
function indexIncluded(payload){const m=new Map();for(const item of payload?.included||[])if(item?.id&&item?.type)m.set(`${item.type}:${item.id}`,item);return m;}
function relationshipResource(pool,name,inc){const ref=pool?.relationships?.[name]?.data;if(!ref?.id||!ref?.type)return null;return inc.get(`${ref.type}:${ref.id}`)||{id:ref.id,type:ref.type,attributes:{}};}
function exactSolString(raw){if(raw==null)return null;let x=BigInt(raw);const neg=x<0n;if(neg)x=-x;const whole=x/1000000000n;const frac=(x%1000000000n).toString().padStart(9,'0').replace(/0+$/,'');return `${neg?'-':''}${whole}${frac?'.'+frac:''}`;}
function economicConfigSignature(cfg){const x=structuredClone(jsonSafe(cfg)||{});delete x.feeClaimer;delete x.leftoverReceiver;return sha(JSON.stringify(stable(x)));}
function selectionHash(date,poolAddress){return sha(PARENT_PROTOCOL+date+poolAddress);}

// Verify the frozen parent annex before seeing any holdout identity.
const annexPath=path.join(R2GA,'data','LT-R6X-IMPLEMENTATION-ANNEX.json');
const annexBytes=await fs.readFile(annexPath);
const annex=JSON.parse(annexBytes.toString('utf8'));
if(annex.annex_lock_sha256!==ANNEX_LOCK)throw new Error(`Annex hash field mismatch ${annex.annex_lock_sha256}`);
const annexCore=structuredClone(annex);delete annexCore.annex_lock_sha256;
if(sha(JSON.stringify(stable(annexCore)))!==ANNEX_LOCK)throw new Error('Annex canonical hash recomputation failed');
if(annex.parent_protocol_lock_sha256!==PARENT_PROTOCOL)throw new Error('Annex parent protocol mismatch');
if(annex?.inference_lock?.holdout_effect_data_seen!==false||annex?.inference_lock?.championship_hypothesis_tested!==false||annex?.inference_lock?.rank_inversion_claim_authorized!==false||annex?.inference_lock?.lt_r7_authorized!==false)throw new Error('Annex inference lock is not clean');

let cgRequests=0,cgRetries=0,cgErrors=0;
async function cgGet(endpoint,params={},attempt=0){const url=new URL(BASE_URL+endpoint);for(const[k,v]of Object.entries(params))if(v!==undefined&&v!==null&&v!=='')url.searchParams.set(k,String(v));cgRequests++;let res;try{res=await fetch(url,{headers:{accept:'application/json','x-cg-pro-api-key':API_KEY,'user-agent':`${VERSION}/effect-blind-cohort-acquisition`}});}catch(e){if(attempt<5){cgRetries++;await sleep(Math.min(15000,900*(2**attempt)));return cgGet(endpoint,params,attempt+1);}cgErrors++;throw new Error(`CoinGecko transport failure: ${e.message}`);}const text=await res.text();let body;try{body=text?JSON.parse(text):{};}catch{body={_non_json:text.slice(0,1000)};}if(!res.ok){if((res.status===429||res.status>=500)&&attempt<6){cgRetries++;const ra=Number(res.headers.get('retry-after'));const wait=Number.isFinite(ra)&&ra>0?ra*1000:Math.min(20000,1000*(2**attempt));await log(`CG_RETRY status=${res.status} wait_ms=${wait}`);await sleep(wait);return cgGet(endpoint,params,attempt+1);}cgErrors++;throw new Error(`CoinGecko HTTP ${res.status}: ${JSON.stringify(body).slice(0,800)}`);}await sleep(140);return body;}

let rpcCalls=0,rpcStatusRetries=0,rpcTransportRetries=0,rpcOperationRetries=0;
const rpcFetch=async(url,init)=>{let lastErr=null;for(let attempt=0;attempt<8;attempt++){rpcCalls++;try{const res=await fetch(url,init);if(res.status!==429&&res.status<500){await sleep(325);return res;}rpcStatusRetries++;const ra=Number(res.headers.get('retry-after'));const wait=Number.isFinite(ra)&&ra>0?ra*1000:Math.min(30000,1200*(2**attempt));await log(`RPC_HTTP_RETRY status=${res.status} wait_ms=${wait}`);await sleep(wait);}catch(e){lastErr=e;rpcTransportRetries++;const wait=Math.min(30000,1200*(2**attempt));await log(`RPC_TRANSPORT_RETRY attempt=${attempt+1} wait_ms=${wait} error=${String(e?.message||e).slice(0,200)}`);await sleep(wait);}}if(lastErr)throw lastErr;throw new Error('RPC retry budget exhausted');};
const connection=new Connection(RPC_URL,{commitment:'finalized',fetch:rpcFetch});
const client=new DynamicBondingCurveClient(connection,'finalized');
async function rpcOp(label,fn){let last;for(let i=0;i<5;i++){try{return await fn();}catch(e){last=e;rpcOperationRetries++;const wait=Math.min(20000,900*(2**i));await log(`RPC_OP_RETRY ${label} attempt=${i+1} wait_ms=${wait} error=${String(e?.message||e).slice(0,240)}`);await sleep(wait);}}throw last;}

const snapshotAt=new Date();
await log(`${VERSION} START date=${TARGET_DATE} r2ga=${R2GA} out=${OUT}`);
await log(`PARENT_PROTOCOL=${PARENT_PROTOCOL}`);
await log(`ANNEX_LOCK=${ANNEX_LOCK}`);
await log(`DISCOVERY_EFFECT_FIELDS_PERSISTED=NO`);

async function discoverDate(date){const file=path.join(dirs.data,`discovery-${date}.json`);try{const cached=JSON.parse(await fs.readFile(file,'utf8'));if(cached?.complete===true&&cached?.date===date){await log(`DISCOVERY_CACHE_HIT date=${date} exact_rows=${cached.exact_date_rows.length}`);return cached;}}catch{}
  const {start,end}=dateBounds(date);const ageMin=Math.max(0,(snapshotAt.getTime()-end.getTime())/3600000-AGE_PADDING_HOURS);const ageMax=(snapshotAt.getTime()-start.getTime())/3600000+AGE_PADDING_HOURS;const dedup=new Map();const pageReceipts=[];
  for(let page=1;page<=MAX_PAGES_PER_DATE;page++){const payload=await cgGet('/onchain/pools/megafilter',{page,networks:NETWORK,dexes:DEX,include:'base_token,quote_token,dex,network',pool_created_hour_min:ageMin,pool_created_hour_max:ageMax,sort:'pool_created_at_desc'});const data=Array.isArray(payload?.data)?payload.data:[];const inc=indexIncluded(payload);let exactThisPage=0;for(const pool of data){const attrs=pool?.attributes||{};const created=new Date(attrs.pool_created_at);if(!Number.isFinite(created.getTime())||created<start||created>=end)continue;const base=relationshipResource(pool,'base_token',inc);const quote=relationshipResource(pool,'quote_token',inc);const dex=relationshipResource(pool,'dex',inc);const net=relationshipResource(pool,'network',inc);const poolAddress=attrs.address||(String(pool?.id||'').startsWith(`${NETWORK}_`)?String(pool.id).slice(NETWORK.length+1):null);if(!poolAddress)continue;const row={date_utc:date,pool_address:poolAddress,pool_created_at:created.toISOString(),base_token_address:inferredAddress(base),base_token_symbol:base?.attributes?.symbol??null,base_token_name:base?.attributes?.name??null,quote_token_address:inferredAddress(quote),quote_token_symbol:quote?.attributes?.symbol??null,dex_id:dex?.id??pool?.relationships?.dex?.data?.id??null,network_id:net?.id??pool?.relationships?.network?.data?.id??null};dedup.set(poolAddress,row);exactThisPage++;}pageReceipts.push({page,rows_received:data.length,exact_date_rows_seen:exactThisPage});if(page===1||page%25===0)await log(`DISCOVERY date=${date} page=${page} rows=${data.length} exact_accum=${dedup.size}`);if(data.length<PAGE_SIZE)break;if(page===MAX_PAGES_PER_DATE)throw new Error(`Megafilter hit MAX_PAGES_PER_DATE=${MAX_PAGES_PER_DATE} for ${date}; exact-date population may be truncated`);}
  const exact=[...dedup.values()].sort((a,b)=>a.pool_created_at.localeCompare(b.pool_created_at)||a.pool_address.localeCompare(b.pool_address));const wsol=exact.filter(x=>x.quote_token_address===WSOL).map(x=>({...x,selection_hash:selectionHash(date,x.pool_address)})).sort((a,b)=>a.selection_hash.localeCompare(b.selection_hash)||a.pool_address.localeCompare(b.pool_address));const result={version:VERSION,date,complete:true,snapshot_at:snapshotAt.toISOString(),query_age_padding_hours:AGE_PADDING_HOURS,exact_date_rows:exact,wsol_hash_order:wsol,page_receipts:pageReceipts};await fs.writeFile(file,JSON.stringify(result,null,2)+'\n');await log(`DISCOVERY_COMPLETE date=${date} exact=${exact.length} wsol=${wsol.length} pages=${pageReceipts.length}`);return result;}

const configCheckpointPath=path.join(dirs.checkpoints,'config-static.json');let configStatic={};try{configStatic=JSON.parse(await fs.readFile(configCheckpointPath,'utf8'));}catch{}
const classCheckpointPath=path.join(dirs.checkpoints,'static-classification.jsonl');const classMap=new Map();try{for(const line of (await fs.readFile(classCheckpointPath,'utf8')).split(/\r?\n/)){if(!line.trim())continue;const r=JSON.parse(line);classMap.set(`${r.date_utc}|${r.pool_address}`,r);}}catch{}
async function saveConfigCheckpoint(){await fs.writeFile(configCheckpointPath,JSON.stringify(configStatic,null,2)+'\n');}
async function appendClass(r){await fs.appendFile(classCheckpointPath,JSON.stringify(r)+'\n');classMap.set(`${r.date_utc}|${r.pool_address}`,r);}

async function getStaticConfig(configPk){if(configStatic[configPk])return configStatic[configPk];const cfg=await rpcOp(`config:${configPk}`,()=>client.state.getPoolConfig(new PublicKey(configPk)));if(!cfg)return null;const state=jsonSafe(cfg);const thresholdRaw=integerString(getAny(cfg,['migrationQuoteThreshold','migration_quote_threshold']));const quoteMint=addr(getAny(cfg,['quoteMint','quote_mint']));const tokenTypeRaw=getAny(cfg,['tokenType','token_type']);const tokenType=tokenTypeRaw==null?null:Number(tokenTypeRaw);const tfRaw=getAny(cfg,['transferFeeBasisPoints','transfer_fee_basis_points']);const transferFeeBps=tfRaw==null?0:Number(tfRaw);const rec={config_address:configPk,quote_mint:quoteMint,migration_quote_threshold_raw:thresholdRaw,migration_quote_threshold_sol:thresholdRaw?exactSolString(thresholdRaw):null,token_type:Number.isFinite(tokenType)?tokenType:null,transfer_fee_bps:Number.isFinite(transferFeeBps)?transferFeeBps:null,economic_config_signature:economicConfigSignature(cfg)};configStatic[configPk]=rec;await saveConfigCheckpoint();return rec;}

async function classifyCandidate(date,row,ordinal){const key=`${date}|${row.pool_address}`;if(classMap.has(key))return classMap.get(key);const pool=await rpcOp(`pool:${row.pool_address}`,()=>client.state.getPool(new PublicKey(row.pool_address)));if(!pool){const rec={date_utc:date,hash_ordinal:ordinal,pool_address:row.pool_address,pool_created_at:row.pool_created_at,selection_hash:row.selection_hash,base_token_address:row.base_token_address,quote_token_address:row.quote_token_address,static_eligible:false,static_exclusion_reasons:'NATIVE_POOL_DECODE_NULL'};await appendClass(rec);return rec;}const ps=pool.poolState??pool;const configPk=addr(getAny(ps,['config']));const creator=addr(getAny(ps,['creator']));const nativeBase=addr(getAny(ps,['baseMint','base_mint']));if(!configPk||!nativeBase)throw new Error(`Native static identity incomplete for ${row.pool_address}`);if(!row.base_token_address)throw new Error(`CoinGecko base-token identity missing for considered pool ${row.pool_address}`);if(nativeBase!==row.base_token_address)throw new Error(`CoinGecko/native base mint mismatch pool=${row.pool_address} cg=${row.base_token_address} native=${nativeBase}`);const cfg=await getStaticConfig(configPk);if(!cfg)throw new Error(`Native config decode null ${configPk} for ${row.pool_address}`);const reasons=[];if(cfg.quote_mint!==WSOL)reasons.push('NATIVE_QUOTE_NOT_WSOL');if(!cfg.migration_quote_threshold_raw||BigInt(cfg.migration_quote_threshold_raw)<1000000000n)reasons.push('MIGRATION_THRESHOLD_LT_1_SOL');if(cfg.transfer_fee_bps!==0)reasons.push('NONZERO_TRANSFER_FEE');if(![0,1].includes(cfg.token_type))reasons.push('TOKEN_TYPE_NOT_ALLOWED');const rec={date_utc:date,hash_ordinal:ordinal,pool_address:row.pool_address,pool_created_at:row.pool_created_at,selection_hash:row.selection_hash,base_token_address:row.base_token_address,quote_token_address:row.quote_token_address,native_base_mint:nativeBase,native_quote_mint:cfg.quote_mint,native_config:configPk,native_creator:creator,migration_quote_threshold_raw:cfg.migration_quote_threshold_raw,migration_quote_threshold_sol:cfg.migration_quote_threshold_sol,transfer_fee_bps:cfg.transfer_fee_bps,token_type:cfg.token_type,economic_config_signature:cfg.economic_config_signature,static_eligible:reasons.length===0,static_exclusion_reasons:reasons.join('|')};await appendClass(rec);return rec;}

async function selectForDate(date,target){const disc=await discoverDate(date);const candidates=disc.wsol_hash_order;if(!candidates.length)return{date,target,selected:[],considered:[],population:disc};let limit=Math.min(INITIAL_PRESAMPLE,candidates.length);let i=0;const selected=[];const considered=[];while(i<candidates.length&&selected.length<target){if(i>=limit){const old=limit;limit=Math.min(limit+EXPANSION_CHUNK,candidates.length);await log(`PRESAMPLE_EXPAND date=${date} from=${old} to=${limit}`);}if(i>=limit)continue;const row=candidates[i];const rec=await classifyCandidate(date,row,i+1);considered.push(rec);if(rec.static_eligible)selected.push(rec);i++;if(i===1||i%25===0||selected.length===target)await log(`STATIC_PROGRESS date=${date} considered=${i}/${candidates.length} eligible=${selected.length}/${target}`);}return{date,target,selected,considered,population:disc,considered_count:i,wsol_population:candidates.length};}

const primaryResults=[];for(const date of PRIMARY_DATES)primaryResults.push(await selectForDate(date,PRIMARY_TARGET));let selected=[...primaryResults.flatMap(x=>x.selected)];let backupResult=null;if(false && selected.length<BACKUP_TRIGGER_TOTAL){const need=Math.max(0,PREFERRED_STATIC_SELECTED-selected.length);await log(`BACKUP_ACTIVATED primary_selected=${selected.length} backup_target=${need}`);backupResult=await selectForDate(BACKUP_DATE,need);selected.push(...backupResult.selected);}else{await log(`BACKUP_NOT_ACTIVATED primary_selected=${selected.length} trigger=${BACKUP_TRIGGER_TOTAL}`);}

const allResults=backupResult?[...primaryResults,backupResult]:primaryResults;const dateCounts=Object.fromEntries(allResults.map(r=>[r.date,r.selected.length]));const total=selected.length;const maxShare=total?Math.max(...Object.values(dateCounts))/total:null;if(total<MINIMUM_STATIC_SELECTED)throw new Error(`Static-selected total ${total} below frozen minimum ${MINIMUM_STATIC_SELECTED}`);if(maxShare>1.0)throw new Error(`Single-date share ${maxShare} exceeds product single-date maximum 1.0`);
selected=selected.sort((a,b)=>a.date_utc.localeCompare(b.date_utc)||a.selection_hash.localeCompare(b.selection_hash)||a.pool_address.localeCompare(b.pool_address));

const cohortRows=selected.map((r,i)=>({cohort_ordinal:i+1,date_utc:r.date_utc,pool_address:r.pool_address,pool_created_at:r.pool_created_at,selection_hash:r.selection_hash,base_token_address:r.base_token_address,quote_token_address:r.quote_token_address,native_base_mint:r.native_base_mint,native_quote_mint:r.native_quote_mint,native_config:r.native_config,native_creator:r.native_creator,migration_quote_threshold_raw:r.migration_quote_threshold_raw,migration_quote_threshold_sol:r.migration_quote_threshold_sol,transfer_fee_bps:r.transfer_fee_bps,token_type:r.token_type,economic_config_signature:r.economic_config_signature}));
const cohortCore={version:VERSION,parent_protocol_lock_sha256:PARENT_PROTOCOL,analysis_semantics_parent_annex_lock_sha256:ANNEX_LOCK,fresh_audit_operationalization:{audit_date_utc:TARGET_DATE,target_per_date:PRIMARY_TARGET,holdout_date_rules_reused:false,selection_and_static_eligibility_reused:true},primary_dates_utc:PRIMARY_DATES,backup_date_utc:BACKUP_DATE,backup_activated:false,selection_hash_definition:'SHA256(parent_protocol_lock_sha256 + YYYY-MM-DD + pool_address)',static_eligibility:{network:NETWORK,dex_id:DEX,quote_mint:WSOL,minimum_migration_quote_threshold_lamports:'1000000000',transfer_fee_bps:0,token_types_allowed:[0,1],require_native_pool_decode:true},members:cohortRows};
const cohortLock=sha(JSON.stringify(stable(cohortCore)));
const lock={...cohortCore,cohort_lock_sha256:cohortLock,holdout_effect_data_seen:false,championship_hypothesis_tested:false,rank_inversion_claim_authorized:false,lt_r7_authorized:false,sealed_at:new Date().toISOString()};

const discoveryRows=[];for(const r of allResults)for(const x of r.population.exact_date_rows)discoveryRows.push(x);
const hashRows=[];for(const r of allResults)for(let i=0;i<r.population.wsol_hash_order.length;i++){const x=r.population.wsol_hash_order[i];hashRows.push({...x,hash_ordinal:i+1});}
const consideredRows=[];for(const r of allResults)consideredRows.push(...r.considered);
await writeCsv(path.join(dirs.data,'discovery_identity_inventory.csv'),discoveryRows);
await writeCsv(path.join(dirs.data,'wsol_hash_order.csv'),hashRows);
await writeCsv(path.join(dirs.data,'static_classification.csv'),consideredRows);
await writeCsv(path.join(dirs.data,'SEALED-HOLDOUT-COHORT.csv'),cohortRows);
await fs.writeFile(path.join(dirs.data,'SEALED-HOLDOUT-COHORT.json'),JSON.stringify(cohortRows,null,2)+'\n');
await fs.writeFile(path.join(dirs.data,'LT-R6X-HOLDOUT-COHORT-LOCK.json'),JSON.stringify(lock,null,2)+'\n');

const perDate=allResults.map(r=>({date:r.date,exact_date_pool_count:r.population.exact_date_rows.length,wsol_candidate_count:r.population.wsol_hash_order.length,considered_count:r.considered_count??0,static_selected_count:r.selected.length,target:r.target}));
const receipt={version:VERSION,outcome:'PASS',started_at:snapshotAt.toISOString(),finished_at:new Date().toISOString(),parent_protocol_lock_sha256:PARENT_PROTOCOL,implementation_annex_lock_sha256:ANNEX_LOCK,cohort_lock_sha256:cohortLock,backup_activated:!!backupResult,counts:{static_selected_total:total,minimum_static_selected:MINIMUM_STATIC_SELECTED,preferred_static_selected:PREFERRED_STATIC_SELECTED,max_single_date_share:maxShare,coingecko_requests:cgRequests,coingecko_retries:cgRetries,coingecko_errors:cgErrors,rpc_calls:rpcCalls,rpc_http_status_retries:rpcStatusRetries,rpc_transport_retries:rpcTransportRetries,rpc_operation_retries:rpcOperationRetries},per_date:perDate,effect_blind_guards:{coingecko_raw_pages_persisted:false,coingecko_effect_fields_persisted:false,trades_fetched:false,historical_transactions_fetched:false,return_computed:false,volume_used:false,fdv_used:false,reserve_usd_used:false,rank_computed:false},inference_lock:{holdout_effect_data_seen:false,championship_hypothesis_tested:false,rank_inversion_claim_authorized:false,lt_r7_authorized:false}};
await fs.writeFile(path.join(dirs.receipts,'LT-R6X-R3A-RECEIPT.json'),JSON.stringify(receipt,null,2)+'\n');
const summary=[`=== ${VERSION} ===`,'OUTCOME=PASS',`PARENT_PROTOCOL_LOCK_SHA256=${PARENT_PROTOCOL}`,`IMPLEMENTATION_ANNEX_LOCK_SHA256=${ANNEX_LOCK}`,`COHORT_LOCK_SHA256=${cohortLock}`,`PRIMARY_DATES_UTC=${PRIMARY_DATES.join(',')}`,`BACKUP_ACTIVATED=${backupResult?'YES':'NO'}`,...perDate.map(x=>`DATE_${x.date}_EXACT=${x.exact_date_pool_count}_WSOL=${x.wsol_candidate_count}_CONSIDERED=${x.considered_count}_SELECTED=${x.static_selected_count}`),`STATIC_SELECTED_TOTAL=${total}`,`MAX_SINGLE_DATE_SHARE=${maxShare}`,`COINGECKO_REQUESTS=${cgRequests}`,`RPC_CALLS=${rpcCalls}`,'COINGECKO_EFFECT_FIELDS_PERSISTED=NO','TRADES_FETCHED=NO','HISTORICAL_TRANSACTIONS_FETCHED=NO','CHAMPIONSHIP_EFFECT_COMPUTED=NO','HOLDOUT_EFFECT_DATA_SEEN=NO','RANK_INVERSION_CLAIM_AUTHORIZED=NO','LT_R7_AUTHORIZED=NO',`OUTPUT_DIR=${OUT}`].join('\n')+'\n';
await fs.writeFile(path.join(dirs.receipts,'LT-R6X-R3A-SUMMARY.txt'),summary);
const hashFiles=['data/discovery_identity_inventory.csv','data/wsol_hash_order.csv','data/static_classification.csv','data/SEALED-HOLDOUT-COHORT.csv','data/SEALED-HOLDOUT-COHORT.json','data/LT-R6X-HOLDOUT-COHORT-LOCK.json','receipts/LT-R6X-R3A-RECEIPT.json','receipts/LT-R6X-R3A-SUMMARY.txt'];const sums=[];for(const rel of hashFiles)sums.push(`${sha(await fs.readFile(path.join(OUT,...rel.split('/'))))}  ${rel}`);await fs.writeFile(path.join(dirs.receipts,'SHA256SUMS.txt'),sums.join('\n')+'\n');
console.log(summary.trim());
