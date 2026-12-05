#!/usr/bin/env node
import fs from 'node:fs/promises';
import fss from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const VERSION='LeaderboardAutopsy-E6B-Fresh-Analysis-v1.0.0';
const PROTOCOL='5BAAEA5DF1FD562369F0CE284DD6109A64B0030CFAB96478F91ED0D5D6263CE7';
const ANNEX='D298B2992FDE905E86D0F51582A8742AFE87B016DD4633C6C245B53062F66D3C';

const IMPL='BC0FD8E44E4D32D4168F6A1704B8925E1265E681CD3F1250BF6EF8D064774C04';
const HORIZONS=[30,60,120];
const TOP_N=20;

function arg(name,fallback=null){const i=process.argv.indexOf(name);return i>=0&&i+1<process.argv.length?process.argv[i+1]:fallback;}
const COHORT=arg('--cohort-lock','');
const EVIDENCE=arg('--evidence-lock','');
const EXPECTED_POOLS=Number(arg('--expected-pools','140'));
if(!/^[A-Fa-f0-9]{64}$/.test(COHORT)||!/^[A-Fa-f0-9]{64}$/.test(EVIDENCE)){console.error('FATAL: --cohort-lock and --evidence-lock are required');process.exit(2);}
if(!Number.isInteger(EXPECTED_POOLS)||EXPECTED_POOLS<20)throw new Error('--expected-pools must be an integer >=20');
const R3B=path.resolve(arg('--r3b-run',''));
const OUT=path.resolve(arg('--out',path.join(process.cwd(),`LT-R6X-R3C-${Date.now()}`)));
if(!R3B||R3B===path.resolve('')){console.error('FATAL: --r3b-run is required');process.exit(2);}

const dirs={data:path.join(OUT,'data'),receipts:path.join(OUT,'receipts'),logs:path.join(OUT,'logs')};
for(const d of Object.values(dirs))await fs.mkdir(d,{recursive:true});
const logPath=path.join(dirs.logs,'run.log');
async function log(s){const line=`[${new Date().toISOString()}] ${s}`;console.log(line);await fs.appendFile(logPath,line+'\n');}
function sha(v){const b=Buffer.isBuffer(v)?v:Buffer.from(v);return crypto.createHash('sha256').update(b).digest('hex').toUpperCase();}
function stableObj(v){if(Array.isArray(v))return v.map(stableObj);if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v).sort())o[k]=stableObj(v[k]);return o;}return v;}
function stableString(v){return JSON.stringify(stableObj(v));}
async function shaFile(p){return await new Promise((resolve,reject)=>{const h=crypto.createHash('sha256');const s=fss.createReadStream(p);s.on('data',x=>h.update(x));s.on('error',reject);s.on('end',()=>resolve(h.digest('hex').toUpperCase()));});}
function csvEscape(v){if(v===null||v===undefined)return'';const s=String(v);return /[",\r\n]/.test(s)?`"${s.replaceAll('"','""')}"`:s;}
async function writeCsv(p,rows){if(!rows.length){await fs.writeFile(p,'');return;}const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))];const out=[keys.join(',')];for(const r of rows)out.push(keys.map(k=>csvEscape(r[k])).join(','));await fs.writeFile(p,out.join('\n')+'\n');}

function parseCsv(text){
  const rows=[];let row=[],field='',q=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else q=false;}else field+=c;}
    else{if(c==='"')q=true;else if(c===','){row.push(field);field='';}else if(c==='\n'){row.push(field);rows.push(row);row=[];field='';}else if(c==='\r'){}else field+=c;}
  }
  if(field.length||row.length){row.push(field);rows.push(row);}
  if(!rows.length)return[];const head=rows[0];return rows.slice(1).filter(r=>r.length>1||r[0]!=='').map(r=>Object.fromEntries(head.map((k,i)=>[k,r[i]??''])));
}
async function readCsv(rel){return parseCsv(await fs.readFile(path.join(R3B,...rel.split('/')),'utf8'));}

