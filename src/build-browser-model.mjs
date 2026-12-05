import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const copies = [
  ['src/audit-meta.js', 'public/assets/audit-meta.js'],
  ['src/ui-model.mjs', 'public/assets/ui-model.js'],
];
for (const [sourceRelative, targetRelative] of copies) {
  const source = resolve(root, sourceRelative);
  const target = resolve(root, targetRelative);
  const bytes = await readFile(source);
  await writeFile(target, bytes);
  console.log(`BROWSER_MODEL=${target}`);
  console.log(`BROWSER_MODEL_BYTES=${bytes.length}`);
}
