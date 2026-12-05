#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256 } from './contracts.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const vendor = path.join(root, 'vendor', 'live-audit');
const manifest = JSON.parse(await fs.readFile(path.join(vendor, 'VENDOR-MANIFEST.json'), 'utf8'));
for (const [relative, expected] of Object.entries(manifest.files ?? {})) {
  const actual = sha256(await fs.readFile(path.join(vendor, ...relative.split('/'))));
  if (actual !== expected) throw new Error(`Vendored live worker drift: ${relative}`);
}
console.log(`LIVE_VENDOR_FILES=${Object.keys(manifest.files ?? {}).length}`);
console.log('LIVE_VENDOR_VERIFY=PASS');
