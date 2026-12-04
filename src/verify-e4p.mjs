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

const failures = [];
const gate = (condition, message) => { if (!condition) failures.push(message); };
const publicText = files.map(([name, text]) => `\n---${name}---\n${text}`).join('');
const lower = publicText.toLowerCase();

const forbidden = [
  'pair inversion',
  'economic config',
  'economic configuration',
  'mechanism-conditioned',
  'cohort-scoped',
  'retained wsol',
  'quote reserve',
  'native-price',
  'comparability engine',
  'sealed benchmark',
  'primary horizon',
];
for (const phrase of forbidden) gate(!lower.includes(phrase), `public jargon leaked: ${phrase}`);

const market = buildViewModel(audit, catalog, 'market');
const capital = buildViewModel(audit, catalog, 'capital-autopsy');
const chain = buildViewModel(audit, catalog, 'chain');
const why = buildViewModel(audit, catalog, 'mechanism');
const mech = buildMechanismReveal(audit, catalog);

gate(market.meta.title === 'Price winners', 'price view title not plain English');
gate(capital.meta.title === 'Where did the price winners land?', 'SOL-kept autopsy title drift');
gate(chain.meta.title === 'Solana price winners', 'Solana check title drift');
gate(why.meta.title === 'The launch setup changed the order', 'Why-stage title drift');
gate(why.comparison.headline === 'Same setup: 0% changed order. Different setups: 51.53%.', 'meaning-first mechanism headline drift');
gate(mech.within.label === 'SAME LAUNCH SETUP' && mech.cross.label === 'DIFFERENT LAUNCH SETUPS', 'launch-setup labels missing');
gate(mech.within.measureLabel === 'changed order' && mech.cross.measureLabel === 'changed order', 'plain-English measure label missing');
gate(mech.heroes.demotion.label === 'BIGGEST DROP', 'hero demotion label not simplified');
gate(mech.heroes.promotion.label === 'BIGGEST RISE', 'hero promotion label not simplified');
gate(mech.caveat.includes('does not prove that every Solana leaderboard behaves this way'), 'plain-English scope caveat missing');
gate(publicText.includes('Did the biggest price winners also <em>keep the most SOL?</em>'), 'homepage hook not rewritten');
gate(publicText.includes('Same 420 launches. One click.'), 'pre-audit curiosity line missing');
gate(publicText.includes('SOL-kept rank'), 'SOL-kept rank label missing');
gate(publicText.includes('Technical proof'), 'technical proof is not demoted behind disclosure');

if (failures.length) {
  console.error('E4P_VERIFY=FAIL');
  for (const failure of failures) console.error(`FAIL=${failure}`);
  process.exit(1);
}

console.log('E4P_VERIFY=PASS');
console.log('PUBLIC_JARGON_FIREWALL=PASS');
console.log('PLAIN_ENGLISH_HOME=PASS');
console.log('PLAIN_ENGLISH_SOL_KEPT=PASS');
console.log('PLAIN_ENGLISH_SOLANA_CHECK=PASS');
console.log('PLAIN_ENGLISH_WHY=PASS');
console.log('TECHNICAL_PROOF_DEMOTED=PASS');
