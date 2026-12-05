#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import process from 'node:process';

const date = process.argv[2];
if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date ?? ''))) throw new Error('Usage: node verify-publication-diff.mjs YYYY-MM-DD');

const result = spawnSync('git', ['status', '--porcelain=v1', '--untracked-files=all'], { encoding: 'utf8' });
if (result.status !== 0) throw new Error(`git status failed: ${result.stderr}`);
const rows = result.stdout.split(/\r?\n/).filter(Boolean);
const paths = rows.map((line) => line.slice(3).replaceAll('\\', '/'));

const allowedExact = new Set([
  `public/audits/audit-${date}.json`,
  `public/catalog/token-metadata-${date}.json`,
  'public/audits/index.json',
  'public/resilience-manifest.json',
  'public/assets/resilience-data.js',
]);
const allowedPrefix = `data/verified-audits/${date}/`;
const unexpected = paths.filter((p) => !allowedExact.has(p) && !p.startsWith(allowedPrefix));
if (unexpected.length) throw new Error(`Unexpected living-audit repository changes:\n${unexpected.join('\n')}`);
if (!paths.includes(`public/audits/audit-${date}.json`)) throw new Error('Dated public audit is not present in Git diff.');
if (!paths.includes('public/audits/index.json')) throw new Error('Audit index did not change.');
console.log(`PUBLICATION_DIFF_FILES=${paths.length}`);
console.log('PUBLICATION_DIFF_SCOPE=PASS');
