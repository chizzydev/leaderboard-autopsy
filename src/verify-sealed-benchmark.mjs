#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { validateAudit } from './validate-audit.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = path.join(root, 'fixtures', 'sealed-benchmark');
const auditPath = path.join(root, 'public', 'audits', 'sealed-benchmark.json');
const sha = async p => crypto.createHash('sha256').update(await fs.readFile(p)).digest('hex').toUpperCase();

const lock = JSON.parse(await fs.readFile(path.join(fixture, 'r3c-result-lock.json'), 'utf8'));
if (lock.result_lock_sha256 !== '90802A77F21C6F8F7CDC7D204A46968D2B823FB47F1BF75852AC96EC05939D3D') throw new Error('canonical R3C result lock mismatch');
const impl = JSON.parse(await fs.readFile(path.join(fixture, 'r3c-implementation-lock.json'), 'utf8'));
if (impl.analysis_implementation_lock_sha256 !== 'BC0FD8E44E4D32D4168F6A1704B8925E1265E681CD3F1250BF6EF8D064774C04') throw new Error('R3C implementation lock mismatch');

const expected = JSON.parse(await fs.readFile(path.join(fixture, 'r3c-results.json'), 'utf8'));
const audit = JSON.parse(await fs.readFile(auditPath, 'utf8'));
const v = validateAudit(audit);
if (!v.ok) throw new Error(`audit schema/invariant failure: ${v.errors.join('; ')}`);

const comps = ['A_vs_C', 'B_vs_C', 'A_vs_B'];
for (const h of ['30', '60', '120']) for (const c of comps) {
  const got = audit.overall[h][c], want = expected.overall[h][c];
  for (const k of ['n','top20_overlap','top20_jaccard','spearman_rho','kendall_tau_b','pairwise_inversion_rate','pairwise_inversion_denominator','discordant_pairs','concordant_pairs']) {
    if (got[k] !== want[k]) throw new Error(`metric drift ${h}/${c}/${k}: got=${got[k]} want=${want[k]}`);
  }
  if (JSON.stringify(got.top20_x) !== JSON.stringify(want.top20_x)) throw new Error(`top20_x drift ${h}/${c}`);
  if (JSON.stringify(got.top20_y) !== JSON.stringify(want.top20_y)) throw new Error(`top20_y drift ${h}/${c}`);
}
for (const h of ['30','60','120']) {
  const got = audit.mechanism[h], want = expected.mechanism[h];
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`mechanism drift ${h}`);
}

console.log('SEALED_BENCHMARK_VERIFY=PASS');
console.log(`R3C_RESULT_LOCK=${lock.result_lock_sha256}`);
console.log(`AUDIT_SHA256=${await sha(auditPath)}`);
console.log(`ROWS=${audit.rows.length}`);
console.log(`PRIMARY_A_C_N=${audit.overall['30'].A_vs_C.n}`);
console.log(`MARKET_TO_CAPITAL_CHANGED=${audit.headline.market_to_capital_changed_count}`);
console.log(`MARKET_TO_CHAIN_REMAIN=${audit.headline.market_to_chain_overlap_count}`);
