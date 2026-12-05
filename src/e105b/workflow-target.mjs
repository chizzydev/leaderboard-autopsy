#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { assertCompletedUtcDate, entryAuditDate, newestCompletedUtcDate } from './contracts.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const requested = String(process.env.INPUT_AUDIT_DATE || '').trim();
const date = assertCompletedUtcDate(requested || newestCompletedUtcDate());
const index = JSON.parse(await fs.readFile(path.join(root, 'public', 'audits', 'index.json'), 'utf8'));
const exists = (index.audits ?? []).some((entry) => entry.kind !== 'sealed_benchmark' && entryAuditDate(entry) === date);

const lines = [
  `target_date=${date}`,
  `should_run=${exists ? 'false' : 'true'}`,
  `already_published=${exists ? 'true' : 'false'}`,
];

if (process.env.GITHUB_OUTPUT) {
  await fs.appendFile(process.env.GITHUB_OUTPUT, lines.join('\n') + '\n');
}
console.log(`TARGET_DATE=${date}`);
console.log(`ALREADY_PUBLISHED=${exists ? 'YES' : 'NO'}`);
console.log(`SHOULD_RUN=${exists ? 'NO' : 'YES'}`);
