import { PROTOCOL_LOCK, TARGET_POOLS, sha256 } from './contracts.mjs';

const WSOL = 'So11111111111111111111111111111111111111112';

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else {
        field += c;
      }
      continue;
    }
    if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  if (!rows.length) return { headers: [], rows: [] };
  const headers = rows[0];
  return {
    headers,
    rows: rows.slice(1).filter((r) => r.length > 1 || r[0]).map((r) =>
      Object.fromEntries(headers.map((h, i) => [h, r[i] ?? '']))
    ),
  };
}

function asBool(value) {
  return String(value).toLowerCase() === 'true';
}

function assertUnique(values, label) {
  if (new Set(values).size !== values.length) throw new Error(`${label} contains duplicates.`);
}

function selectionHash(date, poolAddress) {
  return sha256(Buffer.from(`${PROTOCOL_LOCK}${date}${poolAddress}`));
}

function assertNoEffectColumns(headers) {
  const forbidden = [
    /price[_-]?(change|usd|return)/i,
    /\breturn\b/i,
    /volume/i,
    /fdv/i,
    /reserve[_-]?usd/i,
    /market[_-]?cap/i,
    /top20/i,
    /rank/i,
  ];
  for (const header of headers) {
    if (forbidden.some((re) => re.test(header))) {
      throw new Error(`Effect-bearing discovery column is forbidden: ${header}`);
    }
  }
}

export function validateCohortSelectionProof({
  handoff,
  cohortLock,
  cohortReceipt,
  discoveryBytes,
  hashOrderBytes,
  staticClassificationBytes,
}) {
  const date = handoff.audit_date_utc;
  const perDate = cohortReceipt?.per_date?.find((x) => x.date === date);
  if (!perDate) throw new Error('Cohort receipt is missing the living audit date.');
  if (perDate.target !== TARGET_POOLS || perDate.static_selected_count !== TARGET_POOLS) {
    throw new Error(`Cohort receipt target/selected must remain ${TARGET_POOLS}.`);
  }

  const discovery = parseCsv(discoveryBytes.toString('utf8'));
  const hashOrder = parseCsv(hashOrderBytes.toString('utf8'));
  const classified = parseCsv(staticClassificationBytes.toString('utf8'));

  assertNoEffectColumns(discovery.headers);

  if (discovery.rows.length !== perDate.exact_date_pool_count) {
    throw new Error('Discovery row count disagrees with cohort receipt.');
  }
  if (hashOrder.rows.length !== perDate.wsol_candidate_count) {
    throw new Error('wSOL hash-order count disagrees with cohort receipt.');
  }
  if (classified.rows.length !== perDate.considered_count) {
    throw new Error('Static-classification prefix length disagrees with cohort receipt.');
  }

  const discoveryPools = discovery.rows.map((r) => r.pool_address);
  assertUnique(discoveryPools, 'Discovery inventory');
  for (const row of discovery.rows) {
    if (row.date_utc !== date) throw new Error(`Discovery date drift: ${row.pool_address}`);
    if (!String(row.pool_created_at).startsWith(`${date}T`)) {
      throw new Error(`Discovery row escaped UTC date: ${row.pool_address}`);
    }
  }
  const discoverySet = new Set(discoveryPools);

  assertUnique(hashOrder.rows.map((r) => r.pool_address), 'wSOL hash order');
  let previousHash = null;
  for (let i = 0; i < hashOrder.rows.length; i++) {
    const row = hashOrder.rows[i];
    const ordinal = Number(row.hash_ordinal);
    if (ordinal !== i + 1) throw new Error(`Hash-order ordinal gap at ${i + 1}.`);
    if (row.date_utc !== date) throw new Error(`Hash-order date drift: ${row.pool_address}`);
    if (!discoverySet.has(row.pool_address)) throw new Error(`Hash-order pool absent from discovery: ${row.pool_address}`);
    if (row.quote_token_address !== WSOL) throw new Error(`Hash-order row is not wSOL: ${row.pool_address}`);
    const expected = selectionHash(date, row.pool_address);
    if (row.selection_hash !== expected) throw new Error(`Hash-order selection hash mismatch: ${row.pool_address}`);
    if (previousHash && row.selection_hash < previousHash) throw new Error('Hash-order rows are not ascending.');
    previousHash = row.selection_hash;
  }

  assertUnique(classified.rows.map((r) => r.pool_address), 'Static classification');
  const eligible = [];
  for (let i = 0; i < classified.rows.length; i++) {
    const row = classified.rows[i];
    const ordinal = Number(row.hash_ordinal);
    if (ordinal !== i + 1) throw new Error(`Static-classification ordinal gap at ${i + 1}.`);
    const ordered = hashOrder.rows[i];
    if (!ordered) throw new Error('Static classification exceeds hash-order population.');
    if (row.pool_address !== ordered.pool_address || row.selection_hash !== ordered.selection_hash) {
      throw new Error(`Static classification is not the exact consumed hash prefix at ordinal ${ordinal}.`);
    }
    const expected = selectionHash(date, row.pool_address);
    if (row.selection_hash !== expected) throw new Error(`Static-classification selection hash mismatch: ${row.pool_address}`);
    if (asBool(row.static_eligible)) eligible.push(row);
  }

  if (eligible.length !== TARGET_POOLS) {
    throw new Error(`Consumed static prefix must end exactly at eligible pool ${TARGET_POOLS}; got ${eligible.length}.`);
  }
  if (!asBool(classified.rows.at(-1)?.static_eligible)) {
    throw new Error('Consumed prefix did not stop on the target eligible pool.');
  }

  const members = cohortLock.members ?? [];
  if (members.length !== TARGET_POOLS) throw new Error(`Cohort lock must contain ${TARGET_POOLS} members.`);
  for (let i = 0; i < TARGET_POOLS; i++) {
    const proof = eligible[i];
    const member = members[i];
    for (const field of [
      'pool_address',
      'selection_hash',
      'base_token_address',
      'quote_token_address',
      'native_base_mint',
      'native_quote_mint',
      'native_config',
      'native_creator',
      'migration_quote_threshold_raw',
      'migration_quote_threshold_sol',
      'economic_config_signature',
    ]) {
      if (String(proof[field] ?? '') !== String(member[field] ?? '')) {
        throw new Error(`Selected cohort member disagrees with effect-blind classification: ordinal=${i + 1} field=${field}`);
      }
    }
    if (Number(proof.transfer_fee_bps) !== Number(member.transfer_fee_bps)) {
      throw new Error(`Selected transfer-fee drift at ordinal ${i + 1}.`);
    }
    if (Number(proof.token_type) !== Number(member.token_type)) {
      throw new Error(`Selected token-type drift at ordinal ${i + 1}.`);
    }
  }

  return {
    exactDatePools: discovery.rows.length,
    wsolCandidates: hashOrder.rows.length,
    considered: classified.rows.length,
    selected: eligible.length,
    consumedThroughHash: classified.rows.at(-1)?.selection_hash ?? null,
  };
}
