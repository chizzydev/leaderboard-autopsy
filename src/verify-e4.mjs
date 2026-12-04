import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildViewModel, buildMechanismReveal } from './ui-model.mjs';

const root = resolve(import.meta.dirname, '..');
const audit = JSON.parse(await readFile(resolve(root, 'public/audits/sealed-benchmark.json'), 'utf8'));
const catalog = JSON.parse(await readFile(resolve(root, 'public/catalog/sealed-token-metadata.json'), 'utf8'));
const html = await readFile(resolve(root, 'public/index.html'), 'utf8');
const css = await readFile(resolve(root, 'public/assets/app.css'), 'utf8');
const js = await readFile(resolve(root, 'public/assets/app.js'), 'utf8');

const failures = [];
const gate = (condition, message) => { if (!condition) failures.push(message); };

const mech = buildMechanismReveal(audit, catalog);
const vm = buildViewModel(audit, catalog, 'mechanism');

gate(mech.within.pairs === 4719, 'same-setup pair count drift');
gate(mech.within.inversionRate === 0, 'same-setup order-change rate drift');
gate(mech.cross.pairs === 74284, 'different-setup pair count drift');
gate(mech.cross.inversionRate === 0.515306122449, 'different-setup order-change rate drift');
gate(mech.delta === 0.515306122449, 'mechanism delta drift');
gate(mech.heroes.demotion.poolAddress === '6LXbTS3ES2qXvW1Pc4soVy3U1vHfj5AiScTRw5G3fZhT', 'hero demotion pool drift');
gate(mech.heroes.demotion.marketRank === 17 && mech.heroes.demotion.capitalRank === 357, 'hero demotion ranks drift');
gate(mech.heroes.promotion.poolAddress === 'F3VzKF61zZdG14skJ34H9Dbb6Znj7NbE71NEMEFGaGun', 'hero promotion pool drift');
gate(mech.heroes.promotion.marketRank === 304 && mech.heroes.promotion.capitalRank === 7, 'hero promotion ranks drift');
gate(vm.mode === 'mechanism' && vm.leaderboard.length === 0, 'why stage is not dedicated explanatory mode');
gate(html.includes('data-stage="mechanism"'), 'fourth stage tab missing');
gate(js.includes("nextStage === 'mechanism'"), 'Solana check cannot unlock Why stage');
gate(js.includes("mark.textContent = item.survives ? '✓' : '×'"), 'overlap strip still relies on color alone');
gate(!js.includes('51.53%'), 'mechanism result hard-coded into browser controller');
gate(!js.includes('BARON') && !js.includes('ROCKET'), 'hero token identities hard-coded into browser controller');
gate(css.includes('.mechanism-grid') && css.includes('.hero-case-grid'), 'mechanism/hero visual system missing');
gate(css.includes('.overlap-cell b'), 'non-color overlap marker styling missing');

if (failures.length) {
  console.error('E4_VERIFY=FAIL');
  for (const failure of failures) console.error(`FAIL=${failure}`);
  process.exit(1);
}

console.log('E4_VERIFY=PASS');
console.log('SAME_SETUP_PAIRS=4719');
console.log('SAME_SETUP_ORDER_CHANGE=0.000000000000');
console.log('DIFFERENT_SETUP_PAIRS=74284');
console.log('DIFFERENT_SETUP_ORDER_CHANGE=0.515306122449');
console.log('HERO_DEMOTION=17->357');
console.log('HERO_PROMOTION=304->7');
