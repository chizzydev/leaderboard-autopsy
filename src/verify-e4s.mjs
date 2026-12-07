import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildViewModel, buildMechanismReveal } from './ui-model.mjs';

const root = resolve(import.meta.dirname, '..');
const audit = JSON.parse(await readFile(resolve(root, 'public/audits/sealed-benchmark.json'), 'utf8'));
const catalog = JSON.parse(await readFile(resolve(root, 'public/catalog/sealed-token-metadata.json'), 'utf8'));
const files = [
  ['index.html', await readFile(resolve(root, 'public/index.html'), 'utf8')],
  ['app.js', await readFile(resolve(root, 'public/assets/app.js'), 'utf8')],
  ['ui-model.js', await readFile(resolve(root, 'public/assets/ui-model.js'), 'utf8')],
];
const failures=[]; const gate=(c,m)=>{if(!c) failures.push(m)};
const publicText=files.map(([n,t])=>`\n---${n}---\n${t}`).join('');
const lower=publicText.toLowerCase();
for (const phrase of [
  'pair inversion','economic config','economic configuration','mechanism-conditioned',
  'cohort-scoped','retained wsol','quote reserve','native-price','comparability engine',
  'sealed benchmark','primary horizon','sol kept','did coingecko change the winner list'
]) gate(!lower.includes(phrase), `public wording leaked: ${phrase}`);

const capital=buildViewModel(audit,catalog,'capital-autopsy');
const chain=buildViewModel(audit,catalog,'chain');
const why=buildViewModel(audit,catalog,'mechanism');
const mech=buildMechanismReveal(audit,catalog);

gate(capital.meta.source.includes('among all ungraduated launches at 30 seconds'),'capital rank scope is ambiguous');
gate(capital.meta.metricLabel==='SOL in curve','capital label drift');
gate(chain.comparison.headline==='18 of 20 price winners remain','Solana control drift');
gate(why.meta.title==='The rankings split when launch setups differed','Why title overclaim/drift');
gate(why.comparison.headline==='Same setup: 0% changed order. Different setups: 51.53%.','mechanism result drift');
gate(mech.heroes.demotion.marketRankLabel==='#17' && mech.heroes.demotion.capitalRankLabel==='#357','BARON hero drift');
gate(mech.heroes.promotion.marketRankLabel==='#304' && mech.heroes.promotion.capitalRankLabel==='#7','ROCKET hero drift');
gate(publicText.includes('Check a price-winner story <em>before you publish it.</em>') && publicText.includes('most SOL in their launch curves?'),'publication job and reserve question missing');
gate(publicText.includes('Did Solana show a different price-winner list?'),'sponsor-neutral Solana check missing');
gate(publicText.includes('SOL-IN-CURVE RANK'),'hero rank semantics missing');

if(failures.length){console.error('E4S_VERIFY=FAIL'); for(const f of failures) console.error(`FAIL=${f}`); process.exit(1)}
console.log('E4S_VERIFY=PASS');
console.log('SEMANTIC_SCOPE=PASS');
console.log('SOL_IN_CURVE_LANGUAGE=PASS');
console.log('SPONSOR_NEUTRAL_CONTROL=PASS');
console.log('WHY_WORDING=PASS');
