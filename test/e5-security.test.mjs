import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { redactRpcUrl, redactSecrets, secretSafeEnvSummary } from '../src/e5/redact.mjs';
import { patchRpcLogSource, dangerousRpcLogLines, dangerousRpcLogCalls } from '../src/e5/migrate-research-harness.mjs';

const root=resolve(import.meta.dirname,'..');

test('RPC URL redaction removes query credentials',()=>{
  const raw='https://mainnet.helius-rpc.com/?api-key=SECRET123';
  const safe=redactRpcUrl(raw);
  assert.equal(safe.includes('SECRET123'),false);
  assert.equal(safe.includes('SECRET123'),false);
  assert.equal(safe.includes('api-key='),true);
});

test('generic secret redaction removes explicit values',()=>{
  const out=redactSecrets('rpc=https://x.test/?api-key=ABC key=XYZ',['XYZ','ABC']);
  assert.equal(out.includes('XYZ'),false); assert.equal(out.includes('ABC'),false);
});

test('environment summary never prints CoinGecko key',()=>{
  const x=secretSafeEnvSummary({SOLANA_RPC_URL:'https://rpc.test/?key=S',COINGECKO_API_KEY:'CGSECRET'});
  assert.equal(JSON.stringify(x).includes('CGSECRET'),false);
  assert.equal(JSON.stringify(x).includes('S"'),false);
});

test('legacy R3B migration patches direct RPC logging without changing request variable',async()=>{
  const src=await readFile(resolve(root,'fixtures/e5/legacy-r3b-source.mjs'),'utf8');
  const patched=patchRpcLogSource(src);
  assert.equal(patched.patched,1);
  assert.equal(patched.text.includes("log('SOLANA_RPC_URL=[REDACTED]')"),true);
  assert.equal(patched.text.includes('export const rpcForRequests = SOLANA_RPC_URL'),true);
  assert.equal(dangerousRpcLogLines(patched.text).length,0);
});


test('already-redacted R3B source is safe even when patch count is zero',()=>{
  const src = "const SOLANA_RPC_URL=process.env.SOLANA_RPC_URL; log('SOLANA_RPC_URL=[REDACTED]'); export const rpcForRequests=SOLANA_RPC_URL;";
  const patched=patchRpcLogSource(src);
  assert.equal(patched.patched,0);
  assert.equal(dangerousRpcLogLines(patched.text).length,0);
});

test('safe R3B source with no RPC logging is not forced to mutate',()=>{
  const src = 'const SOLANA_RPC_URL=process.env.SOLANA_RPC_URL; export const rpcForRequests=SOLANA_RPC_URL;';
  const patched=patchRpcLogSource(src);
  assert.equal(patched.patched,0);
  assert.equal(patched.text,src);
  assert.equal(dangerousRpcLogLines(patched.text).length,0);
});


test('multiline RPC logger is detected even when same-line scanner cannot see it',()=>{
  const src = `const SOLANA_RPC_URL=process.env.SOLANA_RPC_URL;
log(
  \`SOLANA_RPC_URL=\${SOLANA_RPC_URL}\`
);
export const rpcForRequests=SOLANA_RPC_URL;`;
  assert.equal(dangerousRpcLogLines(src).length,0);
  assert.equal(dangerousRpcLogCalls(src).length,1);
});
