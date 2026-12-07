import { auditArtifactFile, auditDateUtc, auditFileToken, auditScopeLabel, auditScopePhrase, formatAuditDateRange, isLockedBenchmark } from './audit-meta.js';
const VIEW_META = Object.freeze({
  market: {
    label: 'Price',
    eyebrow: 'WHAT COINGECKO SHOWED',
    title: 'Price winners',
    source: 'CoinGecko trade prices',
    metricLabel: 'Price change',
    metricNote: 'Price change is measured from CoinGecko trades in the first 30 seconds.',
  },
  capital: {
    label: 'SOL in curve',
    eyebrow: 'HOW MUCH SOL WAS STILL IN THE CURVE',
    title: 'SOL-in-curve winners',
    source: 'Solana + Meteora launch-curve state',
    metricLabel: 'SOL in curve',
    metricNote: 'This is the SOL still held in the launch curve at the 30-second mark. It is not total money spent.',
  },
  chain: {
    label: 'Solana check',
    eyebrow: 'CHECKING THE PRICE RANKING ON SOLANA',
    title: 'Solana price winners',
    source: 'Solana + Meteora price state',
    metricLabel: 'Solana price change',
    metricNote: 'This is a ranking check, not a percentage check. We use Solana’s own price state to see whether the same launches still appear near the top.',
  },
  mechanism: {
    label: 'Why',
    eyebrow: 'WHY DID THE LISTS SPLIT?',
    title: 'The rankings split when launch setups differed',
    source: 'Comparing launches that used the same setup with launches that used different setups',
    metricLabel: '',
    metricNote: 'We ask a simple question: when two launches are ranked by price and by SOL in the curve, do they stay in the same order?',
  },
});


export function populationScope(audit, horizon = 30) {
  const selected = Number(audit.cohort.sealed_pools);
  const active = horizon === 30 ? audit.rows.filter(r => r.active).length : Number(audit.overall[String(horizon)].B_vs_C.n);
  const observable = horizon === 30 ? audit.rows.filter(r => r.active && r.market_observable).length : Number(audit.overall[String(horizon)].A_vs_C.n);
  return { selected, active, observable, graduated: selected - active, unavailable: active - observable,
    label: `${selected} selected; ${selected-active} graduated by 30s; ${active} ungraduated; ${observable} market-observable (${active-observable} further pools lack a usable price comparison). Board numbers are positions within the market-observable sample. Native SOL and price ranks use all ${active} ungraduated pools at 30s.` };
}

export function evidenceUrl(audit) {
  const file = auditArtifactFile(audit);
  return `https://leaderboard-autopsy-production.up.railway.app/audits/${file}`;
}

export function proofUrl(audit, poolAddress = null) {
  const params = new URLSearchParams({ audit: audit.audit_id });
  if (poolAddress) params.set('pool', poolAddress);
  return `./proof.html?${params}`;
}

// Top-20 membership uses one common sample; individual native ranks use all
// ungraduated pools. Keep these two statements separate in every consumer.
export function buildClaimCheck(audit, catalog, poolAddress = null) {
  const candidates = top20For(audit, 'market');
  const selected = poolAddress ?? audit.hero_cases?.demotion?.pool_address ?? candidates[0];
  if (!candidates.includes(selected)) throw new Error('Claim Check requires a price Top 20 launch');
  const launch = buildTokenAutopsy(audit, catalog, selected);
  return {
    launch,
    candidates: candidates.map(pool => buildTokenAutopsy(audit, catalog, pool)),
    changed: changedCount(audit, 'market', 'capital'),
    reserveOverlap: overlapCount(audit, 'market', 'capital'),
    priceOverlap: overlapCount(audit, 'market', 'chain'),
    population: populationScope(audit),
    sentence: `In ${auditScopePhrase(audit)}, ${launch.symbol} ranked ${launch.price.rankLabel} by CoinGecko price change, but ${launch.capital.rankLabel} by SOL left in its Meteora curve after 30 seconds.`,
    proofUrl: proofUrl(audit, selected),
  };
}

export function auditContext(audit, indexEntry = null) {
  const locked = isLockedBenchmark(audit);
  const historical = !locked && indexEntry?.kind === 'verified_audit';
  const fresh = !locked && !historical;
  const completed = !locked;
  const pools = Number(audit?.cohort?.sealed_pools ?? 0);
  const dates = audit?.cohort?.dates_utc ?? [];
  const dateLabel = formatAuditDateRange(audit);
  const shortDateLabel = formatAuditDateRange(audit, { year: false });
  return {
    fresh,
    historical,
    completed,
    locked,
    badgeLabel: locked ? 'Locked benchmark' : historical ? 'Verified audit' : 'Fresh audit',
    badgeTone: locked || historical ? 'sealed' : 'fresh',
    dateLabel,
    shortDateLabel,
    heroProof: locked
      ? `${pools} launches. Rules locked before results.`
      : historical
        ? `${pools} launches. Same locked method. Previously verified day.`
        : `${pools} launches. Same locked method. New completed day.`,
    noteLabel: locked ? 'LOCKED TEST SET' : historical ? 'VERIFIED AUDIT' : 'FRESH AUDIT',
    noteStrong: locked
      ? `${pools} launches. Rules locked before results.`
      : `${dateLabel}. ${pools} launches. Evidence sealed before publication.`,
    noteText: locked
      ? 'We chose the launches and locked the rules before calculating any winner rankings.'
      : 'We selected the launches before calculating the rankings, then sealed the Solana and CoinGecko evidence before analysis.',
    marketKicker: locked
      ? 'LOCKED TEST SET'
      : `${historical ? 'VERIFIED AUDIT' : 'FRESH AUDIT'} · ${dateLabel.toUpperCase()}`,
    scopeText: locked
      ? `${populationScope(audit).label} Locked Meteora test set; not a trading signal`
      : `${populationScope(audit).label} ${dateLabel}; not a trading signal`,
    evidenceTitle: locked
      ? 'The rules were locked before the results.'
      : historical
        ? 'A completed day, verified from sealed evidence.'
        : 'A new completed day, sealed before the result.',
    evidenceBody: locked
      ? 'We chose the 420 launches and locked the timing and analysis rules before calculating any winner rankings. The full technical proof, hashes and method are available in the repository.'
      : `This ${shortDateLabel} audit reused the locked selection rules and exact analysis math. The cohort, evidence and result were sealed in order before this result was approved for the product.`,
    dates,
    auditDateUtc: auditDateUtc(audit),
    fileToken: auditFileToken(audit),
  };
}

