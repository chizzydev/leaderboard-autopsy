import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {sanitizedEnvExample} from '../src/e10/env-example.mjs';
import {populationScope, buildLeaderboard, buildTokenAutopsy, buildWinnerAudit, winnerAuditSvg, evidenceUrl} from '../src/ui-model.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL('../public/'+p,import.meta.url)));
const index=read('audits/index.json');
test('environment example accepts only empty credential slots and disabled scheduling',()=>{
 assert.ok(sanitizedEnvExample('COINGECKO_API_KEY=\nSOLANA_RPC_URL=\nLIVING_AUDIT_ENABLED=false\n'));
 for(const value of ['COINGECKO_API_KEY=short-secret','SOLANA_RPC_URL=https://private.invalid','LIVING_AUDIT_ENABLED=true','UNRECOGNIZED=value'])assert.equal(sanitizedEnvExample(value),false);
});
for(const entry of index.audits){
 const a=read(entry.audit_url.replace('./','')),c=read(entry.catalog_url.replace('./',''));
 test(`${entry.audit_id}: population and transported identity`,()=>{
  const p=populationScope(a);
  assert.equal(p.selected,p.active+p.graduated);assert.equal(p.active,p.observable+p.unavailable);
  assert.equal(p.active,a.cohort.primary_bc_risk_set);assert.equal(p.observable,a.cohort.primary_market_observable);
  for(const horizon of [60,120]){
   const later=populationScope(a,horizon);
   assert.equal(later.active,a.overall[horizon].B_vs_C.n);
   assert.equal(later.observable,a.overall[horizon].A_vs_C.n);
   assert.equal(later.selected,later.active+later.graduated);
  }
  const url=new URL(evidenceUrl(a));assert.deepEqual(read(url.pathname.slice(1)),a);
  const symbols=new Map();for(const t of c.tokens){const group=symbols.get(t.base_token_symbol)||[];group.push(t.pool_address);symbols.set(t.base_token_symbol,group);}
  for(const pools of symbols.values())for(const pool of pools.filter(x=>a.rows.some(r=>r.pool_address===x))){
   const claim=buildTokenAutopsy(a,c,pool).supportedClaim;assert.ok(claim.includes(pool));assert.ok(claim.includes(evidenceUrl(a)));
  }
  const w=buildWinnerAudit(a,c,a.leaderboards.market_top20[0],entry),svg=winnerAuditSvg(w);
  for(const text of [w.poolAddress,evidenceUrl(a),'https://www.coingecko.com/en/api/']){assert.ok(w.shareText.includes(text));assert.ok(svg.includes(text));}
 });
}
test('Dec 3 frozen sample positions remain distinct from native ranks',()=>{
 const a=read('audits/audit-2026-12-03.json'),c=read('catalog/token-metadata-2026-12-03.json');
 assert.deepEqual(Object.fromEntries(Object.entries(populationScope(a)).filter(([k])=>k!=='label')),{selected:140,active:127,observable:122,graduated:13,unavailable:5});
 const board=buildLeaderboard(a,c,'capital');
 const cases=[['8rENXp1FeZfBCFEE1GTxaXeioBpggDeQtiWRo5D3s5Xw',8,9],['6HUrJS1rRqqGu52Cr6wywaapB5XofFhAVY2fUwdhcQzy',10,11],['Cidy2ViP3X5SrchrSBTvcpqTXgun1giCvLdsdthWapv6',20,21]];
 for(const [pool,pos,native] of cases){const r=board.find(x=>x.poolAddress===pool);assert.equal(r.rank,pos);assert.equal(r.nativeRank,native);assert.equal(buildTokenAutopsy(a,c,pool).capitalRank,native);}
 assert.ok(!board.some(x=>x.poolAddress==='HEusSjwVnm23zDHJkHBySJjfVpXkfFLUaxGQwVMvZGwA'));
 assert.equal(a.rows.find(x=>x.pool_address==='HEusSjwVnm23zDHJkHBySJjfVpXkfFLUaxGQwVMvZGwA').capital_rank,8);
});
