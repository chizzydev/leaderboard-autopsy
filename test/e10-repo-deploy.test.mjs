import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('E10 keeps local secrets out of git', async()=> {
  const x=await readFile('.gitignore','utf8');
  assert.match(x,/^\.env$/m); assert.match(x,/^\.env\.\*$/m);
});
test('E10 CI uses locked install and championship check', async()=> {
  const x=await readFile('.github/workflows/ci.yml','utf8');
  assert.match(x,/npm ci/); assert.match(x,/npm run ci/);
});
test('E10R Railway contract uses the production build and repository server', async()=> {
  const pkg=JSON.parse(await readFile('package.json','utf8'));
  const x=await readFile('docs/RAILWAY-DEPLOYMENT.md','utf8');
  assert.equal(pkg.scripts.start,'node src/serve.mjs');
  assert.match(x,/Build command:\s*`npm run build:prod`/);
  assert.match(x,/Start command:\s*`npm start`/);
  assert.match(x,/Healthcheck path:\s*`\/`/);
});
test('E10R Railway public service carries no runtime secret contract', async()=> {
  const x=await readFile('docs/RAILWAY-DEPLOYMENT.md','utf8');
  assert.match(x,/Runtime secrets:\s*\*\*none\*\*/);
  assert.match(x,/must not be added to the public Railway service/);
});
test('E10R production server preserves self-only CSP and security headers', async()=> {
  const x=await readFile('src/serve.mjs','utf8');
  assert.match(x,/default-src 'self'/);
  assert.match(x,/connect-src 'self'/);
  assert.match(x,/X-Content-Type-Options/);
  assert.match(x,/Referrer-Policy/);
});
test('E10R audit payloads are no-store and Railway binds publicly only when PORT exists', async()=> {
  const x=await readFile('src/serve.mjs','utf8');
  assert.match(x,/extname\(file\) === '\.json' \? 'no-store' : 'no-cache'/);
  assert.match(x,/process\.env\.PORT \? '0\.0\.0\.0' : '127\.0\.0\.1'/);
});

test('E10 forces canonical LF checkout for hash-locked text across platforms', async()=> {
  const x=await readFile('.gitattributes','utf8');
  assert.match(x,/^\* text=auto eol=lf$/m);
  for (const ext of ['png','jpg','jpeg','gif','webp','ico','pdf','zip','mp4']) {
    assert.match(x,new RegExp(`^\\*\\.${ext} binary$`,'m'));
  }
});

test('E6B frozen source candidate is LF-only and retains its canonical raw-byte SHA', async()=> {
  const { createHash } = await import('node:crypto');
  const b=await readFile('data/e6b/latest-audit-candidate.json');
  assert.equal(b.includes(Buffer.from('\r\n')), false);
  const sha=createHash('sha256').update(b).digest('hex').toUpperCase();
  assert.equal(sha,'2B93933A256EC49702BFE6200BD96409382B2C0FBD2EA4D4C21D28DDE5187112');
});