function absBig(x){return x<0n?-x:x;}
function gcd(a,b){a=absBig(a);b=absBig(b);while(b){const t=a%b;a=b;b=t;}return a||1n;}
function rat(n,d=1n){if(d===0n)throw new Error('zero denominator');if(d<0n){n=-n;d=-d;}const g=gcd(n,d);return{n:n/g,d:d/g};}
function subRat(a,b){return rat(a.n*b.d-b.n*a.d,a.d*b.d);}
function divRat(a,b){return rat(a.n*b.d,a.d*b.n);}
function cmpRat(a,b){const x=a.n*b.d,y=b.n*a.d;return x<y?-1:x>y?1:0;}
function ratFromInt(x){return rat(BigInt(x),1n);}
function ratToNumber(a){return Number(a.n)/Number(a.d);}
function ratToDecimal(a,digits=12){let n=a.n,d=a.d;const neg=n<0n;if(neg)n=-n;const whole=n/d;let rem=n%d;if(digits<=0)return`${neg?'-':''}${whole}`;let frac='';for(let i=0;i<digits;i++){rem*=10n;frac+=(rem/d).toString();rem%=d;}frac=frac.replace(/0+$/,'');return`${neg?'-':''}${whole}${frac?'.'+frac:''}`;}
function decimalToRaw(s,decimals){s=String(s).trim();if(!/^[+-]?(?:\d+)(?:\.\d+)?$/.test(s))throw new Error(`bad decimal ${s}`);let neg=false;if(s[0]==='-'){neg=true;s=s.slice(1);}else if(s[0]==='+')s=s.slice(1);let[a,b='']=s.split('.');if(b.length>decimals){const extra=b.slice(decimals);if(!/^0*$/.test(extra))throw new Error(`decimal exceeds scale ${s} dec=${decimals}`);b=b.slice(0,decimals);}b=b.padEnd(decimals,'0');const x=BigInt(a||'0')*(10n**BigInt(decimals))+BigInt(b||'0');return neg?-x:x;}

function key2(a,b){return `${a}\u0000${b}`;}
function comparePoolAddress(a,b){return String(a).localeCompare(String(b));}
function valueSort(records,field){return [...records].sort((a,b)=>{const c=cmpRat(b[field],a[field]);return c||comparePoolAddress(a.pool_address,b.pool_address);});}
function avgRanks(records,field){const s=valueSort(records,field);const m=new Map();let i=0;while(i<s.length){let j=i+1;while(j<s.length&&cmpRat(s[i][field],s[j][field])===0)j++;const rank=((i+1)+j)/2;for(let k=i;k<j;k++)m.set(s[k].pool_address,rank);i=j;}return m;}
function pearson(xs,ys){const n=xs.length;if(n<2)return null;const mx=xs.reduce((a,b)=>a+b,0)/n,my=ys.reduce((a,b)=>a+b,0)/n;let num=0,dx=0,dy=0;for(let i=0;i<n;i++){const a=xs[i]-mx,b=ys[i]-my;num+=a*b;dx+=a*a;dy+=b*b;}return dx>0&&dy>0?num/Math.sqrt(dx*dy):null;}
function pairStats(records,xfield,yfield,clusterField=null){let c=0,d=0,tx=0,ty=0,tboth=0;for(let i=0;i<records.length;i++)for(let j=i+1;j<records.length;j++){
  if(clusterField&&records[i][clusterField]!==records[j][clusterField])continue;
  const sx=cmpRat(records[i][xfield],records[j][xfield]),sy=cmpRat(records[i][yfield],records[j][yfield]);
  if(sx===0&&sy===0){tboth++;continue;}if(sx===0){tx++;continue;}if(sy===0){ty++;continue;}if(sx===sy)c++;else d++;
}
  const denom=c+d;return{concordant:c,discordant:d,tie_x_only:tx,tie_y_only:ty,tied_both:tboth,inversion_denominator:denom,inversion_rate:denom?d/denom:null};
}
function metricStats(records,xfield,yfield){
  const n=records.length;const rx=avgRanks(records,xfield),ry=avgRanks(records,yfield);const xs=records.map(r=>rx.get(r.pool_address)),ys=records.map(r=>ry.get(r.pool_address));const rho=pearson(xs,ys);
  let c=0,d=0,tx=0,ty=0,tb=0;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const sx=cmpRat(records[i][xfield],records[j][xfield]),sy=cmpRat(records[i][yfield],records[j][yfield]);if(sx===0&&sy===0){tb++;continue;}if(sx===0){tx++;continue;}if(sy===0){ty++;continue;}if(sx===sy)c++;else d++;}
  const n0=n*(n-1)/2;const n1=tx+tb,n2=ty+tb;const kd=Math.sqrt((n0-n1)*(n0-n2));const tau=kd>0?(c-d)/kd:null;const invDen=c+d;
  let topX=[],topY=[],overlap=null,jaccard=null,tieX=false,tieY=false;if(n>=TOP_N){const sx=valueSort(records,xfield),sy=valueSort(records,yfield);topX=sx.slice(0,TOP_N).map(r=>r.pool_address);topY=sy.slice(0,TOP_N).map(r=>r.pool_address);const setX=new Set(topX),setY=new Set(topY);const inter=[...setX].filter(x=>setY.has(x)).length;overlap=inter/TOP_N;jaccard=inter/(setX.size+setY.size-inter);if(n>TOP_N){tieX=cmpRat(sx[TOP_N-1][xfield],sx[TOP_N][xfield])===0;tieY=cmpRat(sy[TOP_N-1][yfield],sy[TOP_N][yfield])===0;}}
  return{n,top20_overlap:overlap,top20_jaccard:jaccard,spearman_rho:rho,kendall_tau_b:tau,pairwise_inversion_rate:invDen?d/invDen:null,pairwise_inversion_denominator:invDen,discordant_pairs:d,concordant_pairs:c,tie_x_only_pairs:tx,tie_y_only_pairs:ty,tied_both_pairs:tb,top20_boundary_tie_x:tieX,top20_boundary_tie_y:tieY,top20_x:topX,top20_y:topY};
}
function cleanMetric(m){const o={...m};for(const k of Object.keys(o))if(typeof o[k]==='number'&&!Number.isInteger(o[k]))o[k]=Number(o[k].toFixed(12));return o;}
function selectionHash(type,h,comp,cluster,pool){return sha(`${ANNEX}|${type}|${h}|${comp}|${cluster}|${pool}`);}
function balanced(records,field,type,h,comp){const groups=new Map();for(const r of records){const k=r[field];if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}const out=[];for(const[k,g]of groups){g.sort((a,b)=>selectionHash(type,h,comp,k,a.pool_address).localeCompare(selectionHash(type,h,comp,k,b.pool_address)));out.push(g[0]);}return out;}

