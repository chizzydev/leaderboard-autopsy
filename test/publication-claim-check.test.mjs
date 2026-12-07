import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildClaimCheck,buildWinnerAudit,winnerAuditSvg,proofUrl} from '../src/ui-model.mjs';

const read=p=>JSON.parse(fs.readFileSync(new URL('../public/'+p,import.meta.url)));
const index=read('audits/index.json');
for(const entry of index.audits){
  const a=read(entry.audit_url.slice(2)),c=read(entry.catalog_url.slice(2));
  test(`${entry.date_label}: every selectable price winner transports its own measurements and proof`,()=>{
    for(const pool of a.leaderboards.market_top20){
      const check=buildClaimCheck(a,c,pool),row=a.rows.find(r=>r.pool_address===pool);
      assert.equal(check.launch.marketRank,row.market_rank);
      assert.equal(check.launch.chainRank,row.chain_rank);
      assert.equal(check.launch.capitalRank,row.capital_rank);
      assert.equal(check.candidates.length,20);
      assert.match(check.sentence,new RegExp(`#${row.market_rank} by CoinGecko price change`));
      assert.match(check.sentence,new RegExp(`#${row.capital_rank} by SOL left`));
      const url=new URL(check.proofUrl,'https://local.invalid');
      assert.equal(url.searchParams.get('audit'),a.audit_id);
      assert.equal(url.searchParams.get('pool'),pool);
      assert.ok(check.launch.supportedClaim.includes(pool));
      const transportedProof = check.launch.supportedClaim.match(/Verify this launch: (https:\/\/\S+)\. Evidence:/)?.[1];
      const transportedUrl = new URL(transportedProof);
      assert.equal(transportedUrl.searchParams.get('audit'), a.audit_id);
      assert.equal(transportedUrl.searchParams.get('pool'), pool);
      assert.ok(check.launch.supportedClaim.includes(`all ${check.population.active} ungraduated`));
      assert.equal(check.launch.supportedClaim.includes('observation flag:'),Boolean(row.observation_divergent));
      const card=buildWinnerAudit(a,c,pool,entry),svg=winnerAuditSvg(card);
      assert.equal(svg.includes('Observation flagged.'),Boolean(row.observation_divergent));
      assert.equal(card.boundary.includes('Observation flagged;'),Boolean(row.observation_divergent));
      assert.equal(check.reserveOverlap, a.leaderboards.market_top20.filter(p=>a.leaderboards.capital_top20.includes(p)).length);
      assert.equal(check.priceOverlap, a.leaderboards.market_top20.filter(p=>a.leaderboards.chain_top20.includes(p)).length);
    }
    assert.throws(()=>buildClaimCheck(a,c,'missing-pool'),/requires a price Top 20/);
    const withoutHeroes=structuredClone(a);withoutHeroes.hero_cases={demotion:null,promotion:null};
    assert.equal(buildClaimCheck(withoutHeroes,c).launch.poolAddress,a.leaderboards.market_top20[0]);
  });
}
test('Dec 6 membership split is distinct from individual native ranks and escaped SVG links',()=>{
  const a=read('audits/audit-2026-12-06.json'),c=read('catalog/token-metadata-2026-12-06.json');
  const check=buildClaimCheck(a,c);
  assert.deepEqual([check.changed,check.reserveOverlap,check.priceOverlap],[20,0,17]);
  assert.deepEqual([check.launch.marketRank,check.launch.chainRank,check.launch.capitalRank],[13,19,99]);
  const card=buildWinnerAudit(a,c,check.launch.poolAddress);
  const svg=winnerAuditSvg({...card,symbol:'A<&" token',name:'<script>alert(1)</script>'});
  assert.ok(svg.includes('A&lt;&amp;&quot; token'));
  assert.ok(!svg.includes('<script>'));
  assert.ok(svg.includes('audit=latest-audit-2026-12-06&amp;pool='+card.poolAddress));
  assert.match(svg,/120 market-observable/);assert.match(svg,/126 ungraduated/);
  assert.match(svg,/20\/20 price winners leave the reserve Top 20/);
  assert.match(svg,/17\/20 stay in the native price Top 20/);
  assert.equal(proofUrl(a), './proof.html?audit=latest-audit-2026-12-06');
});
