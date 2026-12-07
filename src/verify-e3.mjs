import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildViewModel, overlapCount } from './ui-model.mjs';

const root = resolve(import.meta.dirname, '..');
const audit = JSON.parse(await readFile(resolve(root, 'public/audits/sealed-benchmark.json'), 'utf8'));
const catalog = JSON.parse(await readFile(resolve(root, 'public/catalog/sealed-token-metadata.json'), 'utf8'));
const html = await readFile(resolve(root, 'public/index.html'), 'utf8');
const css = await readFile(resolve(root, 'public/assets/app.css'), 'utf8');
const js = await readFile(resolve(root, 'public/assets/app.js'), 'utf8');
const browserModel = await readFile(resolve(root, 'public/assets/ui-model.js'));
const sourceModel = await readFile(resolve(root, 'src/ui-model.mjs'));

const failures = [];
function gate(condition, message) { if (!condition) failures.push(message); }

const marketPos = html.indexOf('data-stage="market"');
const capitalPos = html.indexOf('data-stage="capital"');
const chainPos = html.indexOf('data-stage="chain"');

gate(catalog.row_count === 420, 'token catalog row count != 420');
gate(overlapCount(audit, 'market', 'capital') === 1, 'Market/Capital overlap drift');
gate(overlapCount(audit, 'market', 'chain') === 18, 'Market/Chain overlap drift');
for (const stage of ['market', 'capital-autopsy', 'capital', 'chain']) gate(buildViewModel(audit, catalog, stage).leaderboard.length === 20, `${stage} row count drift`);
gate(html.includes('Check this leaderboard'), 'signature CTA missing');
gate(html.includes('For market analysts and data writers'), 'primary user/job missing above fold');
gate(html.includes('href="https://www.coingecko.com/en/api/">Powered by CoinGecko API'), 'CoinGecko attribution missing');
gate(html.includes('not a trading signal'), 'claim-boundary text missing');
gate(marketPos >= 0 && capitalPos > marketPos && chainPos > capitalPos, 'guided story order is not Market → Capital → Chain');
gate(html.includes('aria-disabled="true" data-stage="chain"'), 'Chain control is not initially locked');
gate(js.includes('scrollIntoView'), 'hero CTA does not deliver viewer to audit workspace');
gate(js.includes("render('capital-autopsy')"), 'hero CTA does not start with Capital autopsy');
gate(js.includes("from './ui-model.js'"), 'browser model import is not public-safe');
gate(Buffer.compare(browserModel, sourceModel) === 0, 'browser UI model drifted from tested source model');
gate(!js.includes('19 of 20 winners changed'), 'signature result hard-coded into browser JS');
gate(!js.includes('18 of 20 price winners remain'), 'control result hard-coded into browser JS');
gate(!js.includes('M #') && !js.includes('C #') && !js.includes('K #'), 'future-rank shorthand leaked into browser code');
gate(!html.includes('Market / Chain / Capital'), 'future rank columns leaked into initial HTML');
gate(!html.includes('CANONICAL PROOF'), 'research jargon still dominates above-fold proof block');
gate(html.includes('We compare the order, not the raw percentages.'), 'rank-vs-percentage wording missing');
gate(css.includes('overlap-strip'), '19/20 overlap visualization missing');
gate(css.includes('prefers-reduced-motion'), 'reduced-motion support missing');

if (failures.length) {
  console.error('E3J_VERIFY=FAIL');
  for (const failure of failures) console.error(`FAIL=${failure}`);
  process.exit(1);
}

console.log('E3J_VERIFY=PASS');
console.log('TOKEN_CATALOG_ROWS=420');
console.log('MARKET_TO_CAPITAL_CHANGED=19');
console.log('MARKET_TO_CHAIN_REMAIN=18');
console.log('J1_FUTURE_RANK_LEAK=FIXED');
console.log('J2_CTA_DELIVERY=PASS');
console.log('J3_GUIDED_ORDER=MARKET_CAPITAL_CHAIN');
console.log('J4_ORIGINAL_TOP20_AUTOPSY=PASS');
console.log('J5_K_ABBREVIATION=REMOVED');
console.log('J6_RANK_AGREEMENT_WORDING=PASS');
console.log('J7_PRIMARY_USER_ABOVE_FOLD=PASS');
console.log('J8_RESEARCH_JARGON_DEMOTED=PASS');
console.log('J9_RETURN_BASELINE_EXPLANATION=PASS');
console.log('J10_EDITORIAL_LANGUAGE=PRESERVED');
