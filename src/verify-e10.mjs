import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

const root=resolve(import.meta.dirname,'..');
const read=p=>readFile(resolve(root,p),'utf8');
const pkg=JSON.parse(await read('package.json'));
const gitignore=await read('.gitignore');
const gitattributes=await read('.gitattributes');
const railwayDoc=await read('docs/RAILWAY-DEPLOYMENT.md');
const server=await read('src/serve.mjs');
const ci=await read('.github/workflows/ci.yml');
const scan=await read('src/e10/secret-scan.mjs');

assert.equal(pkg.name,'leaderboard-autopsy-e10');
for (const s of ['start','secret:scan','verify:e10','ci','build:prod']) assert.equal(typeof pkg.scripts[s],'string');
assert.equal(pkg.scripts.start,'node src/serve.mjs');
assert.match(gitignore,/^\.env$/m);
assert.match(gitignore,/^\.env\.\*$/m);
assert.match(gitattributes,/^\* text=auto eol=lf$/m);
for (const ext of ['png','jpg','jpeg','gif','webp','ico','pdf','zip','mp4']) {
  assert.match(gitattributes,new RegExp(`^\\*\\.${ext} binary$`,'m'));
}
assert.match(railwayDoc,/Build command:\s*`npm run build:prod`/);
assert.match(railwayDoc,/Start command:\s*`npm start`/);
assert.match(railwayDoc,/Healthcheck path:\s*`\/`/);
assert.match(railwayDoc,/Runtime secrets:\s*\*\*none\*\*/);
assert.doesNotMatch(railwayDoc,/COINGECKO_API_KEY=.*\S|SOLANA_RPC_URL=.*\S/);
assert.match(server,/process\.env\.PORT \? '0\.0\.0\.0' : '127\.0\.0\.1'/);
assert.match(server,/Cache-Control': extname\(file\) === '\.json' \? 'no-store' : 'no-cache'/);
assert.match(server,/Content-Security-Policy/);
assert.match(ci,/npm ci/);
assert.match(ci,/npm run ci/);
assert.match(scan,/E10_SECRET_SCAN=PASS/);
await stat(resolve(root,'package-lock.json'));

console.log('E10_VERIFY=PASS');
console.log('CLEAN_CLONE_CONTRACT=PASS');
console.log('CROSS_PLATFORM_LF_CHECKOUT=PASS');
console.log('CI_WORKFLOW=PASS');
console.log('SECRET_SCAN_CONTRACT=PASS');
console.log('RAILWAY_DEPLOY_CONTRACT=PASS');
console.log('STATIC_DEPLOY_CONTRACT=PASS');
