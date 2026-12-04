import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildEvidenceSeal } from '../src/e5/seal.mjs';

test('evidence seal ignores logs and is deterministic',async()=>{
  const d=await mkdtemp(join(tmpdir(),'e5-seal-'));
  try{
    await mkdir(join(d,'logs')); await writeFile(join(d,'a.json'),'{"x":1}\n'); await writeFile(join(d,'logs','run.log'),'secret');
    const a=await buildEvidenceSeal(d); const b=await buildEvidenceSeal(d);
    assert.equal(a.evidence_lock_sha256,b.evidence_lock_sha256);
    assert.deepEqual(a.files.map(x=>x.path),['a.json']);
  } finally { await rm(d,{recursive:true,force:true}); }
});
