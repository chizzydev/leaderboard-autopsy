import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildViewModel, buildMechanismReveal } from '../src/ui-model.mjs';

const root = resolve(import.meta.dirname, '..');
const audit = JSON.parse(await readFile(resolve(root, 'public/audits/sealed-benchmark.json'), 'utf8'));
const catalog = JSON.parse(await readFile(resolve(root, 'public/catalog/sealed-token-metadata.json'), 'utf8'));

const publicFiles = [
  resolve(root, 'public/index.html'),
  resolve(root, 'public/assets/app.js'),
  resolve(root, 'public/assets/ui-model.js'),
];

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

test('public-first files pass the jargon firewall', async () => {
  const text = (await Promise.all(publicFiles.map((file) => readFile(file, 'utf8')))).join('\n').toLowerCase();
  for (const phrase of forbidden) assert.equal(text.includes(phrase), false, `public jargon leaked: ${phrase}`);
});

test('the homepage asks the core question in plain English', async () => {
  const html = await readFile(resolve(root, 'public/index.html'), 'utf8');
  assert.match(html, /Did the biggest price winners also/);
  assert.match(html, /most SOL in their launch curves/);
  assert.match(html, /CoinGecko shows which launches rose fastest/);
});

test('the Why stage explains meaning before research terminology', () => {
  const vm = buildViewModel(audit, catalog, 'mechanism');
  assert.equal(vm.comparison.headline, 'Same setup: 0% changed order. Different setups: 51.53%.');
  assert.match(vm.comparison.detail, /order flipped about half the time/i);
  const mech = buildMechanismReveal(audit, catalog);
  assert.equal(mech.within.measureLabel, 'changed order');
  assert.equal(mech.cross.measureLabel, 'changed order');
});

test('hero cases tell the rank-and-SOL story without config hashes', async () => {
  const js = await readFile(resolve(root, 'public/assets/app.js'), 'utf8');
  assert.match(js, /Price change/);
  assert.match(js, /SOL in curve after 30s/);
  assert.equal(js.includes('Economic config'), false);
  assert.equal(js.includes('Native return'), false);
});
