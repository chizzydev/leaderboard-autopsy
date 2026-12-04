import { readdir, stat, writeFile, mkdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { sha256File, sha256Canonical } from './hash.mjs';

async function walk(root, dir = root) {
  const out = [];
  for (const name of (await readdir(dir)).sort()) {
    const full = join(dir, name);
    const s = await stat(full);
    if (s.isDirectory()) out.push(...await walk(root, full));
    else out.push(full);
  }
  return out;
}

export async function buildEvidenceSeal(evidenceRoot, { exclude = ['EVIDENCE-SEAL.json'] } = {}) {
  const files = [];
  for (const full of await walk(evidenceRoot)) {
    const rel = relative(evidenceRoot, full).replaceAll('\\','/');
    if (exclude.includes(rel)) continue;
    if (rel.startsWith('logs/')) continue;
    files.push({ path: rel, sha256: await sha256File(full), bytes: (await stat(full)).size });
  }
  const core = { schema_version: 'leaderboard-autopsy.evidence-seal.v1', files };
  return { ...core, evidence_lock_sha256: sha256Canonical(core) };
}

export async function writeEvidenceSeal(evidenceRoot) {
  const seal = await buildEvidenceSeal(evidenceRoot);
  await mkdir(evidenceRoot, { recursive: true });
  await writeFile(join(evidenceRoot, 'EVIDENCE-SEAL.json'), `${JSON.stringify(seal, null, 2)}\n`);
  return seal;
}