await log(`${VERSION} START r3b=${R3B} out=${OUT}`);

// ----- Verify sealed evidence before analysis -----
const lockPath=path.join(R3B,'data','LT-R6X-EVIDENCE-LOCK.json');
const evidenceLock=JSON.parse(await fs.readFile(lockPath,'utf8'));
const evidenceAnnex=evidenceLock.analysis_semantics_parent_annex_lock_sha256??evidenceLock.implementation_annex_lock_sha256;
if(evidenceLock.parent_protocol_lock_sha256!==PROTOCOL||evidenceAnnex!==ANNEX||evidenceLock.parent_cohort_lock_sha256!==COHORT||evidenceLock.evidence_lock_sha256!==EVIDENCE)throw new Error('Parent lock mismatch');
const core=evidenceLock.analysis_semantics_parent_annex_lock_sha256?{version:evidenceLock.version,parent_protocol_lock_sha256:evidenceLock.parent_protocol_lock_sha256,analysis_semantics_parent_annex_lock_sha256:evidenceAnnex,parent_cohort_lock_sha256:evidenceLock.parent_cohort_lock_sha256,sealed_pool_count:evidenceLock.sealed_pool_count,acquisition_rules:evidenceLock.acquisition_rules,file_sha256:evidenceLock.file_sha256}:{version:evidenceLock.version,parent_protocol_lock_sha256:evidenceLock.parent_protocol_lock_sha256,implementation_annex_lock_sha256:evidenceAnnex,parent_cohort_lock_sha256:evidenceLock.parent_cohort_lock_sha256,sealed_pool_count:evidenceLock.sealed_pool_count,acquisition_rules:evidenceLock.acquisition_rules,file_sha256:evidenceLock.file_sha256};
if(sha(stableString(core))!==EVIDENCE)throw new Error('Evidence lock canonical recomputation failed');
for(const[rel,expected]of Object.entries(evidenceLock.file_sha256)){const actual=await shaFile(path.join(R3B,...rel.split('/')));if(actual!==expected)throw new Error(`Evidence file hash mismatch ${rel}`);}
if(evidenceLock.inference_lock?.championship_effect_computed!==false||evidenceLock.inference_lock?.rank_inversion_computed!==false)throw new Error('R3B inference lock not clean');
await log(`EVIDENCE_VERIFIED lock=${EVIDENCE} files=${Object.keys(evidenceLock.file_sha256).length}`);

