import { readdir, readFile, stat } from 'node:fs/promises';
import { resolve, relative, basename } from 'node:path';
import { sanitizedEnvExample } from './env-example.mjs';

const root = resolve(import.meta.dirname, '../..');
const skipDirs = new Set(['node_modules','.git','.vercel']);
const allowedSynthetic = new Set([
  'test/e5-security.test.mjs',
  'fixtures/e5/legacy-r3b-source.mjs'
]);
const forbiddenNames = [/^\.env(?:\..+)?$/i,/\.pem$/i,/\.key$/i,/id_rsa/i,/id_ed25519/i];
const findings=[];

async function walk(dir){
  for (const name of await readdir(dir)) {
    if (skipDirs.has(name)) continue;
    const p=resolve(dir,name); const s=await stat(p);
    if (s.isDirectory()) { await walk(p); continue; }
    const rel=relative(root,p).replaceAll('\\','/');
    if (rel !== '.env.example' && forbiddenNames.some(r=>r.test(basename(p)))) findings.push(`${rel}: forbidden secret-bearing filename`);
    if (allowedSynthetic.has(rel)) continue;
    const buf=await readFile(p);
    if (buf.includes(0)) continue;
    const text=buf.toString('utf8');
    if (rel === '.env.example' && !sanitizedEnvExample(text)) findings.push(`${rel}: example must contain only approved blank credentials and disabled schedule`);
    const checks=[
      [/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,'private key'],
      [/https:\/\/mainnet\.helius-rpc\.com\/\?api-key=([A-Za-z0-9_-]{20,})/g,'Helius credential'],
      [/(?:COINGECKO_API_KEY|x-cg-pro-api-key)\s*[:=]\s*['"]?([A-Za-z0-9_-]{20,})/gi,'CoinGecko credential'],
      [/\b(?:ghp|github_pat)_[A-Za-z0-9_]{20,}\b/g,'GitHub token']
    ];
    for (const [rx,label] of checks) if (rx.test(text)) findings.push(`${rel}: ${label}`);
  }
}
await walk(root);
if (findings.length) {
  console.error('E10_SECRET_SCAN=FAIL');
  for (const f of findings) console.error(f);
  process.exit(1);
}
console.log('E10_SECRET_SCAN=PASS');
console.log('SECRET_ENV_FILES=0');
console.log('PRIVATE_KEY_FILES=0');
console.log('REAL_CREDENTIAL_PATTERNS=0');
