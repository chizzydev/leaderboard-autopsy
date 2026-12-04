import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const source = resolve(root, 'src/ui-model.mjs');
const target = resolve(root, 'public/assets/ui-model.js');
const bytes = await readFile(source);
await writeFile(target, bytes);
console.log(`BROWSER_MODEL=${target}`);
console.log(`BROWSER_MODEL_BYTES=${bytes.length}`);
