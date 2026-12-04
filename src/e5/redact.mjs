const SECRET_QUERY_KEYS = /(?:api[-_]?key|apikey|token|secret|auth|authorization|key)$/i;

function safeUrl(raw) {
  try {
    const u = new URL(raw);
    u.username = '';
    u.password = '';
    for (const key of [...u.searchParams.keys()]) {
      if (SECRET_QUERY_KEYS.test(key)) u.searchParams.set(key, '[REDACTED]');
    }
    if ([...u.searchParams.keys()].length) {
      for (const key of [...u.searchParams.keys()]) {
        if (!SECRET_QUERY_KEYS.test(key)) u.searchParams.set(key, '[REDACTED]');
      }
    }
    u.hash = '';
    return u.toString();
  } catch {
    return '[REDACTED]';
  }
}

export function redactRpcUrl(value) {
  if (!value) return '[UNSET]';
  return safeUrl(value);
}

export function redactSecrets(text, explicitSecrets = []) {
  let out = String(text ?? '');
  const secrets = explicitSecrets.filter(Boolean).map(String).sort((a,b) => b.length-a.length);
  for (const secret of secrets) out = out.split(secret).join('[REDACTED]');
  out = out.replace(/https?:\/\/[^\s"'`]+/g, m => safeUrl(m));
  out = out.replace(/(x-cg-(?:pro-)?api-key\s*[:=]\s*)([^\s,;]+)/ig, '$1[REDACTED]');
  out = out.replace(/(SOLANA_RPC_URL\s*[:=]\s*)([^\s,;]+)/ig, '$1[REDACTED]');
  out = out.replace(/(COINGECKO_API_KEY\s*[:=]\s*)([^\s,;]+)/ig, '$1[REDACTED]');
  return out;
}

export function secretSafeEnvSummary(env = process.env) {
  return {
    SOLANA_RPC_URL: env.SOLANA_RPC_URL ? redactRpcUrl(env.SOLANA_RPC_URL) : '[UNSET]',
    COINGECKO_API_KEY: env.COINGECKO_API_KEY ? '[SET]' : '[UNSET]'
  };
}
