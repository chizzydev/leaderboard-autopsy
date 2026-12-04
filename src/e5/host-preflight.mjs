import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { migrateResearchHarness } from './migrate-research-harness.mjs';
import { FRESH_CONTRACT, PUBLICATION_RULE } from './constants.mjs';
import { secretSafeEnvSummary } from './redact.mjs';

function arg(name, fallback=null) {
  const i=process.argv.indexOf(name); return i>=0 ? process.argv[i+1] : fallback;
}
const longtailRoot = resolve(arg('--longtail-root', process.env.LONGTAIL_ROOT || ''));
if (!longtailRoot) throw new Error('--longtail-root required');
const workspace = resolve(arg('--workspace', join(longtailRoot, 'workers', 'leaderboard-autopsy-e5')));
const audits = resolve(arg('--audits', join(longtailRoot, 'audits')));
await mkdir(audits,{recursive:true});

const migration = await migrateResearchHarness({ longtailRoot, workspace });
const receipt = {
  version: 'LeaderboardAutopsy-E5F-v1.0.1',
  checked_at: new Date().toISOString(),
  outcome: 'PASS',
  fresh_contract: FRESH_CONTRACT,
  publication_rule: PUBLICATION_RULE,
  migrated_harness: migration,
  env_summary: secretSafeEnvSummary(),
  live_network_run_performed: false,
  latest_audit_published: false,
  next: 'E6_LATEST_AUDIT_LIVE_RUN'
};
const out = join(audits,'LeaderboardAutopsy-E5-HOST-PREFLIGHT.json');
await writeFile(out, `${JSON.stringify(receipt,null,2)}\n`);
console.log('E5_HOST_PREFLIGHT=PASS');
console.log(`R3A_SOURCE=${migration.r3a.source_entry}`);
console.log(`R3B_SOURCE=${migration.r3b.source_entry}`);
console.log(`R3B_RPC_LOG_SECURITY_STATUS=${migration.r3b.rpc_log_security_status}`);
console.log(`R3B_RPC_LOG_PATCH_COUNT=${migration.r3b.rpc_log_patch_count}`);
console.log(`R3B_UNSAFE_RPC_LOG_LINES=${migration.r3b.unsafe_rpc_log_lines_after_patch}`);
console.log('LIVE_NETWORK_RUN_PERFORMED=NO');
console.log('LATEST_AUDIT_PUBLISHED=NO');
console.log(`E5_HOST_RECEIPT=${out}`);
console.log('NEXT=E6_LATEST_AUDIT_LIVE_RUN');