const impl=JSON.parse(await fs.readFile(path.join(path.dirname(fileURLToPath(import.meta.url)),'..','LT-R6X-R3C-ANALYSIS-IMPLEMENTATION-LOCK.json'),'utf8'));
const implCore={...impl};delete implCore.analysis_implementation_lock_sha256;delete implCore.frozen_at;
if(sha(stableString(implCore))!==IMPL||impl.analysis_implementation_lock_sha256!==IMPL)throw new Error('R3C implementation lock recomputation failed');

// ----- Load only sealed normalized data -----
const [cohort,configs,pools,swaps,curves,cg,mapping]=await Promise.all([
  readCsv('data/verified_sealed_cohort.csv'),readCsv('data/config_static_evidence.csv'),readCsv('data/pool_native_acquisition.csv'),readCsv('data/native_swap_events.csv'),readCsv('data/curve_complete_events.csv'),readCsv('data/coingecko_market_trades.csv'),readCsv('data/observation_signature_mapping.csv')
]);
if(cohort.length!==EXPECTED_POOLS||pools.length!==EXPECTED_POOLS)throw new Error(`Expected ${EXPECTED_POOLS} cohort/pool rows, got ${cohort.length}/${pools.length}`);
if(pools.some(x=>x.status!=='ACQUIRED'||String(x.native_chain_complete_zero_start).toLowerCase()!=='true'||Number(x.native_chain_unconsumed_count_120)!==0))throw new Error('R3B contains non-acquired or incomplete chain');

const cBy=new Map(cohort.map(x=>[x.pool_address,x]));const cfgBy=new Map(configs.map(x=>[x.config_address,x]));const pBy=new Map(pools.map(x=>[x.pool_address,x]));
const swapByPool=new Map();const swapBySig=new Map();for(const e of swaps){if(!swapByPool.has(e.pool_address))swapByPool.set(e.pool_address,[]);swapByPool.get(e.pool_address).push(e);const k=key2(e.pool_address,e.signature);if(!swapBySig.has(k))swapBySig.set(k,[]);swapBySig.get(k).push(e);}for(const g of swapByPool.values())g.sort((a,b)=>Number(a.chain_ordinal)-Number(b.chain_ordinal));
const cgByPool=new Map();const cgBySig=new Map();for(let i=0;i<cg.length;i++){const x=cg[i];x.__idx=i;if(!cgByPool.has(x.pool_address))cgByPool.set(x.pool_address,[]);cgByPool.get(x.pool_address).push(x);const k=key2(x.pool_address,x.tx_hash);if(!cgBySig.has(k))cgBySig.set(k,[]);cgBySig.get(k).push(x);}
const gradByPool=new Map();for(const e of curves){const t=Number(e.elapsed_seconds);const old=gradByPool.get(e.pool_address);if(old==null||t<old)gradByPool.set(e.pool_address,t);}

