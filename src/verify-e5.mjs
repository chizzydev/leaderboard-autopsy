import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { FRESH_CONTRACT, PUBLICATION_RULE, PIPELINE_STAGES } from './e5/constants.mjs';

const root=resolve(import.meta.dirname,'..');
const audit=JSON.parse(await readFile(resolve(root,'public/audits/sealed-benchmark.json'),'utf8'));
const receipt=JSON.parse(await readFile(resolve(root,'receipts/E5-RECEIPT.json'),'utf8'));
const failures=[]; const gate=(c,m)=>{if(!c) failures.push(m)};

gate(receipt.automated_outcome==='PASS','E5 receipt not pass');
gate(receipt.parent_e4s_host_visual_status==='PASS_PROMOTED','E4S not recorded as promoted');
gate(FRESH_CONTRACT.target_per_utc_date===140,'fresh target drift');
gate(FRESH_CONTRACT.primary_horizon_seconds===30,'primary horizon drift');
gate(JSON.stringify(FRESH_CONTRACT.horizons_seconds)==='[30,60,120]','horizons drift');
gate(FRESH_CONTRACT.market_observation_include_anomalous===false,'CoinGecko anomaly policy drift');
gate(FRESH_CONTRACT.browser_may_run_heavy_worker===false,'browser heavy worker allowed');
gate(PUBLICATION_RULE.publish_only_when==='EVIDENCE_SEAL_PASS','seal-before-publish drift');
gate(PUBLICATION_RULE.silent_fallback===false,'silent fallback enabled');
gate(PIPELINE_STAGES.length===7,'pipeline stage drift');
gate(receipt.live_network_run_performed===false,'E5 must not manufacture a fresh audit');
gate(receipt.latest_audit_published===false,'E5 must not publish Latest Audit');
gate(audit.methodology.result_lock_sha256==='90802A77F21C6F8F7CDC7D204A46968D2B823FB47F1BF75852AC96EC05939D3D','scientific parent drift');

if(failures.length){console.error('E5_VERIFY=FAIL'); for(const f of failures) console.error(`FAIL=${f}`); process.exit(1)}
console.log('E5_VERIFY=PASS');
console.log('FRESH_COHORT_CONTRACT=PASS');
console.log('HEAVY_WORKER_SEPARATION=PASS');
console.log('SEAL_BEFORE_PUBLISH=PASS');
console.log('NO_FAKE_LIVE_STATE=PASS');