export function buildReplicationNote(audit, auditIndex) {
  if (isLockedBenchmark(audit)) return null;
  const ctx = auditContext(audit);
  const currentChanged = changedCount(audit, 'market', 'capital');
  const benchmarkChanged = Number(auditIndex?.reference_benchmark?.market_to_capital_changed_count);
  if (!Number.isFinite(benchmarkChanged)) {
    return {
      eyebrow: 'NEW DAY CHECK',
      strong: 'The locked benchmark remains separate from this completed audit.',
      text: `Same locked analysis math, separate cohort. The ${ctx.shortDateLabel} audit does not replace the benchmark.`,
    };
  }
  const repeated = currentChanged === benchmarkChanged;
  return {
    eyebrow: 'NEW DAY CHECK',
    strong: `The original locked test set also changed ${benchmarkChanged} of 20.`,
    text: repeated
      ? `Same locked analysis math, separate cohort. The ${ctx.shortDateLabel} audit repeated the headline result without replacing the benchmark.`
      : `Same locked analysis math, separate cohort. The ${ctx.shortDateLabel} audit changed ${currentChanged} of 20 while the benchmark changed ${benchmarkChanged} of 20.`,
  };
}

function pct(value) {
  if (value == null || Number.isNaN(Number(value))) return '—';
  const n = Number(value) * 100;
  const abs = Math.abs(n);
  const digits = abs >= 1000 ? 0 : abs >= 100 ? 1 : 2;
  return `${n >= 0 ? '+' : ''}${n.toFixed(digits)}%`;
}

function ratePct(value, digits = 2) {
  if (value == null || Number.isNaN(Number(value))) return '—';
  return `${(Number(value) * 100).toFixed(digits)}%`;
}

function sol(value) {
  if (value == null || Number.isNaN(Number(value))) return '—';
  const n = Number(value);
  const digits = n >= 100 ? 1 : n >= 10 ? 2 : 3;
  return `${n.toFixed(digits)} SOL`;
}

function compactAddress(value, lead = 5, tail = 4) {
  const s = String(value ?? '');
  if (s.length <= lead + tail + 1) return s;
  return `${s.slice(0, lead)}…${s.slice(-tail)}`;
}

function cleanText(value, fallback = 'Unnamed launch') {
  const s = String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return s || fallback;
}

function rankFor(row, view) {
  if (view === 'market') return row.market_rank;
  if (view === 'chain') return row.chain_rank;
  return row.capital_rank;
}

function metricFor(row, view) {
  if (view === 'market') return pct(row.market_return);
  if (view === 'chain') return pct(row.chain_return);
  return sol(row.retained_sol);
}

export function top20For(audit, view) {
  const key = `${view}_top20`;
  if (!(key in audit.leaderboards)) throw new Error(`Missing leaderboard: ${key}`);
  return audit.leaderboards[key];
}

export function overlapCount(audit, leftView, rightView) {
  const left = new Set(top20For(audit, leftView));
  return top20For(audit, rightView).filter((address) => left.has(address)).length;
}

export function changedCount(audit, leftView, rightView) {
  return 20 - overlapCount(audit, leftView, rightView);
}

export function overlapPositions(audit, rightView) {
  const right = new Set(top20For(audit, rightView));
  return top20For(audit, 'market').map((poolAddress, index) => ({
    marketRank: index + 1,
    poolAddress,
    survives: right.has(poolAddress),
  }));
}

function rowContext(row, token) {
  return {
    poolAddress: row.pool_address,
    symbol: cleanText(token.base_token_symbol, compactAddress(token.base_token_address ?? row.pool_address)),
    name: cleanText(token.base_token_name, 'Unnamed launch'),
    baseMint: token.base_token_address ?? null,
    createdAt: token.pool_created_at ?? null,
    marketRank: row.market_rank,
    chainRank: row.chain_rank,
    capitalRank: row.capital_rank,
    retainedSol: sol(row.retained_sol),
    retainedSolRaw: Number(row.retained_sol),
    marketReturn: pct(row.market_return),
    chainReturn: pct(row.chain_return),
    marketTop20: row.market_rank != null && row.market_rank <= 20,
    chainTop20: row.chain_rank != null && row.chain_rank <= 20,
    capitalTop20: row.capital_rank != null && row.capital_rank <= 20,
    config: row.economic_config_signature,
    tokenType: row.token_type,
    nativeSwaps: row.native_swaps,
    visibleTrades: row.visible_trades,
    visibleSignatures: row.visible_signatures,
    uniqueVisibleTraders: row.unique_visible_traders,
    observationDivergent: Boolean(row.observation_divergent),
  };
}


