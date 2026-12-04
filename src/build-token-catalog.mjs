import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { parseCsv } from './csv.mjs';

const root = resolve(import.meta.dirname, '..');
const inventoryPath = resolve(root, 'fixtures/sealed-benchmark/discovery_identity_inventory.csv');
const auditPath = resolve(root, 'public/audits/sealed-benchmark.json');
const outPath = resolve(root, 'public/catalog/sealed-token-metadata.json');

const inventory = parseCsv(await readFile(inventoryPath, 'utf8'));
const audit = JSON.parse(await readFile(auditPath, 'utf8'));
const wanted = new Set(audit.rows.map((row) => row.pool_address));
const seen = new Set();
const tokens = [];

for (const row of inventory) {
  if (!wanted.has(row.pool_address)) continue;
  if (seen.has(row.pool_address)) throw new Error(`Duplicate pool metadata: ${row.pool_address}`);
  seen.add(row.pool_address);
  tokens.push({
    pool_address: row.pool_address,
    pool_created_at: row.pool_created_at,
    base_token_address: row.base_token_address,
    base_token_symbol: row.base_token_symbol,
    base_token_name: row.base_token_name,
    quote_token_address: row.quote_token_address,
    quote_token_symbol: row.quote_token_symbol,
    dex_id: row.dex_id,
    network_id: row.network_id,
  });
}

const missing = [...wanted].filter((pool) => !seen.has(pool));
if (missing.length) throw new Error(`Missing token metadata for ${missing.length} sealed pools; first=${missing[0]}`);
if (tokens.length !== 420) throw new Error(`Expected 420 token metadata rows; got ${tokens.length}`);

tokens.sort((a, b) => a.pool_address.localeCompare(b.pool_address));
const payload = {
  schema_version: 'leaderboard-autopsy.token-catalog.v1',
  source: 'R3A CoinGecko Megafilter identity inventory',
  audit_id: audit.audit_id,
  row_count: tokens.length,
  tokens,
};

await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, `${JSON.stringify(payload, null, 2)}\n`);
console.log(`TOKEN_CATALOG=${outPath}`);
console.log(`TOKEN_CATALOG_ROWS=${tokens.length}`);
