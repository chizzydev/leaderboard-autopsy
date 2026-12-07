import {populationScope, buildWinnerAudit, evidenceUrl} from './ui-model.js';
import {RESILIENCE_FILES} from './resilience-data.js';
const $=id=>document.getElementById(id);
let entries=[];
let generation=0;
async function read(url){
 const expected=RESILIENCE_FILES[url];
 if(!expected)throw Error('Unrecognized evidence URL');
 const response=await fetch(url);if(!response.ok)throw Error('Evidence unavailable');
 const bytes=await response.arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
 if(hash!==expected.sha256 || bytes.byteLength!==expected.bytes)throw Error('Evidence integrity mismatch');
 return JSON.parse(new TextDecoder().decode(bytes));
}
async function show(){
 const request=++generation;
 for(const id of ['population','identity','state','claim','result'])$(id).replaceChildren();
 $('json').removeAttribute('href');$('catalog').removeAttribute('href');
 try {
  $('status').textContent='Loading selected audit…';
  const entry=entries.find(e=>e.audit_id===$('audit').value);
  const [a,c]=await Promise.all([read(entry.audit_url),read(entry.catalog_url)]);
  if(request!==generation)return;
  const p=populationScope(a);$('population').textContent=p.label;
  const pool=a.hero_cases?.demotion?.pool_address ?? a.leaderboards.market_top20[0];
  const card=buildWinnerAudit(a,c,pool,entry);
  $('identity').textContent=`${card.symbol} · ${card.name} · ${card.scopeLabel} · Pool: ${pool} · Mint: ${card.baseMint ?? 'See catalog'}`;
  const table=document.createElement('table');
  for(const [label,value] of [['Measurement','30-second result'],['CoinGecko execution return',card.price.metric],['CoinGecko rank',`${card.price.rankLabel} among ${p.observable} market-observable launches`],['Native price return',card.chain.metric],['Native price rank',`${card.chain.rankLabel} among ${p.active} ungraduated launches`],['SOL left in curve',card.capital.metric],['Native reserve rank',`${card.capital.rankLabel} among ${p.active} ungraduated launches`]]){const tr=document.createElement('tr');for(const text of [label,value]){const td=document.createElement('td');td.textContent=text;tr.append(td);}table.append(tr);}
  $('state').replaceChildren(table);$('claim').textContent=card.supportedClaim;
  $('json').href=evidenceUrl(a);$('catalog').href=entry.catalog_url;
  const overlap=(x,y)=>x.filter(p=>new Set(y).has(p)).length;
  $('result').textContent=`${20-overlap(a.leaderboards.market_top20,a.leaderboards.capital_top20)} of 20 price winners change; ${overlap(a.leaderboards.market_top20,a.leaderboards.chain_top20)} of 20 remain on the native price list. Calculated here from the linked artifact, without embedded headline constants.`;
  $('status').textContent='Loaded dated derived research. Original source replay boundary is explained below.';
 }catch(error){if(request!==generation)return;for(const id of ['population','identity','state','claim','result'])$(id).replaceChildren();$('json').removeAttribute('href');$('catalog').removeAttribute('href');$('status').textContent='Evidence could not be loaded or verified. Retry the audit selector or return to the main app; no result is inferred from a failed request.';}
}
try{const index=await read('./audits/index.json');entries=index.audits;for(const e of entries){const o=document.createElement('option');o.value=e.audit_id;o.textContent=e.date_label;$('audit').append(o);}const requested=new URLSearchParams(location.search).get('audit');$('audit').value=entries.some(e=>e.audit_id===requested)?requested:index.default_audit_id;$('audit').addEventListener('change',show);await show();}catch{$('status').textContent='Audit inventory unavailable. Return to the main app to use its verified cache fallback.';}