function rankLabel(value) {
  return value == null ? '—' : `#${value}`;
}

function tokenStandardLabel(tokenType) {
  return String(tokenType) === '1' ? 'Token-2022' : 'SPL token';
}

function autopsySummary(context) {
  if (context.marketRank == null || context.capitalRank == null) {
    return 'This launch does not have a complete 30-second comparison in this audit.';
  }
  if (context.marketTop20 && !context.capitalTop20) {
    return `Price put ${context.symbol} in the Top 20. SOL in curve put it at ${rankLabel(context.capitalRank)}.`;
  }
  if (!context.marketTop20 && context.capitalTop20) {
    return `Price kept ${context.symbol} outside the Top 20. SOL in curve put it at ${rankLabel(context.capitalRank)}.`;
  }
  if (context.marketTop20 && context.capitalTop20) {
    return `${context.symbol} stays in the Top 20 on both the price and SOL-in-curve lists.`;
  }
  return `${context.symbol} ranks ${rankLabel(context.marketRank)} by price and ${rankLabel(context.capitalRank)} by SOL in curve.`;
}

function supportedClaim(audit, context) {
  const scope = auditScopePhrase(audit);
  const caution=context.observationDivergent?'Market-vs-chain observation flag: interpret this comparison with extra caution. ':'';
  const launchProof = `https://leaderboard-autopsy-production.up.railway.app/${proofUrl(audit, context.poolAddress).slice(2)}`;
  return `In ${scope}, ${context.symbol} ranked ${rankLabel(context.marketRank)} by CoinGecko price change, ${rankLabel(context.capitalRank)} by SOL in its Meteora launch curve after 30 seconds, and ${rankLabel(context.chainRank)} by Solana-native price change. Pool: ${context.poolAddress}. ${populationScope(audit).label} ${caution}SOL in curve is a reserve stock, not demand or profit; not a trading signal. Verify this launch: ${launchProof}. Evidence: ${evidenceUrl(audit)}. Powered by CoinGecko API: https://www.coingecko.com/en/api/. Native state: Solana + Meteora.`;
}

export function buildTokenAutopsy(audit, catalog, poolAddress) {
  const row = audit.rows.find((item) => item.pool_address === poolAddress);
  if (!row) throw new Error(`Token autopsy pool missing from audit rows: ${poolAddress}`);
  const token = (catalog?.tokens ?? []).find((item) => item.pool_address === poolAddress) ?? {};
  const context = rowContext(row, token);
  const setupGroupSize = audit.rows.filter((item) => item.economic_config_signature === row.economic_config_signature).length;
  const observationNote = row.observation_divergent
    ? 'This launch has a market-vs-chain observation flag, so its CoinGecko comparison deserves extra caution.'
    : 'No market-vs-chain observation difference was flagged for this launch in this audit.';
  return {
    ...context,
    dateUtc: row.date_utc ?? null,
    active: Boolean(row.active),
    marketObservable: Boolean(row.market_observable),
    observationDivergent: Boolean(row.observation_divergent),
    setupGroupSize,
    tokenStandard: tokenStandardLabel(row.token_type),
    summary: autopsySummary(context),
    price: {
      rankLabel: rankLabel(context.marketRank),
      metric: context.marketReturn,
      label: 'CoinGecko price change',
    },
    capital: {
      rankLabel: rankLabel(context.capitalRank),
      metric: context.retainedSol,
      label: 'SOL in curve after 30s',
    },
    chain: {
      rankLabel: rankLabel(context.chainRank),
      metric: context.chainReturn,
      label: 'Solana-native price change',
    },
    observationNote,
    supportedClaim: supportedClaim(audit, context),
    claimBoundary: 'This supports a scoped audit statement. It does not prove total demand, manipulation, that CoinGecko was wrong, or what the token will do next.',
    technical: {
      poolAddress: row.pool_address,
      baseMint: token.base_token_address ?? row.base_token_address ?? null,
      setupId: row.economic_config_signature,
      dateUtc: row.date_utc ?? null,
    },
  };
}


function winnerAuditTakeaway(context) {
  if (context.marketTop20 && !context.capitalTop20 && context.chainTop20) {
    return `Both price measures put this launch in their Top 20. SOL left in curve ranked it #${context.capitalRank}.`;
  }
  if (!context.marketTop20 && context.capitalTop20) {
    return 'Price left this launch outside the Top 20. SOL in curve moved it into the Top 20.';
  }
  if (context.marketTop20 && context.capitalTop20) {
    return 'This launch stayed in the Top 20 on both the price and SOL-in-curve lists.';
  }
  return 'The same launch lands in a different place depending on what the leaderboard ranks.';
}

function safeFileToken(value) {
  return cleanText(value, 'launch').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 42) || 'launch';
}

