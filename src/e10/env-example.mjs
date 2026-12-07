export function sanitizedEnvExample(text) {
  const allowed = new Set(['COINGECKO_API_KEY=', 'SOLANA_RPC_URL=', 'LIVING_AUDIT_ENABLED=false']);
  return text.split(/\r?\n/).every(line => !line.trim() || line.trim().startsWith('#') || allowed.has(line.trim()));
}
