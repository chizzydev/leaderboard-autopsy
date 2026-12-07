import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildPumpControlCard } from './ui-model.mjs';

const root=resolve(import.meta.dirname,'..');
const read=(p)=>readFile(resolve(root,p),'utf8');

const [html,app,css,sourceModel,browserModel,pkgText]=await Promise.all([
  read('public/index.html'),
  read('public/assets/app.js'),
  read('public/assets/app.css'),
  read('src/ui-model.mjs'),
  read('public/assets/ui-model.js'),
  read('package.json'),
]);
const pkg=JSON.parse(pkgText);
const card=buildPumpControlCard();

assert.equal(pkg.version,'1.2.6');
assert.equal(pkg.scripts['verify:e105e'],'node src/verify-e105e.mjs');
assert.match(pkg.scripts.ci,/npm run verify:e105c[\s\S]*npm run verify:e105e/);

assert.equal((html.match(/class="view-tab/g)||[]).length,4,'Four-stage flow must remain four stages');
assert.doesNotMatch(html,/data-stage="pump"/);
assert.match(html,/id="pump-control-card"/);
assert.match(html,/id="robustness-lab"[\s\S]*id="pump-control-card"[\s\S]*id="mechanism-grid"/);

assert.match(app,/buildPumpControlCard/);
assert.match(app,/function renderPumpControl\(\)/);
assert.match(app,/renderRobustness\(\);[\s\S]*renderPumpControl\(\);/);
assert.doesNotMatch(app,/pro-api\.coingecko|api\.coingecko|helius|solana.*rpc/i);

assert.match(css,/E10\.5-E — Pump external control/);
assert.match(css,/\.pump-control-card/);
assert.match(css,/\.pump-control-metrics/);

assert.equal(sourceModel,browserModel,'Browser model must be byte-identical to source model');
assert.match(sourceModel,/export function buildPumpControlCard/);
assert.doesNotMatch(sourceModel,/\bfetch\s*\(/);

assert.equal(card.eyebrow,'INDEPENDENT CONTROL · PUMP');
assert.equal(card.title,'Same setup. No native ranking split at 30 seconds.');
assert.equal(card.scope,'Locked 30-second control · 140 Pump launches · one identical launch setup');
assert.doesNotMatch(sourceModel,/Dec 2, 2026|2026-12-02/);
assert.equal(card.native.headline,'0 of 9,645');
assert.equal(card.native.label,'ranking comparisons flipped');
assert.equal(card.market.headline,'20 / 20');
assert.match(card.market.detail,/CoinGecko saw 138 launches by 30 seconds/);
assert.match(card.market.detail,/matched all 20 native leaders/);
assert.match(card.market.detail,/0\.850/);
assert.match(card.later,/0\.796 at 60s/);
assert.match(card.later,/0\.729 at 120s/);
assert.match(card.why,/This supports the setup explanation/);
assert.match(card.why,/30-second native ranking split disappeared/);
assert.match(card.boundary,/does not prove setup was the only cause/i);
assert.match(card.boundary,/every Pump launch/i);
assert.match(card.boundary,/every launchpad/i);

assert.equal(card.proof.d2aEvidence,'DB05570FB1C582C763BEE20A33C46D9A88C01761BDE545FFCBC6364668E19177');
assert.equal(card.proof.d2bMetrics,'B301ADCEC3B55A6DF3BE5DA24B462011AFA222DEA2F8F6E0E0F05C14031570B6');
assert.equal(card.proof.d2cAEvidence,'1163B65E3266F3F7B7D1264A86FD038A06D647B7AD19C5627566B80FC176B61B');
assert.equal(card.proof.d2cBMetrics,'2255C0A7EC60E9667B8A1FFE1CCE1C568CA8DC650E8EA12B4CB915BCCE5645F0');

console.log('E10_5_E_VERIFY=PASS');
console.log('FOUR_STAGE_FLOW_PRESERVED=PASS');
console.log('PUMP_CONTROL_STATIC_EVIDENCE=PASS');
console.log('PUMP_NATIVE_30S_LOCKED_RESULT=PASS');
console.log('PUMP_COINGECKO_GATE_LOCKED_RESULT=PASS');
console.log('LATER_HORIZON_TRANSPARENCY=PASS');
console.log('CLAIM_GUARD=PASS');
console.log('NO_NEW_BROWSER_API=PASS');
console.log('SOURCE_BROWSER_MODEL_IDENTITY=PASS');
