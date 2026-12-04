import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildTokenAutopsy } from './ui-model.mjs';

const root = resolve(import.meta.dirname, '..');
const latestPath = resolve(root, 'public/audits/latest-audit-2026-12-02.json');
const benchmarkPath = resolve(root, 'public/audits/sealed-benchmark.json');
const latest = JSON.parse(await readFile(latestPath, 'utf8'));
const benchmark = JSON.parse(await readFile(benchmarkPath, 'utf8'));
const latestCatalog = JSON.parse(await readFile(resolve(root, 'public/catalog/latest-token-metadata-2026-12-02.json'), 'utf8'));
const benchmarkCatalog = JSON.parse(await readFile(resolve(root, 'public/catalog/sealed-token-metadata.json'), 'utf8'));
const html = await readFile(resolve(root, 'public/index.html'), 'utf8');
const app = await readFile(resolve(root, 'public/assets/app.js'), 'utf8');
const browserModel = await readFile(resolve(root, 'public/assets/ui-model.js'), 'utf8');

const sha = (bytes) => createHash('sha256').update(bytes).digest('hex').toUpperCase();
const latestSha = sha(await readFile(latestPath));
const benchmarkSha = sha(await readFile(benchmarkPath));
if (latestSha !== 'B7000F602A6AAE5D59FF2C003170957EDF2905F0D6E3594CAB446E4F890F9927') throw new Error(`LATEST_AUDIT_DRIFT:${latestSha}`);
if (benchmarkSha !== '70FA47D6C1D190F189D55E019171AF7C26DD233733255948F70F65FA8C80F7B5') throw new Error(`BENCHMARK_DRIFT:${benchmarkSha}`);
if (!html.includes('TOKEN AUTOPSY') || !html.includes('CLAIM CHECK')) throw new Error('E7_DIALOG_MISSING');
if (!app.includes('Open autopsy') || !app.includes('Open token autopsy')) throw new Error('E7_ENTRY_POINTS_MISSING');
if (!browserModel.includes('buildTokenAutopsy')) throw new Error('E7_BROWSER_MODEL_MISSING');
for (const secret of ['SOLANA_RPC_URL','COINGECKO_API_KEY','getSignaturesForAddress','getTransaction']) {
  if (`${html}\n${app}`.includes(secret)) throw new Error(`PUBLIC_RUNTIME_SECRET_OR_WORKER_LEAK:${secret}`);
}
const fresh = buildTokenAutopsy(latest, latestCatalog, latest.hero_cases.demotion.pool_address);
const locked = buildTokenAutopsy(benchmark, benchmarkCatalog, benchmark.hero_cases.demotion.pool_address);
if (fresh.marketRank !== 1 || fresh.capitalRank !== 111 || fresh.chainRank !== 1) throw new Error('FRESH_AUTOPSY_DRIFT');
if (locked.marketRank !== 17 || locked.capitalRank !== 357) throw new Error('LOCKED_AUTOPSY_DRIFT');
if (!fresh.supportedClaim.includes('Dec 2, 2026 audit')) throw new Error('CLAIM_SCOPE_MISSING');
if (!fresh.claimBoundary.includes('does not prove total demand')) throw new Error('CLAIM_BOUNDARY_MISSING');
console.log('E7_VERIFY=PASS');
console.log('TOKEN_AUTOPSY=PASS');
console.log('CLAIM_CHECK=PASS');
console.log('FRESH_AUTOPSY=1->111');
console.log('LOCKED_AUTOPSY=17->357');
console.log(`LATEST_AUDIT_SHA256=${latestSha}`);
console.log(`SEALED_BENCHMARK_SHA256=${benchmarkSha}`);
console.log('PUBLIC_RUNTIME_SECRETS=NO');
