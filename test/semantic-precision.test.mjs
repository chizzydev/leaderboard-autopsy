import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildViewModel } from '../src/ui-model.mjs';

const root = resolve(import.meta.dirname, '..');
const audit = JSON.parse(await readFile(resolve(root, 'public/audits/sealed-benchmark.json'), 'utf8'));
const catalog = JSON.parse(await readFile(resolve(root, 'public/catalog/sealed-token-metadata.json'), 'utf8'));

test('capital autopsy describes global rank scope correctly', () => {
  const vm = buildViewModel(audit, catalog, 'capital-autopsy');
  assert.match(vm.meta.source, /among all ungraduated launches at 30 seconds/i);
  assert.doesNotMatch(vm.meta.source, /same 20 launches, now ranked/i);
  assert.equal(vm.leaderboard.find((x) => x.marketPosition === 17).targetRank, 357);
});

test('public copy does not imply creators kept the SOL', async () => {
  const files = [
    resolve(root, 'public/index.html'),
    resolve(root, 'public/assets/app.js'),
    resolve(root, 'public/assets/ui-model.js'),
  ];
  const text = (await Promise.all(files.map((f) => readFile(f, 'utf8')))).join('\n').toLowerCase();
  assert.equal(text.includes('sol kept'), false);
  assert.match(text, /sol in curve/);
});

test('Solana check does not blame CoinGecko for changing the list', async () => {
  const html = await readFile(resolve(root, 'public/index.html'), 'utf8');
  assert.doesNotMatch(html, /Did CoinGecko change the winner list\?/);
  assert.match(html, /Did Solana show a different price-winner list\?/);
});

test('Why-stage wording stays descriptive rather than overclaiming', () => {
  const vm = buildViewModel(audit, catalog, 'mechanism');
  assert.equal(vm.meta.title, 'The rankings split when launch setups differed');
  assert.match(vm.comparison.detail, /order flipped about half the time/i);
});
