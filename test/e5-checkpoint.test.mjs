import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeJsonAtomic, readJson, nextCheckpoint } from '../src/e5/checkpoint.mjs';

test('checkpoint write is readable and sequence increments',async()=>{
  const d=await mkdtemp(join(tmpdir(),'e5-checkpoint-'));
  try{
    const p=join(d,'state.json');
    const a=nextCheckpoint(null,{status:'DISCOVERED'});
    await writeJsonAtomic(p,a);
    const b=nextCheckpoint(await readJson(p),{status:'SELECTED'});
    await writeJsonAtomic(p,b);
    const got=JSON.parse(await readFile(p,'utf8'));
    assert.equal(got.sequence,2); assert.equal(got.status,'SELECTED');
  } finally { await rm(d,{recursive:true,force:true}); }
});