// ----- Deterministic observation reconciliation -----
const reconciledByPool=new Map();const reconciledCgIdx=new Set();const unresolvedSigs=[];let maxBaseDiff=0n;
const allSigKeys=new Set([...swapBySig.keys(),...cgBySig.keys()]);
for(const k of allSigKeys){const ng=swapBySig.get(k)||[],cgG=cgBySig.get(k)||[];if(!ng.length||!cgG.length||ng.length!==cgG.length){if(ng.length||cgG.length)unresolvedSigs.push({key:k,native_count:ng.length,cg_count:cgG.length,reason:'COUNT_OR_SIDE_MISMATCH'});continue;}
  const pool=ng[0].pool_address;const member=cBy.get(pool);const cfg=cfgBy.get(member.native_config);const baseDec=Number(cfg.token_decimal);const used=new Set(),local=[];let fail=null;
  const ns=[...ng].sort((a,b)=>Number(a.chain_ordinal)-Number(b.chain_ordinal));
  for(const e of ns){const edir=e.event_direction;const nq=edir==='buy'?BigInt(e.event_included_fee_input_raw):BigInt(e.event_output_raw);const nb=edir==='buy'?BigInt(e.event_output_raw):BigInt(e.event_included_fee_input_raw);const candidates=[];
    for(const x of cgG){if(used.has(x.__idx)||x.direction!==edir)continue;const cq=edir==='buy'?decimalToRaw(x.from_token_amount,9):decimalToRaw(x.to_token_amount,9);if(cq!==nq)continue;const cb=edir==='buy'?decimalToRaw(x.to_token_amount,baseDec):decimalToRaw(x.from_token_amount,baseDec);candidates.push({x,cb,diff:absBig(cb-nb)});}
    if(!candidates.length){fail='NO_QUOTE_SIDE_MATCH';break;}candidates.sort((a,b)=>a.diff<b.diff?-1:a.diff>b.diff?1:String(a.x.cg_item_id).localeCompare(String(b.x.cg_item_id)));if(candidates.length>1&&candidates[0].diff===candidates[1].diff){fail='AMBIGUOUS_BASE_DIFF';break;}const best=candidates[0];used.add(best.x.__idx);if(best.diff>maxBaseDiff)maxBaseDiff=best.diff;
    const quoteRaw=edir==='buy'?decimalToRaw(best.x.from_token_amount,9):decimalToRaw(best.x.to_token_amount,9);const baseRaw=edir==='buy'?decimalToRaw(best.x.to_token_amount,baseDec):decimalToRaw(best.x.from_token_amount,baseDec);
    local.push({pool_address:pool,signature:e.signature,chain_ordinal:Number(e.chain_ordinal),elapsed_seconds:Number(e.elapsed_seconds),trader:best.x.trader,direction:edir,cg_item_id:best.x.cg_item_id,cg_index:best.x.__idx,cg_block_sec:Math.floor(Date.parse(best.x.block_timestamp)/1000),quote_raw:quoteRaw,base_raw:baseRaw});}
  if(fail||used.size!==cgG.length){unresolvedSigs.push({key:k,native_count:ng.length,cg_count:cgG.length,reason:fail||'UNUSED_CG_ITEM'});continue;}
  for(const r of local){if(!reconciledByPool.has(r.pool_address))reconciledByPool.set(r.pool_address,[]);reconciledByPool.get(r.pool_address).push(r);reconciledCgIdx.add(r.cg_index);}
}
for(const g of reconciledByPool.values())g.sort((a,b)=>a.chain_ordinal-b.chain_ordinal);
await log(`OBS_RECON reconciled_events=${[...reconciledByPool.values()].reduce((a,g)=>a+g.length,0)} unresolved_signatures=${unresolvedSigs.length} max_base_raw_diff=${maxBaseDiff}`);

function priceReturnFromVisible(g){const first=g[0],last=g[g.length-1];const p0=rat(first.quote_raw,first.base_raw),p1=rat(last.quote_raw,last.base_raw);return subRat(divRat(p1,p0),rat(1n));}
function nativeB(e,start){return rat(BigInt(e.event_next_sqrt_price_raw)**2n-BigInt(start)**2n,BigInt(start)**2n);}
function activeAt(pool,h){const g=gradByPool.get(pool);return g==null||g>h;}
function cgUnresolvedWithin(pool,t0,h){for(const x of cgByPool.get(pool)||[]){const sec=Math.floor(Date.parse(x.block_timestamp)/1000);if(sec<t0||sec>t0+h)continue;if(!reconciledCgIdx.has(x.__idx))return true;}return false;}