export function buildWinnerAudit(audit, catalog, poolAddress, indexEntry = null) {
  const autopsy = buildTokenAutopsy(audit, catalog, poolAddress);
  const ctx = auditContext(audit, indexEntry);
  const mechanism = audit.mechanism?.['30'];
  if (!mechanism) throw new Error('Winner Audit requires the 30-second mechanism result.');
  const changed = changedCount(audit, 'market', 'capital');
  const chainOverlap = overlapCount(audit, 'market', 'chain');
  const scope = auditScopePhrase(audit, { includeArticle: false });
  const scopeLabel = auditScopeLabel(audit, indexEntry);
  const shareText = `Leaderboard Autopsy — ${scope}: ${autopsy.symbol} ranked ${autopsy.price.rankLabel} by CoinGecko price change, ${autopsy.capital.rankLabel} by SOL in its Meteora launch curve after 30 seconds, and ${autopsy.chain.rankLabel} by Solana-native price change. In the same audit, ${changed} of 20 price winners changed when ranked by SOL in curve. Scoped audit result; not a trading signal.`;
  return {
    ...autopsy,
    kind: 'winner_audit',
    scope,
    scopeLabel,
    takeaway: winnerAuditTakeaway(autopsy),
    changedCount: changed,
    changedLabel: `${changed} of 20`,
    chainOverlap,
    chainOverlapLabel: `${chainOverlap} of 20`,
    sameSetupLabel: ratePct(mechanism.within_config_inversion_rate, 0),
    sameSetupPairs: Number(mechanism.within_config_pairs),
    differentSetupLabel: ratePct(mechanism.cross_config_inversion_rate, 2),
    differentSetupPairs: Number(mechanism.cross_config_pairs),
    shareText: autopsy.supportedClaim + ` In the same market-observable sample, ${changed} of 20 price winners changed when ranked by SOL left in curve.`,
    population: populationScope(audit),
    evidenceUrl: evidenceUrl(audit),
    proofUrl: `https://leaderboard-autopsy-production.up.railway.app/${proofUrl(audit, poolAddress).slice(2)}`,
    fileName: `leaderboard-autopsy-${safeFileToken(autopsy.symbol)}-${ctx.fileToken}.svg`,
    proof: {
      cohort: audit.methodology?.cohort_lock_sha256 ?? '',
      evidence: audit.methodology?.evidence_lock_sha256 ?? '',
      result: audit.methodology?.result_lock_sha256 ?? '',
    },
    attribution: 'Price: CoinGecko API · SOL in curve + Solana check: Solana + Meteora',
    boundary: `${autopsy.observationDivergent?'Observation flagged; use extra caution. ':''}Scoped completed-audit result. Not a trading signal or prediction.`,
  };
}

function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function shortHash(value) {
  const s = String(value ?? '');
  if (!s) return '—';
  return s.length <= 18 ? s : `${s.slice(0, 10)}…${s.slice(-8)}`;
}

