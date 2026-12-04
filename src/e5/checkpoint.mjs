import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { sha256Canonical } from './hash.mjs';

export async function readJson(path, fallback = null) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (err) { if (err?.code === 'ENOENT') return fallback; throw err; }
}

export async function writeJsonAtomic(path, value) {
  await mkdir(dirname(path), { recursive: true });
  const temp = `${path}.tmp-${process.pid}`;
  const body = `${JSON.stringify(value, null, 2)}\n`;
  await writeFile(temp, body, 'utf8');
  await rename(temp, path);
  return { path, sha256: sha256Canonical(value) };
}

export function nextCheckpoint(previous, patch) {
  const prior = previous && typeof previous === 'object' ? previous : {};
  const seq = Number(prior.sequence || 0) + 1;
  return {
    ...prior,
    ...patch,
    sequence: seq,
    updated_at: new Date().toISOString()
  };
}