const stateRows=[];const stateByH=new Map();
for(const h of HORIZONS){const arr=[];for(const m of cohort){const pool=m.pool_address;const native=(swapByPool.get(pool)||[]).filter(e=>Number(e.elapsed_seconds)<=h);if(!native.length)throw new Error(`No native state pool=${pool} h=${h}`);const last=native[native.length-1];const active=activeAt(pool,h);const vis=(reconciledByPool.get(pool)||[]).filter(x=>x.elapsed_seconds<=h);const distinctSigs=new Set(vis.map(x=>x.signature));const uniqueTraders=new Set(vis.map(x=>x.trader).filter(Boolean));const aObs=active&&distinctSigs.size>=2;const cfg=cfgBy.get(m.native_config);const A=aObs?priceReturnFromVisible(vis):null;const B=active?nativeB(last,cfg.sqrt_start_price_raw):null;const C=active?ratFromInt(last.event_quote_reserve_raw):null;const nativeUnreconciled=native.some(e=>!vis.some(v=>v.chain_ordinal===Number(e.chain_ordinal)));const t0=Number(pBy.get(pool).native_t0_block_time);const obsDiv=nativeUnreconciled||cgUnresolvedWithin(pool,t0,h);
    const r={pool_address:pool,date_utc:m.date_utc,token_type:m.token_type,economic_config_signature:m.economic_config_signature,native_creator:m.native_creator,horizon_seconds:h,active_through_horizon:active,graduated_at_or_before_horizon:!active,native_swaps:native.length,mapped_visible_trades:vis.length,mapped_visible_signatures:distinctSigs.size,unique_visible_traders:uniqueTraders.size,board_a_observable:aObs,observation_divergent:obsDiv,A:A,B:B,C:C};arr.push(r);stateRows.push({...r,A_return:A?ratToDecimal(A,18):'',B_return:B?ratToDecimal(B,18):'',C_sol:C?ratToDecimal(rat(C.n,1000000000n),9):'',A:null,B:null,C:null});}stateByH.set(h,arr);}
await writeCsv(path.join(dirs.data,'pool_horizon_states.csv'),stateRows.map(({A,B,C,...x})=>x));

function compRecords(h,comp,filter=null){const arr=stateByH.get(h);let rows;if(comp==='A_vs_C')rows=arr.filter(r=>r.active_through_horizon&&r.board_a_observable).map(r=>({...r,x:r.A,y:r.C}));else if(comp==='B_vs_C')rows=arr.filter(r=>r.active_through_horizon).map(r=>({...r,x:r.B,y:r.C}));else if(comp==='A_vs_B')rows=arr.filter(r=>r.active_through_horizon&&r.board_a_observable).map(r=>({...r,x:r.A,y:r.B}));else throw new Error(`bad comparison ${comp}`);return filter?rows.filter(filter):rows;}
function runMetric(h,comp,filter=null){return cleanMetric(metricStats(compRecords(h,comp,filter),'x','y'));}

const overall={};for(const h of HORIZONS){overall[h]={};for(const c of ['A_vs_C','B_vs_C','A_vs_B'])overall[h][c]=runMetric(h,c);}

// mechanism B-vs-C within/cross config
const mechanism={};for(const h of HORIZONS){const rows=compRecords(h,'B_vs_C');let wc=0,wd=0,cc=0,cd=0,wden=0,cden=0;for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){const sx=cmpRat(rows[i].x,rows[j].x),sy=cmpRat(rows[i].y,rows[j].y);if(sx===0||sy===0)continue;const same=rows[i].economic_config_signature===rows[j].economic_config_signature;const disc=sx!==sy;if(same){wden++;if(disc)wd++;else wc++;}else{cden++;if(disc)cd++;else cc++;}}
  const wr=wden?wd/wden:null,cr=cden?cd/cden:null;mechanism[h]={within_config_pairs:wden,within_config_inversion_rate:wr==null?null:Number(wr.toFixed(12)),cross_config_pairs:cden,cross_config_inversion_rate:cr==null?null:Number(cr.toFixed(12)),cross_minus_within:wr==null||cr==null?null:Number((cr-wr).toFixed(12))};}

