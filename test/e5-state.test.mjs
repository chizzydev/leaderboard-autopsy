import test from 'node:test';
import assert from 'node:assert/strict';
import { canTransition, transition, publicFreshnessFromState } from '../src/e5/state-machine.mjs';

test('pipeline state machine permits only forward evidence transitions',()=>{
  assert.equal(canTransition('NEW','DISCOVERED'),true);
  assert.equal(canTransition('DISCOVERED','SEALED'),false);
  assert.equal(canTransition('SEALED','PUBLISHED'),true);
});

test('illegal promotion before seal throws',()=>{
  assert.throws(()=>transition({status:'ACQUIRED',history:[]},'PUBLISHED'),/illegal E5 transition/);
});

test('public freshness remains incomplete before seal',()=>{
  for(const s of ['NEW','DISCOVERED','SELECTED','ACQUIRING','ACQUIRED','DECODED','INCOMPLETE']) assert.equal(publicFreshnessFromState(s),'INCOMPLETE');
  assert.equal(publicFreshnessFromState('SEALED'),'FRESH');
});