export function winnerAuditSvg(card) {
  const e = escapeXml;
  const text = (x,y,value,size=18,color='#68695f',family='Arial, sans-serif') =>
    `<text x="${x}" y="${y}" fill="${color}" font-family="${family}" font-size="${size}">${e(value)}</text>`;
  const ranks=[['COINGECKO PRICE',card.price.rankLabel,'#1d6b4d',`${card.population.observable} market-observable`],['SOLANA PRICE',card.chain.rankLabel,'#6546a5',`${card.population.active} ungraduated`],['SOL LEFT IN CURVE',card.capital.rankLabel,'#9b5d16',`${card.population.active} ungraduated`]];
  const headline=`Price ${card.price.rankLabel}. SOL left ${card.capital.rankLabel}.`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="740" viewBox="0 0 1200 740" role="img" aria-label="Leaderboard Autopsy Winner Audit for ${e(card.symbol)}">
  <title>${e(card.symbol)} · ${e(headline)}</title>
  <desc>${e(card.supportedClaim)}</desc>
  <rect width="1200" height="740" rx="28" fill="#f4f1e9"/>
  <rect x="28" y="28" width="1144" height="684" rx="22" fill="#fbfaf6" stroke="#d8d4c9"/>
  ${text(64,72,'LEADERBOARD AUTOPSY / WINNER AUDIT',16)}
  <text x="1136" y="72" text-anchor="end" fill="#68695f" font-family="Arial" font-size="15">${e(card.scopeLabel)}</text>
  ${text(64,130,card.symbol,Math.max(26,Math.min(48,1050/(Math.max(1,card.symbol.length)*.7))))}
  ${text(64,163,card.name.length>100?card.name.slice(0,97)+'…':card.name,17)}
  ${ranks.map(([label,rank,color,pop],i)=>{
    const x=64+i*360;
    return `<rect x="${x}" y="190" width="342" height="156" rx="14" fill="#f4f1e9" stroke="#d8d4c9"/>`+text(x+20,224,label,15,color)+text(x+20,293,rank,64,color,'Georgia, serif')+text(x+20,326,pop,15);
  }).join('')}
  ${text(64,398,headline,38,'#161813','Georgia, serif')}
  ${text(64,433,`${card.capital.metric} left in the curve · 30 seconds after launch`,20)}
  <line x1="64" y1="458" x2="1136" y2="458" stroke="#d8d4c9"/>
  ${text(64,489,`${card.changedCount}/20 price winners leave the reserve Top 20. ${card.chainOverlap}/20 stay in the native price Top 20.`,21,'#161813')}
  ${text(64,515,'Top 20 membership comparisons use the same '+card.population.observable+' market-observable, ungraduated launches.',16)}
  ${text(64,550,'Pool: '+card.poolAddress,17,'#161813')}
  <a href="${e(card.proofUrl)}">${text(64,582,'Verify this launch: leaderboard-autopsy-production.up.railway.app/proof.html',16,'#1d6b4d')}</a>
  <a href="${e(card.evidenceUrl)}">${text(64,609,card.evidenceUrl,14,'#1d6b4d')}</a>
  <a href="https://www.coingecko.com/en/api/">${text(64,641,'Powered by CoinGecko API · Native state: Solana + Meteora',16,'#1d6b4d')}</a>
  ${text(64,668,(card.observationDivergent?'Observation flagged. ':'')+'Reserve stock, not demand, profit or future quality. Not a trading signal or prediction.',15,'#9f3828')}
  ${text(64,693,`Cohort ${shortHash(card.proof.cohort)} · Evidence ${shortHash(card.proof.evidence)} · Result ${shortHash(card.proof.result)}`,11)}
</svg>`;
}

export function buildLeaderboard(audit, catalog, view) {
  if (!VIEW_META[view] || view === 'mechanism') throw new Error(`Unknown leaderboard view: ${view}`);
  const rowByPool = new Map(audit.rows.map((row) => [row.pool_address, row]));
  const metaByPool = new Map((catalog?.tokens ?? []).map((row) => [row.pool_address, row]));

  return top20For(audit, view).map((poolAddress, index) => {
    const row = rowByPool.get(poolAddress);
    if (!row) throw new Error(`Leaderboard pool missing from audit rows: ${poolAddress}`);
    const token = metaByPool.get(poolAddress) ?? {};
    return {
      ...rowContext(row, token),
      rank: index + 1,
      nativeRank: rankFor(row, view),
      metric: metricFor(row, view),
    };
  });
}

export function buildCapitalAutopsy(audit, catalog) {
  const rowByPool = new Map(audit.rows.map((row) => [row.pool_address, row]));
  const metaByPool = new Map((catalog?.tokens ?? []).map((row) => [row.pool_address, row]));
  return top20For(audit, 'market').map((poolAddress, index) => {
    const row = rowByPool.get(poolAddress);
    if (!row) throw new Error(`Market pool missing from audit rows: ${poolAddress}`);
    const token = metaByPool.get(poolAddress) ?? {};
    const survives = row.capital_rank != null && row.capital_rank <= 20;
    return {
      ...rowContext(row, token),
      rank: index + 1,
      marketPosition: index + 1,
      targetRank: row.capital_rank,
      targetRankLabel: row.capital_rank == null ? '—' : `#${row.capital_rank}`,
      status: survives ? 'STAYS TOP 20' : 'OUT OF TOP 20',
      survives,
      metric: sol(row.retained_sol),
    };
  });
}

function buildHeroCase(audit, catalog, kind) {
  const chosen = audit.hero_cases?.[kind];
  if (!chosen) return null;
  const row = audit.rows.find((item) => item.pool_address === chosen.pool_address);
  if (!row) throw new Error(`Hero case missing from audit rows: ${chosen.pool_address}`);
  const token = (catalog?.tokens ?? []).find((item) => item.pool_address === chosen.pool_address) ?? {};
  const context = rowContext(row, token);
  return {
    kind,
    label: kind === 'demotion' ? 'BIGGEST DROP' : 'BIGGEST RISE',
    selectionRule: 'Chosen automatically using rules locked before the results.',
    ...context,
    marketRankLabel: row.market_rank == null ? '—' : `#${row.market_rank}`,
    chainRankLabel: row.chain_rank == null ? '—' : `#${row.chain_rank}`,
    capitalRankLabel: row.capital_rank == null ? '—' : `#${row.capital_rank}`,
  };
}

export const ROBUSTNESS_HORIZONS = Object.freeze([30, 60, 120]);

function completePrimaryPairRow(row) {
  return Boolean(
    row?.economic_config_signature &&
    Number.isFinite(Number(row?.chain_rank)) &&
    Number.isFinite(Number(row?.capital_rank)),
  );
}

function pairDisplayLabel(context) {
  return `${context.symbol} (${compactAddress(context.poolAddress, 4, 3)})`;
}