const dateStrata={},tokenSplit={},participant={},observation={},balancedSens={};
for(const h of HORIZONS){dateStrata[h]={};for(const d of [...new Set(cohort.map(x=>x.date_utc))].sort()){dateStrata[h][d]={};for(const c of ['A_vs_C','B_vs_C','A_vs_B'])dateStrata[h][d][c]=cleanMetric(metricStats(compRecords(h,c,r=>r.date_utc===d),'x','y'));}
  tokenSplit[h]={};for(const tt of ['0','1']){tokenSplit[h][tt]={};for(const c of ['A_vs_C','B_vs_C','A_vs_B'])tokenSplit[h][tt][c]=cleanMetric(metricStats(compRecords(h,c,r=>r.token_type===tt),'x','y'));}
  participant[h]={visible_traders_ge2:{},native_swaps_ge3:{}};for(const c of ['A_vs_C','B_vs_C','A_vs_B']){participant[h].visible_traders_ge2[c]=cleanMetric(metricStats(compRecords(h,c,r=>r.unique_visible_traders>=2),'x','y'));participant[h].native_swaps_ge3[c]=cleanMetric(metricStats(compRecords(h,c,r=>r.native_swaps>=3),'x','y'));}
  observation[h]={without_divergent:{},with_all:{}};for(const c of ['A_vs_C','B_vs_C','A_vs_B']){observation[h].with_all[c]=overall[h][c];observation[h].without_divergent[c]=cleanMetric(metricStats(compRecords(h,c,r=>!r.observation_divergent),'x','y'));}
  balancedSens[h]={config_balanced:{},creator_balanced:{}};for(const c of ['A_vs_C','B_vs_C','A_vs_B']){const rows=compRecords(h,c);const cb=balanced(rows,'economic_config_signature','config_balance',h,c),ub=balanced(rows,'native_creator','creator_balance',h,c);balancedSens[h].config_balanced[c]=cleanMetric(metricStats(cb,'x','y'));balancedSens[h].creator_balanced[c]=cleanMetric(metricStats(ub,'x','y'));}
}

const lifecycle={};for(const h of HORIZONS){const arr=stateByH.get(h);const active=arr.filter(r=>r.active_through_horizon),aobs=arr.filter(r=>r.board_a_observable);const byDate={};for(const d of [...new Set(cohort.map(x=>x.date_utc))].sort()){const x=arr.filter(r=>r.date_utc===d);byDate[d]={total:x.length,active:x.filter(r=>r.active_through_horizon).length,board_a_observable:x.filter(r=>r.board_a_observable).length,graduated_at_or_before:x.filter(r=>!r.active_through_horizon).length};}lifecycle[h]={total:arr.length,active:active.length,graduated_at_or_before:arr.length-active.length,board_a_observable:aobs.length,board_a_unobservable_among_active:active.length-aobs.length,observation_divergent_active:active.filter(r=>r.observation_divergent).length,by_date:byDate};}

const primary=overall[30].A_vs_C;const killTrigger=(primary.top20_overlap!=null&&primary.top20_overlap>=0.80)||(primary.spearman_rho!=null&&primary.spearman_rho>=0.80);
const result={version:VERSION,analysis_semantics_parent_lock_sha256:IMPL,parent_evidence_lock_sha256:EVIDENCE,lifecycle,overall,mechanism,date_strata:dateStrata,token_type_split:tokenSplit,participant_sensitivity:participant,observation_divergence_sensitivity:observation,balanced_sensitivity:balancedSens,observation_reconciliation:{native_swap_events:swaps.length,coingecko_trade_items:cg.length,reconciled_events:[...reconciledByPool.values()].reduce((a,g)=>a+g.length,0),unresolved_signature_groups:unresolvedSigs.length,max_base_raw_difference:maxBaseDiff.toString()},interpretation:{primary_hero_kill_trigger:killTrigger,kill_rule:'Top-20 overlap >=0.80 OR Spearman rho >=0.80 in primary A-vs-C, absent separately adjudicated stronger predeclared mechanism result',championship_candidate_requires_human_adjudication:true},inference_state:{championship_hypothesis_tested:true,rank_inversion_claim_authorized:false,lt_r7_authorized:false}};
await fs.writeFile(path.join(dirs.data,'LT-R6X-R3C-RESULTS.json'),JSON.stringify(result,null,2)+'\n');
await fs.writeFile(path.join(dirs.data,'primary-30s-metrics.json'),JSON.stringify({lifecycle:lifecycle[30],overall:overall[30],mechanism:mechanism[30],date_strata:dateStrata[30],config_balanced:balancedSens[30].config_balanced,creator_balanced:balancedSens[30].creator_balanced,observation_without_divergent:observation[30].without_divergent},null,2)+'\n');

