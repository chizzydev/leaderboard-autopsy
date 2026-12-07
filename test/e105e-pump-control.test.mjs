import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPumpControlCard } from '../src/ui-model.mjs';

test('Pump control card exposes the frozen 30-second control without overclaiming', () => {
  const card=buildPumpControlCard();
  assert.equal(card.eyebrow,'INDEPENDENT CONTROL · PUMP');
  assert.equal(card.scope,'Locked 30-second control · 140 Pump launches · one identical launch setup');
  assert.equal(card.native.headline,'0 of 9,645');
  assert.equal(card.native.label,'ranking comparisons flipped');
  assert.equal(card.market.headline,'20 / 20');
  assert.match(card.market.detail,/CoinGecko saw 138 launches by 30 seconds/);
  assert.match(card.market.detail,/matched all 20 native leaders/);
  assert.match(card.market.detail,/Spearman ρ = 0\.850/);
  assert.match(card.why,/supports the setup explanation/i);
  assert.match(card.why,/ranking split disappeared/i);
  assert.match(card.boundary,/does not prove setup was the only cause/i);
});

test('Pump control card keeps later CoinGecko drift visible', () => {
  const card=buildPumpControlCard();
  assert.match(card.later,/0\.796 at 60s/);
  assert.match(card.later,/0\.729 at 120s/);
  assert.match(card.later,/public control claim therefore stays at 30 seconds/i);
});

test('Pump control card carries all four frozen proof locks', () => {
  const p=buildPumpControlCard().proof;
  assert.equal(Object.keys(p).length,4);
  for(const v of Object.values(p))assert.match(v,/^[0-9A-F]{64}$/);
});
