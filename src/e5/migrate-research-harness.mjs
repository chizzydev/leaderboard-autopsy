import { cp, mkdir, readdir, readFile, stat, writeFile, rm } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { sha256File } from './hash.mjs';

async function walk(dir, out = []) {
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); }
  catch { return out; }
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isDirectory()) {
      if (['node_modules','.git','runs','archive','handoffs','product','workers'].includes(e.name)) continue;
      await walk(full, out);
    } else out.push(full);
  }
  return out;
}

async function nearestPackageRoot(entry, floor) {
  let d = dirname(entry);
  while (d.startsWith(floor)) {
    try { await stat(join(d,'package.json')); return d; } catch {}
    if (basename(d) === 'src') return dirname(d);
    const p = dirname(d);
    if (p === d) break;
    d = p;
  }
  return dirname(dirname(entry));
}

function patchRpcLogSource(text) {
  const lines = text.split(/\r?\n/);
  let patched = 0;
  const next = lines.map(line => {
    if (!line.includes('SOLANA_RPC_URL')) return line;
    if (line.includes('[REDACTED]')) return line;
    const sink = /(console\.|(?:^|\W)log\s*\(|appendFile|writeFile|run\.log)/i.test(line);
    if (!sink) return line;
    const indent = line.match(/^\s*/)?.[0] ?? '';
    if (/console\./i.test(line)) { patched++; return `${indent}console.log('SOLANA_RPC_URL=[REDACTED]');`; }
    if (/(?:^|\W)log\s*\(/i.test(line)) { patched++; return `${indent}log('SOLANA_RPC_URL=[REDACTED]');`; }
    return line;
  });
  return { text: next.join('\n'), patched };
}

function dangerousRpcLogLines(text) {
  return text.split(/\r?\n/).filter(line =>
    line.includes('SOLANA_RPC_URL') &&
    /(console\.|(?:^|\W)log\s*\(|appendFile|writeFile|run\.log)/i.test(line) &&
    !line.includes('[REDACTED]')
  );
}

function dangerousRpcLogCalls(text) {
  const patterns = [
    /console\.[A-Za-z_$][\w$]*\s*\(([\s\S]{0,1200}?)\)/g,
    /(?:^|[^\w$])log\s*\(([\s\S]{0,1200}?)\)/gm,
    /(?:appendFile|writeFile)\s*\(([\s\S]{0,1800}?)\)/g
  ];
  const hits = [];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      const body = match[1] ?? '';
      if (!body.includes('SOLANA_RPC_URL')) continue;
      if (body.includes('[REDACTED]')) continue;
      hits.push(match[0]);
    }
  }
  return hits;
}

async function findR3bEntry(searchRoot) {
  const files = await walk(searchRoot);
  return files.find(f => basename(f).toLowerCase() === 'lt-r6x-r3b-sealed-evidence.mjs') ?? null;
}

async function findR3aEntry(searchRoot) {
  const files = (await walk(searchRoot)).filter(f => f.endsWith('.mjs'));
  for (const f of files) {
    const name = basename(f).toLowerCase();
    if (!name.includes('r3a')) continue;
    let t=''; try { t=await readFile(f,'utf8'); } catch { continue; }
    if (/cohort|holdout|static.*selection|megafilter/i.test(t)) return f;
  }
  return null;
}

export async function migrateResearchHarness({ longtailRoot, workspace }) {
  const sourceRoot = resolve(longtailRoot, 'packages', 'extracted');
  const r3bEntry = await findR3bEntry(sourceRoot);
  if (!r3bEntry) throw new Error(`R3B_SOURCE_NOT_FOUND under ${sourceRoot}`);

  const r3aEntry = await findR3aEntry(sourceRoot);
  if (!r3aEntry) throw new Error(`R3A_SOURCE_NOT_FOUND under ${sourceRoot}`);

  const r3bRoot = await nearestPackageRoot(r3bEntry, sourceRoot);
  const r3aRoot = await nearestPackageRoot(r3aEntry, sourceRoot);
  await rm(workspace, { recursive: true, force: true });
  await mkdir(workspace, { recursive: true });

  const r3aDest = join(workspace, 'r3a');
  const r3bDest = join(workspace, 'r3b');
  await cp(r3aRoot, r3aDest, { recursive: true });
  await cp(r3bRoot, r3bDest, { recursive: true });

  const r3bRel = r3bEntry.slice(r3bRoot.length).replace(/^[/\\]+/,'');
  const migratedR3bEntry = join(r3bDest, r3bRel);
  const beforeSha = await sha256File(migratedR3bEntry);

  // Security invariant: the migrated harness must contain zero unsafe direct
  // SOLANA_RPC_URL log sinks. A historical source may need patching, while a
  // sanitized/repaired source is already safe and must not be rejected simply
  // because there is nothing left to patch.
  const migratedFiles = (await walk(r3bDest)).filter(f => /\.(?:mjs|js|cjs|ts)$/i.test(f));
  let patchCount = 0;
  const dangerousAfter = [];

  for (const file of migratedFiles) {
    let text;
    try { text = await readFile(file, 'utf8'); } catch { continue; }
    const patched = patchRpcLogSource(text);
    if (patched.patched > 0) {
      await writeFile(file, patched.text, 'utf8');
      patchCount += patched.patched;
      text = patched.text;
    }
    const unsafeLines = dangerousRpcLogLines(text);
    const unsafeCalls = dangerousRpcLogCalls(text);
    for (const line of unsafeLines) dangerousAfter.push({ file, kind: 'line', evidence: line });
    for (const call of unsafeCalls) dangerousAfter.push({ file, kind: 'call', evidence: call });
  }

  if (dangerousAfter.length) {
    throw new Error(`R3B_RPC_LOG_STILL_UNSAFE count=${dangerousAfter.length}`);
  }

  const rpcLogSecurityStatus = patchCount > 0 ? 'PATCHED' : 'ALREADY_SAFE';
  const afterSha = await sha256File(migratedR3bEntry);

  const r3aRel = r3aEntry.slice(r3aRoot.length).replace(/^[/\\]+/,'');
  const migratedR3aEntry = join(r3aDest, r3aRel);

  const receipt = {
    schema_version: 'leaderboard-autopsy.e5-harness-migration.v1',
    source_root: sourceRoot,
    migrated_workspace: workspace,
    r3a: { source_entry: r3aEntry, migrated_entry: migratedR3aEntry, source_sha256: await sha256File(r3aEntry) },
    r3b: {
      source_entry: r3bEntry,
      migrated_entry: migratedR3bEntry,
      source_sha256: beforeSha,
      migrated_sha256: afterSha,
      rpc_log_security_status: rpcLogSecurityStatus,
      rpc_log_patch_count: patchCount,
      unsafe_rpc_log_lines_after_patch: dangerousAfter.length
    },
    source_runs_untouched: true,
    migration_outcome: 'PASS'
  };
  await writeFile(join(workspace, 'MIGRATION-RECEIPT.json'), `${JSON.stringify(receipt,null,2)}\n`);
  return receipt;
}

export { patchRpcLogSource, dangerousRpcLogLines, dangerousRpcLogCalls };
