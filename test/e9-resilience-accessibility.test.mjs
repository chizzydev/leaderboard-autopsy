import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  E9_CACHE_SCHEMA,
  cacheAgeLabel,
  cacheKey,
  deliveryState,
  makeCacheRecord,
  sha256Hex,
  validateCacheRecord,
} from '../public/assets/reliability.js';

const root = resolve(import.meta.dirname, '..');
const read = (p) => readFile(resolve(root, p), 'utf8');

const sampleText = '{"hello":"world"}\n';
const sampleHash = createHash('sha256').update(sampleText).digest('hex').toUpperCase();

test('E9 cache schema and keys are revision-scoped', () => {
  assert.equal(E9_CACHE_SCHEMA, 'leaderboard-autopsy.e9-cache.v1');
  assert.equal(cacheKey('audit', 'fresh'), 'leaderboard-autopsy:e9:audit:fresh');
});

test('browser SHA-256 helper matches Node SHA-256', async () => {
  assert.equal(await sha256Hex(sampleText), sampleHash);
});

test('verified cache record round-trips exact bytes', async () => {
  const record = makeCacheRecord({ kind: 'audit', id: 'fresh', text: sampleText, sha256: sampleHash, savedAt: Date.now() - 1000 });
  const result = await validateCacheRecord(record, { kind: 'audit', id: 'fresh', expectedSha256: sampleHash });
  assert.equal(result.ok, true);
});

test('cache validation rejects schema drift', async () => {
  const record = makeCacheRecord({ kind: 'audit', id: 'fresh', text: sampleText, sha256: sampleHash });
  record.schema = 'old';
  assert.equal((await validateCacheRecord(record, { kind: 'audit', id: 'fresh', expectedSha256: sampleHash })).reason, 'schema');
});

test('cache validation rejects tampered bytes', async () => {
  const record = makeCacheRecord({ kind: 'audit', id: 'fresh', text: sampleText, sha256: sampleHash });
  record.text = '{"hello":"tampered"}\n';
  assert.equal((await validateCacheRecord(record, { kind: 'audit', id: 'fresh', expectedSha256: sampleHash })).reason, 'content-hash');
});

test('cache validation rejects an unexpected governed hash', async () => {
  const record = makeCacheRecord({ kind: 'audit', id: 'fresh', text: sampleText, sha256: sampleHash });
  const other = 'A'.repeat(64);
  assert.equal((await validateCacheRecord(record, { kind: 'audit', id: 'fresh', expectedSha256: other })).reason, 'expected-hash');
});

test('cache age is explained in plain English', () => {
  assert.equal(cacheAgeLabel(30_000), 'saved less than a minute ago');
  assert.equal(cacheAgeLabel(3_600_000), 'saved 1 hour ago');
  assert.equal(cacheAgeLabel(172_800_000), 'saved 2 days ago');
});

test('STALE state explicitly says a cached verified copy is being shown', () => {
  const state = deliveryState('stale', 'saved 2 minutes ago');
  assert.equal(state.retry, true);
  assert.match(state.headline, /showing the last verified copy/i);
});

test('INCOMPLETE state never pretends an audit loaded', () => {
  const state = deliveryState('incomplete', 'network unavailable');
  assert.match(state.headline, /could not be verified/i);
  assert.equal(state.retry, true);
});

test('failed audit switch preserves current verified audit in copy', () => {
  const state = deliveryState('switch-failed', 'network unavailable');
  assert.match(state.headline, /current verified audit is unchanged/i);
});

test('resilience manifest covers every browser data payload named by the living audit index', async () => {
  const manifest = JSON.parse(await read('public/resilience-manifest.json'));
  const index = JSON.parse(await read('public/audits/index.json'));
  const expected = new Set(['./audits/index.json']);
  for (const entry of index.audits) {
    expected.add(entry.audit_url);
    expected.add(entry.catalog_url);
  }
  assert.deepEqual(Object.keys(manifest.files).sort(), [...expected].sort());
});

test('resilience manifest hashes match exact payload bytes', async () => {
  const manifest = JSON.parse(await read('public/resilience-manifest.json'));
  for (const [url, meta] of Object.entries(manifest.files)) {
    const bytes = await readFile(resolve(root, 'public', url.replace(/^\.\//, '')));
    assert.equal(createHash('sha256').update(bytes).digest('hex').toUpperCase(), meta.sha256);
  }
});

test('HTML exposes visible delivery recovery and skip navigation', async () => {
  const html = await read('public/index.html');
  assert.match(html, /class="skip-link"/);
  assert.match(html, /id="delivery-state"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="retry-delivery"/);
});

test('audit tabs expose keyboard tab semantics and controlled panel', async () => {
  const html = await read('public/index.html');
  assert.match(html, /aria-controls="audit-panel"/);
  assert.match(html, /id="audit-panel"/);
  const app = await read('public/assets/app.js');
  assert.match(app, /ArrowRight|ArrowLeft/);
  assert.match(app, /Home|End/);
});

test('copy and save feedback are announced to assistive tech', async () => {
  const html = await read('public/index.html');
  assert.match(html, /id="copy-claim-status"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="copy-winner-audit-status"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /id="download-winner-audit-status"[^>]*role="status"[^>]*aria-live="polite"/);
});

test('responsive and reduced-motion hardening remain explicit', async () => {
  const css = await read('public/assets/app.css');
  assert.match(css, /@media \(max-width: 420px\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /overflow-wrap: anywhere/);
});