const lockedOutputs=['data/pool_horizon_states.csv','data/LT-R6X-R3C-RESULTS.json','data/primary-30s-metrics.json'];const outputHashes={};for(const rel of lockedOutputs)outputHashes[rel]=await shaFile(path.join(OUT,...rel.split('/')));
const resultCore={version:VERSION,parent_protocol_lock_sha256:PROTOCOL,analysis_semantics_parent_annex_lock_sha256:ANNEX,parent_cohort_lock_sha256:COHORT,parent_evidence_lock_sha256:EVIDENCE,analysis_semantics_parent_lock_sha256:IMPL,output_sha256:outputHashes};const resultLockSha=sha(stableString(resultCore));const resultLock={...resultCore,result_lock_sha256:resultLockSha,inference_state:result.inference_state,sealed_at:new Date().toISOString()};await fs.writeFile(path.join(dirs.data,'LT-R6X-R3C-RESULT-LOCK.json'),JSON.stringify(resultLock,null,2)+'\n');
const receipt={version:VERSION,outcome:'PASS',parent_evidence_lock_sha256:EVIDENCE,analysis_semantics_parent_lock_sha256:IMPL,result_lock_sha256:resultLockSha,primary_30s_A_vs_C:primary,hero_kill_trigger:killTrigger,inference_state:result.inference_state};await fs.writeFile(path.join(dirs.receipts,'LT-R6X-R3C-RECEIPT.json'),JSON.stringify(receipt,null,2)+'\n');
function f(v){return v==null?'NA':Number(v).toFixed(6);}const summary=[`=== ${VERSION} ===`,'OUTCOME=PASS',`PARENT_EVIDENCE_LOCK_SHA256=${EVIDENCE}`,`ANALYSIS_SEMANTICS_PARENT_LOCK_SHA256=${IMPL}`,`RESULT_LOCK_SHA256=${resultLockSha}`,`PRIMARY_BC_RISK_SET_N=${overall[30].B_vs_C.n}`,`PRIMARY_AC_RISK_SET_N=${primary.n}`,`PRIMARY_A_C_TOP20_OVERLAP=${f(primary.top20_overlap)}`,`PRIMARY_A_C_TOP20_JACCARD=${f(primary.top20_jaccard)}`,`PRIMARY_A_C_SPEARMAN_RHO=${f(primary.spearman_rho)}`,`PRIMARY_A_C_KENDALL_TAU_B=${f(primary.kendall_tau_b)}`,`PRIMARY_A_C_PAIRWISE_INVERSION=${f(primary.pairwise_inversion_rate)}`,`PRIMARY_HERO_KILL_TRIGGER=${killTrigger?'YES':'NO'}`,`B_C_PRIMARY_SPEARMAN_RHO=${f(overall[30].B_vs_C.spearman_rho)}`,`B_C_PRIMARY_PAIRWISE_INVERSION=${f(overall[30].B_vs_C.pairwise_inversion_rate)}`,`A_B_PRIMARY_SPEARMAN_RHO=${f(overall[30].A_vs_B.spearman_rho)}`,`A_B_PRIMARY_PAIRWISE_INVERSION=${f(overall[30].A_vs_B.pairwise_inversion_rate)}`,'CHAMPIONSHIP_HYPOTHESIS_TESTED=YES','RANK_INVERSION_CLAIM_AUTHORIZED=NO','LT_R7_AUTHORIZED=NO'].join('\n')+'\n';await fs.writeFile(path.join(dirs.receipts,'LT-R6X-R3C-SUMMARY.txt'),summary);
const sums=[];for(const rel of [...lockedOutputs,'data/LT-R6X-R3C-RESULT-LOCK.json','receipts/LT-R6X-R3C-RECEIPT.json','receipts/LT-R6X-R3C-SUMMARY.txt'])sums.push(`${await shaFile(path.join(OUT,...rel.split('/')))}  ${rel}`);await fs.writeFile(path.join(dirs.receipts,'SHA256SUMS.txt'),sums.join('\n')+'\n');
await log(`RESULT_LOCK=${resultLockSha} hero_kill=${killTrigger}`);console.log(summary.trim());