function deterministicPrimaryPair(audit, catalog, setup) {
  const rows = [...(audit?.rows ?? [])]
    .filter(completePrimaryPairRow)
    .sort((a, b) => String(a.pool_address).localeCompare(String(b.pool_address)));

  const metaByPool = new Map(
    (catalog?.tokens ?? []).map((item) => [item.pool_address, item]),
  );

  for (let i = 0; i < rows.length; i += 1) {
    for (let j = i + 1; j < rows.length; j += 1) {
      const left = rows[i];
      const right = rows[j];

      const sameSetup =
        String(left.economic_config_signature) ===
        String(right.economic_config_signature);

      if (setup === 'within' && !sameSetup) continue;
      if (setup === 'cross' && sameSetup) continue;

      const chainPriceDelta =
        Number(left.chain_rank) -
        Number(right.chain_rank);

      const capitalDelta =
        Number(left.capital_rank) -
        Number(right.capital_rank);

      if (chainPriceDelta === 0 || capitalDelta === 0) continue;

      const leftContext =
        rowContext(
          left,
          metaByPool.get(left.pool_address) ?? {},
        );

      const rightContext =
        rowContext(
          right,
          metaByPool.get(right.pool_address) ?? {},
        );

      const chainPriceFirst =
        chainPriceDelta < 0
          ? leftContext
          : rightContext;

      const chainPriceSecond =
        chainPriceDelta < 0
          ? rightContext
          : leftContext;

      const capitalFirst =
        capitalDelta < 0
          ? leftContext
          : rightContext;

      const capitalSecond =
        capitalDelta < 0
          ? rightContext
          : leftContext;

      const flipped =
        Math.sign(chainPriceDelta) !==
        Math.sign(capitalDelta);

      const setupLabel =
        setup === 'within'
          ? 'SAME SETUP'
          : 'DIFFERENT SETUPS';

      return {
        setup,
        setupLabel,
        poolAddresses: [
          left.pool_address,
          right.pool_address,
        ],
        chainPriceOrderLabel:
          `${pairDisplayLabel(chainPriceFirst)} ${rankLabel(chainPriceFirst.chainRank)} ahead of ` +
          `${pairDisplayLabel(chainPriceSecond)} ${rankLabel(chainPriceSecond.chainRank)}`,
        capitalOrderLabel:
          `${pairDisplayLabel(capitalFirst)} ${rankLabel(capitalFirst.capitalRank)} ahead of ` +
          `${pairDisplayLabel(capitalSecond)} ${rankLabel(capitalSecond.capitalRank)}`,
        flipped,
        resultLabel:
          flipped
            ? 'ORDER FLIPPED'
            : 'ORDER STAYED THE SAME',
        selectionRule:
          `First eligible ${setup === 'within' ? 'same-setup' : 'different-setup'} pair after sorting pool addresses. ` +
          'The observed outcome is not used to choose the example.',
      };
    }
  }

  return null;
}

export function buildRobustnessView(
  audit,
  catalog,
  horizon = 30,
  setup = 'cross',
  indexEntry = null,
) {
  const horizonSeconds = Number(horizon);

  if (!ROBUSTNESS_HORIZONS.includes(horizonSeconds)) {
    throw new Error(`Unsupported robustness horizon: ${horizon}`);
  }

  if (!['within', 'cross'].includes(setup)) {
    throw new Error(`Unsupported robustness setup: ${setup}`);
  }

  const m =
    audit.mechanism?.[String(horizonSeconds)];

  if (!m) {
    throw new Error(
      `Missing sealed mechanism result for ${horizonSeconds}s`,
    );
  }

  const withinRate =
    Number(m.within_config_inversion_rate);

  const crossRate =
    Number(m.cross_config_inversion_rate);

  const within = {
    key: 'within',
    label: 'SAME SETUP',
    rate: withinRate,
    rateLabel: ratePct(
      withinRate,
      withinRate === 0 ? 0 : 2,
    ),
    pairs: Number(m.within_config_pairs),
  };

  const cross = {
    key: 'cross',
    label: 'DIFFERENT SETUPS',
    rate: crossRate,
    rateLabel: ratePct(
      crossRate,
      crossRate === 0 ? 0 : 2,
    ),
    pairs: Number(m.cross_config_pairs),
  };

  const selected =
    setup === 'within'
      ? within
      : cross;

  const pairExample =
    horizonSeconds === 30
      ? deterministicPrimaryPair(
          audit,
          catalog,
          setup,
        )
      : null;

  const pairNote =
    horizonSeconds === 30
      ? (
          pairExample
            ? pairExample.selectionRule
            : 'No complete primary-30s pair is available for this setup in this audit.'
        )
      : (
          `Pair-level public rows are intentionally primary-30s only. ` +
          `${horizonSeconds}s therefore shows sealed aggregate evidence without inventing pair-level detail.`
        );

  const setupWords =
    setup === 'within'
      ? 'same-setup'
      : 'different-setup';

  return {
    horizonSeconds,
    setup,
    setupLabel: selected.label,
    scopeLabel:
      auditScopeLabel(
        audit,
        indexEntry,
      ),
    within,
    cross,
    selected,
    delta:
      Number(
        m.cross_minus_within,
      ),
    deltaLabel:
      ratePct(
        Number(
          m.cross_minus_within,
        ),
        2,
      ),
    explanation:
      `At ${horizonSeconds} seconds, ${selected.rateLabel} of the ` +
      `${selected.pairs.toLocaleString('en-US')} ${setupWords} pair comparisons ` +
      `changed order between Solana price and SOL in curve. At this horizon: ${populationScope(audit, horizonSeconds).selected} selected, ${populationScope(audit, horizonSeconds).active} ungraduated, ${populationScope(audit, horizonSeconds).observable} market-observable; ${populationScope(audit, horizonSeconds).graduated} graduated and ${populationScope(audit, horizonSeconds).unavailable} further pools lack a usable price comparison. Later horizons change membership.`,
    aggregateSource:
      'Read directly from the sealed audit result. The browser does not recalculate the aggregate.',
    pairExample,
    pairNote,
    boundary:
      'Observed ranking pattern only. It does not prove that launch setup caused the split, ' +
      'that CoinGecko was wrong, manipulation, or what any token will do next.',
  };
}
const PUMP_CONTROL_EVIDENCE = Object.freeze({
  "protocol": "Pump",
  "cohortCount": 140,
  "setupLabel": "one identical launch setup",
  "native30": {
    "activeN": 140,
    "comparablePairs": 9645,
    "inversions": 0,
    "inversionRate": 0,
    "spearman": 1,
    "top20": 20,
    "bBoundaryTie": false,
    "cBoundaryTie": false
  },
  "market30": {
    "observableN": 138,
    "spearman": 0.8495869878097716,
    "top20Guaranteed": 20,
    "aBoundaryTie": false,
    "bBoundaryTie": false
  },
  "market60": {
    "observableN": 139,
    "spearman": 0.7955446087057343,
    "top20Guaranteed": 20
  },
  "market120": {
    "observableN": 139,
    "spearman": 0.7291819395727759,
    "top20Guaranteed": 20
  },
  "proof": {
    "d2aEvidence": "DB05570FB1C582C763BEE20A33C46D9A88C01761BDE545FFCBC6364668E19177",
    "d2bMetrics": "B301ADCEC3B55A6DF3BE5DA24B462011AFA222DEA2F8F6E0E0F05C14031570B6",
    "d2cAEvidence": "1163B65E3266F3F7B7D1264A86FD038A06D647B7AD19C5627566B80FC176B61B",
    "d2cBMetrics": "2255C0A7EC60E9667B8A1FFE1CCE1C568CA8DC650E8EA12B4CB915BCCE5645F0"
  }
});

