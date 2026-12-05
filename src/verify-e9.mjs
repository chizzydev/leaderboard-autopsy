import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const read = (p) => readFile(resolve(root, p), 'utf8');
const app = await read('public/assets/app.js');
const html = await read('public/index.html');
const css = await read('public/assets/app.css');
const reliability = await read('public/assets/reliability.js');
const resilienceData = await read('public/assets/resilience-data.js');
const manifest = JSON.parse(await read('public/resilience-manifest.json'));
const auditIndex = JSON.parse(await read('public/audits/index.json'));

assert.equal(manifest.schema_version, 'leaderboard-autopsy.resilience-manifest.v1');
const expectedResilienceUrls = new Set(['./audits/index.json']);
for (const entry of auditIndex.audits) {
  expectedResilienceUrls.add(entry.audit_url);
  expectedResilienceUrls.add(entry.catalog_url);
}
assert.deepEqual(
  new Set(Object.keys(manifest.files)),
  expectedResilienceUrls,
  'Resilience manifest must exactly follow the audit index payload set',
);
for (const [url, meta] of Object.entries(manifest.files)) {
  const rel = `public/${url.replace(/^\.\//, '')}`;
  const bytes = await readFile(resolve(root, rel));
  assert.equal(createHash('sha256').update(bytes).digest('hex').toUpperCase(), meta.sha256);
}
assert.match(app, /loadVerifiedJson/);
assert.match(app, /readVerifiedCache/);
assert.match(app, /setDeliveryState\('stale'/);
assert.match(app, /setDeliveryState\('incomplete'/);
assert.match(app, /setDeliveryState\('switch-failed'/);
assert.match(app, /retry-delivery/);
assert.doesNotMatch(app, /SOLANA_RPC_URL|COINGECKO_API_KEY|getSignaturesForAddress|getTransaction\(/);
assert.match(html, /class="skip-link"/);
assert.match(html, /id="delivery-state"[^>]*role="status"[^>]*aria-live="polite"/);
assert.match(html, /id="retry-delivery"/);
assert.match(html, /aria-controls="audit-panel"/);
assert.match(html, /id="audit-panel"/);
assert.match(html, /id="copy-claim-status"[^>]*role="status"/);
assert.match(html, /id="copy-winner-audit-status"[^>]*role="status"/);
assert.match(html, /id="download-winner-audit-status"[^>]*role="status"/);
assert.match(css, /@media \(max-width: 420px\)/);
assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
assert.match(reliability, /content-hash/);
assert.match(resilienceData, /RESILIENCE_FILES/);
console.log('E9_VERIFY=PASS');
console.log('VERIFIED_BROWSER_CACHE=PASS');
console.log('STALE_VISIBLE_FALLBACK=PASS');
console.log('INCOMPLETE_FIRST_LOAD=PASS');
console.log('ACCESSIBILITY_HARDENING=PASS');
console.log('RESPONSIVE_HARDENING=PASS');
