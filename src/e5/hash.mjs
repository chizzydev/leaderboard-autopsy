import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

export function sha256Text(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex').toUpperCase();
}

export async function sha256File(path) {
  const buf = await readFile(path);
  return createHash('sha256').update(buf).digest('hex').toUpperCase();
}

export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export function sha256Canonical(value) {
  return sha256Text(canonicalJson(value));
}