export function buildPumpControlCard() {
  const c = PUMP_CONTROL_EVIDENCE;
  return {
    eyebrow: 'INDEPENDENT CONTROL · PUMP',
    title: 'Same setup. No native ranking split at 30 seconds.',
    intro:
      'We asked the same question on 140 Pump launches that all started with one identical launch setup.',
    native: {
      headline: c.native30.inversions + ' of ' + c.native30.comparablePairs.toLocaleString('en-US'),
      label: 'ranking comparisons flipped',
      detail:
        'At 30 seconds, ranking by native curve price gave the same order as ranking by real SOL in the curve. ' +
        'Spearman ρ = ' + c.native30.spearman.toFixed(2) +
        '; Top 20 = ' + c.native30.top20 + '/20.',
    },
    market: {
      headline: c.market30.top20Guaranteed + ' / 20',
      label: 'CoinGecko Top 20 matched',
      detail:
        'CoinGecko saw ' + c.market30.observableN + ' launches by 30 seconds. ' +
        'Its price ranking still matched all ' + c.market30.top20Guaranteed +
        ' native leaders; full-order Spearman ρ = ' + c.market30.spearman.toFixed(3) + '.',
    },
    why:
      'This supports the setup explanation. In this separate Pump control, launch setup stayed the same and ' +
      'the 30-second native ranking split disappeared.',
    later:
      'Later CoinGecko full-order agreement was weaker (ρ = ' + c.market60.spearman.toFixed(3) +
      ' at 60s; ' + c.market120.spearman.toFixed(3) +
      ' at 120s), even though the Top 20 still matched 20/20. ' +
      'The public control claim therefore stays at 30 seconds.',
    boundary:
      'This does not prove setup was the only cause, that every Pump launch behaves this way, or that every launchpad should match.',
    scope:
      'Locked 30-second control · ' + c.cohortCount + ' Pump launches · ' + c.setupLabel,
    proof: c.proof,
  };
}

export function buildMechanismReveal(audit, catalog, indexEntry = null) {
  const m = audit.mechanism?.['30'];
  if (!m) throw new Error('Missing 30s mechanism result');
  return {
    within: {
      label: 'SAME LAUNCH SETUP',
      inversionRate: Number(m.within_config_inversion_rate),
      inversionLabel: ratePct(m.within_config_inversion_rate, 0),
      measureLabel: 'changed order',
      pairs: Number(m.within_config_pairs),
      detail: 'When two launches used the same setup, their order by Solana price matched their order by SOL in the curve.',
    },
    cross: {
      label: 'DIFFERENT LAUNCH SETUPS',
      inversionRate: Number(m.cross_config_inversion_rate),
      inversionLabel: ratePct(m.cross_config_inversion_rate, 2),
      measureLabel: 'changed order',
      pairs: Number(m.cross_config_pairs),
      detail: 'Across different setups, that order flipped about half the time.',
    },
    delta: Number(m.cross_minus_within),
    deltaLabel: ratePct(m.cross_minus_within, 2),
    heroes: {
      demotion: buildHeroCase(audit, catalog, 'demotion'),
      promotion: buildHeroCase(audit, catalog, 'promotion'),
    },
    caveat: isLockedBenchmark(audit)
      ? 'This result comes from this tested set of Meteora launches, most of which used Token-2022. It does not prove that every Solana leaderboard behaves this way. “SOL in curve” means SOL still held in the launch curve after 30 seconds—not total money spent and not a prediction of future returns.'
      : `This result comes from the completed ${formatAuditDateRange(audit)} ${indexEntry?.kind === 'verified_audit' ? 'verified audit' : 'fresh audit'}. It does not prove that every Solana leaderboard behaves this way. “SOL in curve” means SOL still held in the launch curve after 30 seconds—not total money spent and not a prediction of future returns.`,
  };
}

