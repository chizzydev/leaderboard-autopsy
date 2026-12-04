const ORDER = ['NEW','DISCOVERED','SELECTED','ACQUIRING','ACQUIRED','DECODED','SEALED','PUBLISHED'];
const ALLOWED = new Map(ORDER.map((v,i) => [v, new Set([ORDER[i+1], 'INCOMPLETE'].filter(Boolean))]));
ALLOWED.set('INCOMPLETE', new Set(['DISCOVERED','SELECTED','ACQUIRING','ACQUIRED','DECODED','SEALED']));
ALLOWED.set('PUBLISHED', new Set());
ALLOWED.set('SEALED', new Set(['PUBLISHED']));

export function canTransition(from, to) {
  return Boolean(ALLOWED.get(from)?.has(to));
}

export function transition(state, to, details = {}) {
  const from = state?.status ?? 'NEW';
  if (!canTransition(from, to)) throw new Error(`illegal E5 transition ${from} -> ${to}`);
  return {
    ...(state || {}),
    status: to,
    ...details,
    history: [...(state?.history || []), { from, to }]
  };
}

export function publicFreshnessFromState(status) {
  if (status === 'SEALED' || status === 'PUBLISHED') return 'FRESH';
  if (status === 'INCOMPLETE') return 'INCOMPLETE';
  return 'INCOMPLETE';
}