export function buildComparison(audit, stage) {
  if (stage === 'capital-autopsy' || stage === 'capital') {
    const overlap = overlapCount(audit, 'market', 'capital');
    return {
      tone: 'shock',
      kicker: 'PRICE → SOL IN CURVE',
      headline: `${20 - overlap} of 20 winners changed`,
      detail: `Of the original price Top 20, ${overlap} remain in the Top 20 when the same market-observable, ungraduated sample at 30 seconds is ranked by the SOL still in their launch curves.`,
      overlap,
      changed: 20 - overlap,
      nextAction: stage === 'capital-autopsy' ? 'capital' : 'chain',
      nextLabel: stage === 'capital-autopsy' ? 'Show the Top 20 by SOL in curve' : 'Check the price ranking on Solana',
      positions: overlapPositions(audit, 'capital'),
    };
  }
  if (stage === 'chain') {
    const overlap = overlapCount(audit, 'market', 'chain');
    return {
      tone: 'control',
      kicker: 'COINGECKO PRICE → SOLANA PRICE',
      headline: `${overlap} of 20 price winners remain`,
      detail: 'The two price rankings mostly agree. The large split appears only when we rank launches by the SOL still in their curves.',
      overlap,
      changed: 20 - overlap,
      nextAction: 'mechanism',
      nextLabel: 'So why did the lists split?',
      positions: overlapPositions(audit, 'chain'),
    };
  }
  if (stage === 'mechanism') {
    const m = audit.mechanism?.['30'];
    return {
      tone: 'mechanism',
      kicker: 'SOLANA PRICE ORDER → SOL-IN-CURVE ORDER',
      headline: `Same setup: ${ratePct(m.within_config_inversion_rate, 0)} changed order. Different setups: ${ratePct(m.cross_config_inversion_rate, 2)}.`,
      detail: 'Using Solana price from Step 3, same-setup launches stayed in the same order against SOL in curve. Across different setups, the order flipped about half the time.',
      overlap: null,
      changed: null,
      nextAction: 'market',
      nextLabel: 'Restart the audit',
      positions: [],
    };
  }
  return {
    tone: 'neutral',
    kicker: auditContext(audit).marketKicker,
    headline: 'The familiar price-winner list',
    detail: 'Start with the launches that rose fastest in CoinGecko trades. Then rank the eligible launches by how much SOL was still in their launch curves after 30 seconds.',
    overlap: 20,
    changed: 0,
    nextAction: 'capital-autopsy',
    nextLabel: 'See if the winners survive',
    positions: [],
  };
}

export function buildViewModel(audit, catalog, stage = 'market', indexEntry = null) {
  if (stage === 'capital-autopsy') {
    return {
      stage,
      view: 'capital',
      meta: {
        ...VIEW_META.capital,
        eyebrow: 'THE ORIGINAL PRICE TOP 20',
        title: 'Where did the price winners land?',
        source: 'Original price Top 20, showing each launch’s SOL-in-curve rank among all ungraduated launches at 30 seconds (native rank, distinct from board position)',
        metricLabel: 'SOL in curve',
      },
      leaderboard: buildCapitalAutopsy(audit, catalog),
      comparison: buildComparison(audit, stage),
      mode: 'autopsy',
      mechanism: null,
      benchmark: {
        title: audit.title,
        sealedPools: audit.cohort.sealed_pools,
        marketObservable: audit.cohort.primary_market_observable,
        primaryRiskSet: audit.cohort.primary_bc_risk_set,
        horizon: audit.primary_horizon_seconds,
        resultLock: audit.methodology.result_lock_sha256,
      },
    };
  }
  if (stage === 'mechanism') {
    return {
      stage,
      view: stage,
      meta: VIEW_META.mechanism,
      leaderboard: [],
      comparison: buildComparison(audit, stage),
      mode: 'mechanism',
      mechanism: buildMechanismReveal(audit, catalog, indexEntry),
      benchmark: {
        title: audit.title,
        sealedPools: audit.cohort.sealed_pools,
        marketObservable: audit.cohort.primary_market_observable,
        primaryRiskSet: audit.cohort.primary_bc_risk_set,
        horizon: audit.primary_horizon_seconds,
        resultLock: audit.methodology.result_lock_sha256,
      },
    };
  }
  if (!VIEW_META[stage] || stage === 'mechanism') throw new Error(`Unknown stage: ${stage}`);
  return {
    stage,
    view: stage,
    meta: VIEW_META[stage],
    leaderboard: buildLeaderboard(audit, catalog, stage),
    comparison: buildComparison(audit, stage),
    mode: 'leaderboard',
    mechanism: null,
    benchmark: {
      title: audit.title,
      sealedPools: audit.cohort.sealed_pools,
      marketObservable: audit.cohort.primary_market_observable,
      primaryRiskSet: audit.cohort.primary_bc_risk_set,
      horizon: audit.primary_horizon_seconds,
      resultLock: audit.methodology.result_lock_sha256,
    },
  };
}

export { VIEW_META, compactAddress, pct, ratePct, sol };
