import { auditContext, buildClaimCheck, proofUrl, buildPumpControlCard, buildReplicationNote, buildRobustnessView, buildTokenAutopsy, buildViewModel, buildWinnerAudit, compactAddress, winnerAuditSvg } from './ui-model.js';
import { RESILIENCE_FILES } from './resilience-data.js';
import { cacheAgeLabel, cacheKey, deliveryState, makeCacheRecord, sha256Hex, validateCacheRecord } from './reliability.js';

const state = {
  audit: null,
  catalog: null,
  auditIndex: null,
  selectedAuditId: null,
  selectedAuditEntry: null,
  stage: 'market',
  unlocked: new Set(['market', 'capital']),
  currentAutopsy: null,
  currentWinnerAudit: null,
  currentClaimCheck: null,
  deliveryMode: 'live',
  pendingAuditId: null,
  robustnessHorizon: 30,
  robustnessSetup: 'cross',
};

const els = {
  workspace: document.querySelector('#audit-workspace'),
  leaderboard: document.querySelector('#leaderboard'),
  boardFrame: document.querySelector('#board-frame'),
  mechanismPanel: document.querySelector('#mechanism-panel'),
  robustnessLab: document.querySelector('#robustness-lab'),
  pumpControl: document.querySelector('#pump-control-card'),
  mechanismGrid: document.querySelector('#mechanism-grid'),
  heroCases: document.querySelector('#hero-cases'),
  mechanismCaveat: document.querySelector('#mechanism-caveat'),
  tabs: [...document.querySelectorAll('[data-stage]')],
  auditButton: document.querySelector('#audit-button'),
  viewEyebrow: document.querySelector('#view-eyebrow'),
  viewTitle: document.querySelector('#view-title'),
  viewSource: document.querySelector('#view-source'),
  metricNote: document.querySelector('#metric-note'),
  identityNote: document.querySelector('#identity-note'),
  metricLabel: document.querySelector('#metric-label'),
  comparisonColumnLabel: document.querySelector('#comparison-column-label'),
  banner: document.querySelector('#comparison-banner'),
  kicker: document.querySelector('#comparison-kicker'),
  headline: document.querySelector('#comparison-headline'),
  detail: document.querySelector('#comparison-detail'),
  action: document.querySelector('#comparison-action'),
  overlapStrip: document.querySelector('#overlap-strip'),
  evidenceButton: document.querySelector('#evidence-button'),
  evidenceDialog: document.querySelector('#evidence-dialog'),
  evidenceClose: document.querySelector('#evidence-close'),
  lock: document.querySelector('#lock-short'),
  cohortLock: document.querySelector('#cohort-lock-short'),
  evidenceLock: document.querySelector('#evidence-lock-short'),
  auditPicker: document.querySelector('#audit-picker'),
  auditStatusBadge: document.querySelector('#audit-status-badge'),
  auditStatusText: document.querySelector('#audit-status-text'),
  heroDeck: document.querySelector('#hero-deck'),
  heroProof: document.querySelector('#hero-proof'),
  heroNoteLabel: document.querySelector('#hero-note-label'),
  heroNoteStrong: document.querySelector('#hero-note-strong'),
  heroNoteText: document.querySelector('#hero-note-text'),
  scopeText: document.querySelector('#scope-text'),
  evidenceTitle: document.querySelector('#evidence-title'),
  evidenceBody: document.querySelector('#evidence-body'),
  replicationNote: document.querySelector('#replication-note'),
  replicationEyebrow: document.querySelector('#replication-eyebrow'),
  replicationStrong: document.querySelector('#replication-strong'),
  replicationText: document.querySelector('#replication-text'),
  tokenAutopsyDialog: document.querySelector('#token-autopsy-dialog'),
  tokenAutopsyClose: document.querySelector('#token-autopsy-close'),
  tokenAutopsyEyebrow: document.querySelector('#token-autopsy-eyebrow'),
  tokenAutopsyTitle: document.querySelector('#token-autopsy-title'),
  tokenAutopsyIdentity: document.querySelector('#token-autopsy-identity'),
  tokenAutopsySummary: document.querySelector('#token-autopsy-summary'),
  autopsyPriceRank: document.querySelector('#autopsy-price-rank'),
  autopsyPriceMetric: document.querySelector('#autopsy-price-metric'),
  autopsyCapitalRank: document.querySelector('#autopsy-capital-rank'),
  autopsyCapitalMetric: document.querySelector('#autopsy-capital-metric'),
  autopsyChainRank: document.querySelector('#autopsy-chain-rank'),
  autopsyChainMetric: document.querySelector('#autopsy-chain-metric'),
  autopsyActivity: document.querySelector('#autopsy-activity'),
  autopsySetupGroup: document.querySelector('#autopsy-setup-group'),
  autopsyObservationNote: document.querySelector('#autopsy-observation-note'),
  supportedClaimText: document.querySelector('#supported-claim-text'),
  claimBoundaryText: document.querySelector('#claim-boundary-text'),
  copyClaim: document.querySelector('#copy-claim'),
  copyClaimStatus: document.querySelector('#copy-claim-status'),
  autopsyPool: document.querySelector('#autopsy-pool'),
  autopsyMint: document.querySelector('#autopsy-mint'),
  autopsyConfig: document.querySelector('#autopsy-config'),
  autopsyStandard: document.querySelector('#autopsy-standard'),
  winnerAuditFromAutopsy: document.querySelector('#winner-audit-from-autopsy'),
  winnerAuditDialog: document.querySelector('#winner-audit-dialog'),
  winnerAuditClose: document.querySelector('#winner-audit-close'),
  winnerAuditScope: document.querySelector('#winner-audit-scope'),
  winnerAuditSymbol: document.querySelector('#winner-audit-symbol'),
  winnerAuditName: document.querySelector('#winner-audit-name'),
  winnerAuditPriceRank: document.querySelector('#winner-audit-price-rank'),
  winnerAuditCapitalRank: document.querySelector('#winner-audit-capital-rank'),
  winnerAuditChainRank: document.querySelector('#winner-audit-chain-rank'),
  winnerAuditTakeaway: document.querySelector('#winner-audit-takeaway'),
  winnerAuditChanged: document.querySelector('#winner-audit-changed'),
  winnerAuditSameSetup: document.querySelector('#winner-audit-same-setup'),
  winnerAuditDifferentSetup: document.querySelector('#winner-audit-different-setup'),
  winnerAuditProof: document.querySelector('#winner-audit-proof'),
  winnerAuditAttribution: document.querySelector('#winner-audit-attribution'),
  winnerAuditBoundary: document.querySelector('#winner-audit-boundary'),
  copyWinnerAudit: document.querySelector('#copy-winner-audit'),
  copyWinnerAuditStatus: document.querySelector('#copy-winner-audit-status'),
  downloadWinnerAudit: document.querySelector('#download-winner-audit'),
  downloadWinnerAuditStatus: document.querySelector('#download-winner-audit-status'),
  deliveryState: document.querySelector('#delivery-state'),
  deliveryLabel: document.querySelector('#delivery-label'),
  deliveryHeadline: document.querySelector('#delivery-headline'),
  deliveryDetail: document.querySelector('#delivery-detail'),
  retryDelivery: document.querySelector('#retry-delivery'),
};

const dialogReturnFocus = new WeakMap();

function openManagedDialog(dialog, opener = document.activeElement) {
  if (opener instanceof HTMLElement) dialogReturnFocus.set(dialog, opener);
  dialog.showModal();
}

for (const dialog of [els.evidenceDialog, els.tokenAutopsyDialog, els.winnerAuditDialog]) {
  dialog.addEventListener('close', () => {
    const opener = dialogReturnFocus.get(dialog);
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  });
}


function makeIdentity(item) {
  const identity = document.createElement('span');
  identity.className = 'identity';
  const symbol = document.createElement('strong');
  symbol.textContent = item.symbol;
  const name = document.createElement('small');
  name.textContent = `${item.name} · mint ${compactAddress(item.baseMint ?? item.poolAddress)} · pool ${compactAddress(item.poolAddress)}`;
  const inspect = document.createElement('button');
  inspect.type = 'button';
  inspect.className = 'autopsy-link';
  inspect.textContent = 'Open autopsy';
  inspect.setAttribute('aria-haspopup', 'dialog');
  inspect.addEventListener('click', (event) => {
    event.stopPropagation();
    openTokenAutopsy(item.poolAddress, inspect);
  });
  identity.append(symbol, name, inspect);
  return identity;
}

function makeRow(item, vm) {
  const li = document.createElement('li');
  li.className = 'leader-row';
  li.dataset.pool = item.poolAddress;
  li.dataset.stage = vm.stage;
  if (vm.stage === 'chain' && !item.marketTop20) li.classList.add('control-new');
  if (vm.stage === 'capital' && item.marketTop20) li.classList.add('capital-survivor');

  const rank = document.createElement('span');
  rank.className = 'rank';
  rank.textContent = String(item.rank).padStart(2, '0');
  rank.title = 'Sample position; native rank: ' + (item.nativeRank ?? item.targetRank ?? item.rank);

  const identity = makeIdentity(item);
  if (vm.mode !== 'autopsy' && vm.view !== 'market') {
    const native = document.createElement('small');
    native.textContent = 'Native rank #' + item.nativeRank + ' among ' + vm.benchmark.primaryRiskSet + ' ungraduated pools';
    identity.append(native);
  }

  const metric = document.createElement('span');
  metric.className = 'metric';
  metric.textContent = item.metric;

  if (vm.mode === 'autopsy') {
    const comparison = document.createElement('span');
    comparison.className = `autopsy-rank ${item.survives ? 'survives' : 'out'}`;
    const arrow = document.createElement('span');
    arrow.className = 'rank-arrow';
    arrow.textContent = '→';
    const target = document.createElement('strong');
    target.textContent = item.targetRankLabel;
    const status = document.createElement('small');
    status.textContent = item.status;
    comparison.append(arrow, target, status);
    li.append(rank, identity, comparison, metric);
  } else {
    li.append(rank, identity, metric);
  }
  return li;
}

function renderOverlapStrip(vm) {
  els.overlapStrip.replaceChildren();
  const positions = vm.comparison.positions ?? [];
  if (!positions.length) {
    els.overlapStrip.hidden = true;
    return;
  }
  els.overlapStrip.hidden = false;
  const rightLabel = vm.stage === 'chain' ? 'Solana price Top 20' : 'SOL-in-curve Top 20';
  positions.forEach((item) => {
    const cell = document.createElement('span');
    cell.className = `overlap-cell ${item.survives ? 'survives' : 'replaced'}`;
    cell.dataset.status = item.survives ? 'survives' : 'out';
    cell.title = `Market #${item.marketRank}: ${item.survives ? `remains in ${rightLabel}` : `does not remain in ${rightLabel}`}`;
    cell.setAttribute('aria-label', cell.title);
    const rank = document.createElement('span');
    rank.textContent = String(item.marketRank).padStart(2, '0');
    const mark = document.createElement('b');
    mark.textContent = item.survives ? '✓' : '×';
    mark.setAttribute('aria-hidden', 'true');
    cell.append(rank, mark);
    els.overlapStrip.append(cell);
  });
}

function makeMechanismCard(item, emphasis) {
  const card = document.createElement('article');
  card.className = `mechanism-card ${emphasis}`;
  const label = document.createElement('p');
  label.className = 'eyebrow';
  label.textContent = item.label;
  const big = document.createElement('strong');
  big.className = 'mechanism-number';
  big.textContent = item.inversionLabel;
  const name = document.createElement('p');
  name.className = 'mechanism-measure';
  name.textContent = item.measureLabel;
  const pairs = document.createElement('p');
  pairs.className = 'mechanism-pairs';
  pairs.textContent = `${item.pairs.toLocaleString('en-US')} comparisons`;
  const detail = document.createElement('p');
  detail.className = 'mechanism-detail';
  detail.textContent = item.detail;
  card.append(label, big, name, pairs, detail);
  return card;
}

function makeHeroCase(item) {
  const card = document.createElement('article');
  card.className = `hero-case ${item.kind}`;

  const label = document.createElement('p');
  label.className = 'eyebrow';
  label.textContent = item.label;

  const title = document.createElement('div');
  title.className = 'hero-case-title';
  const symbol = document.createElement('h3');
  symbol.textContent = item.symbol;
  const identity = document.createElement('p');
  identity.textContent = `${item.name} · mint ${compactAddress(item.baseMint)} · pool ${compactAddress(item.poolAddress)}`;
  title.append(symbol, identity);

  const rankLine = document.createElement('div');
  rankLine.className = 'hero-rank-line';
  const market = document.createElement('span');
  market.innerHTML = '<small>PRICE RANK</small>';
  const marketStrong = document.createElement('strong');
  marketStrong.textContent = item.marketRankLabel;
  market.append(marketStrong);
  const arrow = document.createElement('b');
  arrow.textContent = '→';
  const capital = document.createElement('span');
  capital.innerHTML = '<small>SOL-IN-CURVE RANK</small>';
  const capitalStrong = document.createElement('strong');
  capitalStrong.textContent = item.capitalRankLabel;
  capital.append(capitalStrong);
  rankLine.append(market, arrow, capital);

  const metrics = document.createElement('dl');
  metrics.className = 'hero-metrics';
  for (const [term, value] of [
    ['Price change', item.marketReturn],
    ['SOL in curve after 30s', item.retainedSol],
  ]) {
    const wrapper = document.createElement('div');
    const dt = document.createElement('dt');
    dt.textContent = term;
    const dd = document.createElement('dd');
    dd.textContent = value;
    wrapper.append(dt, dd);
    metrics.append(wrapper);
  }

  const rule = document.createElement('p');
  rule.className = 'selection-rule';
  rule.textContent = item.selectionRule;

  const actions = document.createElement('div');
  actions.className = 'hero-card-actions';
  const inspect = document.createElement('button');
  inspect.type = 'button';
  inspect.className = 'autopsy-card-action';
  inspect.textContent = 'Open token autopsy';
  inspect.setAttribute('aria-haspopup', 'dialog');
  inspect.addEventListener('click', () => openTokenAutopsy(item.poolAddress, inspect));
  const winner = document.createElement('button');
  winner.type = 'button';
  winner.className = 'winner-audit-card-action';
  winner.textContent = 'Open Winner Audit';
  winner.setAttribute('aria-haspopup', 'dialog');
  winner.addEventListener('click', () => openWinnerAudit(item.poolAddress, winner));
  actions.append(inspect, winner);

  card.append(label, title, rankLine, metrics, rule, actions);
  return card;
}

function makeRobustnessChoice(text, active, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'robustness-choice';
  button.textContent = text;
  button.setAttribute('aria-pressed', String(active));
  button.classList.toggle('active', active);
  button.addEventListener('click', onClick);
  return button;
}

function makeRobustnessControl(labelText) {
  const group = document.createElement('section');
  group.className = 'robustness-control';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', labelText);

  const label = document.createElement('p');
  label.className = 'robustness-control-label';
  label.textContent = labelText;

  const choices = document.createElement('div');
  choices.className = 'robustness-choice-row';

  group.append(label, choices);

  return {
    group,
    choices,
  };
}

function makeRobustnessSummary(item, selected) {
  const article = document.createElement('article');
  article.className = `robustness-summary ${selected ? 'selected' : ''}`;

  const label = document.createElement('span');
  label.textContent = item.label;

  const rate = document.createElement('strong');
  rate.textContent = item.rateLabel;

  const measure = document.createElement('p');
  measure.textContent = 'changed order';

  const pairs = document.createElement('small');
  pairs.textContent = `${item.pairs.toLocaleString('en-US')} pair comparisons`;

  article.append(
    label,
    rate,
    measure,
    pairs,
  );

  return article;
}

function renderRobustness() {
  const view =
    buildRobustnessView(
      state.audit,
      state.catalog,
      state.robustnessHorizon,
      state.robustnessSetup,
      state.selectedAuditEntry,
    );

  const fragment =
    document.createDocumentFragment();

  const intro =
    document.createElement('div');

  intro.className =
    'robustness-intro';

  const eyebrow =
    document.createElement('p');

  eyebrow.className =
    'eyebrow';

  eyebrow.textContent =
    'TRY TO BREAK THE EXPLANATION';

  const title =
    document.createElement('h3');

  title.textContent =
    'Change the audit, time window, or setup.';

  const introText =
    document.createElement('p');

  introText.textContent =
    'These controls only read already sealed audit results. ' +
    'Changing the time window does not call CoinGecko, Solana, or Meteora again.';

  intro.append(
    eyebrow,
    title,
    introText,
  );

  const controls =
    document.createElement('div');

  controls.className =
    'robustness-controls';

  const auditControl =
    makeRobustnessControl(
      'AUDIT',
    );

  for (
    const entry of
      state.auditIndex.audits ?? []
  ) {
    const active =
      entry.audit_id ===
      state.selectedAuditId;

    const button =
      makeRobustnessChoice(
        `${entry.label} · ${entry.date_label}`,
        active,
        () => {
          if (active) return;

          selectAudit(
            entry.audit_id,
            {
              preserveStage:
                'mechanism',
            },
          ).catch(() => {
            // Existing delivery-state handling owns the visible error.
          });
        },
      );

    auditControl.choices.append(
      button,
    );
  }

  const horizonControl =
    makeRobustnessControl(
      'TIME WINDOW',
    );

  for (const horizon of [30, 60, 120]) {
    const active =
      horizon ===
      state.robustnessHorizon;

    horizonControl.choices.append(
      makeRobustnessChoice(
        `${horizon} sec`,
        active,
        () => {
          state.robustnessHorizon =
            horizon;

          renderRobustness();
        },
      ),
    );
  }

  const setupControl =
    makeRobustnessControl(
      'COMPARE',
    );

  for (const option of [
    {
      key: 'within',
      label: 'Same setup',
    },
    {
      key: 'cross',
      label: 'Different setups',
    },
  ]) {
    const active =
      option.key ===
      state.robustnessSetup;

    setupControl.choices.append(
      makeRobustnessChoice(
        option.label,
        active,
        () => {
          state.robustnessSetup =
            option.key;

          renderRobustness();
        },
      ),
    );
  }

  controls.append(
    auditControl.group,
    horizonControl.group,
    setupControl.group,
  );

  const result =
    document.createElement('section');

  result.className =
    'robustness-result';

  const resultScope =
    document.createElement('p');

  resultScope.className =
    'robustness-result-scope';

  resultScope.textContent =
    `${view.scopeLabel} · ${view.horizonSeconds} SECONDS`;

  const resultNumber =
    document.createElement('strong');

  resultNumber.textContent =
    `${view.selected.rateLabel} changed order`;

  const resultText =
    document.createElement('p');

  resultText.textContent =
    view.explanation;

  const resultSource =
    document.createElement('small');

  resultSource.textContent =
    view.aggregateSource;

  result.append(
    resultScope,
    resultNumber,
    resultText,
    resultSource,
  );

  const summaries =
    document.createElement('div');

  summaries.className =
    'robustness-summary-grid';

  summaries.append(
    makeRobustnessSummary(
      view.within,
      view.setup === 'within',
    ),
    makeRobustnessSummary(
      view.cross,
      view.setup === 'cross',
    ),
  );

  const pair =
    document.createElement('section');

  pair.className =
    'pair-explorer';

  const pairEyebrow =
    document.createElement('p');

  pairEyebrow.className =
    'eyebrow';

  pairEyebrow.textContent =
    'DETERMINISTIC PAIR CHECK';

  const pairTitle =
    document.createElement('h4');

  const pairText =
    document.createElement('p');

  pair.append(
    pairEyebrow,
    pairTitle,
    pairText,
  );

  if (view.pairExample) {
    pairTitle.textContent =
      `${view.pairExample.setupLabel} · ${view.pairExample.resultLabel}`;

    pairText.textContent =
      view.pairExample.selectionRule;

    const orders =
      document.createElement('div');

    orders.className =
      'pair-order-grid';

    const price =
      document.createElement('article');

    const priceLabel =
      document.createElement('span');

    priceLabel.textContent =
      'SOLANA PRICE ORDER';

    const priceOrder =
      document.createElement('strong');

    priceOrder.textContent =
      view.pairExample.chainPriceOrderLabel;

    price.append(
      priceLabel,
      priceOrder,
    );

    const capital =
      document.createElement('article');

    const capitalLabel =
      document.createElement('span');

    capitalLabel.textContent =
      'SOL-IN-CURVE ORDER';

    const capitalOrder =
      document.createElement('strong');

    capitalOrder.textContent =
      view.pairExample.capitalOrderLabel;

    capital.append(
      capitalLabel,
      capitalOrder,
    );

    orders.append(
      price,
      capital,
    );

    pair.append(
      orders,
    );
  } else {
    pairTitle.textContent =
      `Aggregate proof only at ${view.horizonSeconds} seconds`;

    pairText.textContent =
      view.pairNote;

    pair.classList.add(
      'aggregate-only',
    );
  }

  const boundary =
    document.createElement('p');

  boundary.className =
    'robustness-boundary';

  boundary.textContent =
    view.boundary;

  fragment.append(
    intro,
    controls,
    result,
    summaries,
    pair,
    boundary,
  );

  els.robustnessLab.replaceChildren(
    fragment,
  );

  els.headline.textContent =
    `${view.setupLabel}: ${view.selected.rateLabel} changed order at ${view.horizonSeconds}s`;

  els.detail.textContent =
    view.explanation;

  document.documentElement.dataset.robustnessHorizon =
    String(
      view.horizonSeconds,
    );

  document.documentElement.dataset.robustnessSetup =
    view.setup;
}
function makePumpControlMetric(item, tone) {
  const article = document.createElement('article');
  article.className = 'pump-control-metric ' + tone;

  const big = document.createElement('strong');
  big.textContent = item.headline;

  const label = document.createElement('span');
  label.textContent = item.label;

  const detail = document.createElement('p');
  detail.textContent = item.detail;

  article.append(big, label, detail);
  return article;
}

function renderPumpControl() {
  const card = buildPumpControlCard();
  const fragment = document.createDocumentFragment();

  const intro = document.createElement('div');
  intro.className = 'pump-control-intro';

  const eyebrow = document.createElement('p');
  eyebrow.className = 'eyebrow';
  eyebrow.textContent = card.eyebrow;

  const title = document.createElement('h3');
  title.textContent = card.title;

  const scope = document.createElement('p');
  scope.className = 'pump-control-scope';
  scope.textContent = card.scope;

  const introText = document.createElement('p');
  introText.textContent = card.intro;

  intro.append(eyebrow, title, scope, introText);

  const metrics = document.createElement('div');
  metrics.className = 'pump-control-metrics';
  metrics.append(
    makePumpControlMetric(card.native, 'native'),
    makePumpControlMetric(card.market, 'market'),
  );

  const why = document.createElement('section');
  why.className = 'pump-control-why';

  const whyLabel = document.createElement('span');
  whyLabel.textContent = 'WHY THIS MATTERS';

  const whyText = document.createElement('p');
  whyText.textContent = card.why;

  why.append(whyLabel, whyText);

  const later = document.createElement('p');
  later.className = 'pump-control-later';
  later.textContent = card.later;

  const boundary = document.createElement('p');
  boundary.className = 'pump-control-boundary';
  boundary.textContent = card.boundary;

  const details = document.createElement('details');
  details.className = 'pump-control-proof';

  const summary = document.createElement('summary');
  summary.textContent = 'Technical proof';

  const proof = document.createElement('dl');
  for (const [labelText, value] of [
    ['Native evidence', card.proof.d2aEvidence],
    ['Native metrics', card.proof.d2bMetrics],
    ['CoinGecko evidence', card.proof.d2cAEvidence],
    ['CoinGecko metrics', card.proof.d2cBMetrics],
  ]) {
    const row = document.createElement('div');
    const dt = document.createElement('dt');
    dt.textContent = labelText;
    const dd = document.createElement('dd');
    dd.textContent = compactAddress(value, 10, 8);
    row.append(dt, dd);
    proof.append(row);
  }

  details.append(summary, proof);
  fragment.append(intro, metrics, why, later, boundary, details);
  els.pumpControl.replaceChildren(fragment);
}

function renderMechanism(vm) {
  renderRobustness();
  // Withheld pending inspectable public provenance and rights review.
  els.mechanismGrid.replaceChildren();
  els.mechanismGrid.hidden = true;

  const heading = document.createElement('div');
  heading.className = 'hero-cases-heading';
  const eyebrow = document.createElement('p');
  eyebrow.className = 'eyebrow';
  const h3 = document.createElement('h3');
  const p = document.createElement('p');
  const heroItems = [vm.mechanism.heroes.demotion, vm.mechanism.heroes.promotion].filter(Boolean);

  if (heroItems.length) {
    eyebrow.textContent = 'ORIGINAL COINGECKO LEADERBOARD CASES';
    h3.textContent = heroItems.length === 2
      ? 'See what the ranking change looks like for two launches.'
      : 'See one ranking change found by the locked rules.';
    p.textContent = heroItems.length === 2
      ? 'These are the biggest drop and biggest rise found by rules that were locked before the results.'
      : 'Only one qualifying direction was present in this completed audit, so no second example is manufactured.';
  } else {
    eyebrow.textContent = 'NO FORCED EXAMPLE';
    h3.textContent = 'This completed audit produced no qualifying rank-change hero.';
    p.textContent = 'The audit remains published as observed. Leaderboard Autopsy never invents a dramatic case to make a daily result look stronger.';
  }
  heading.append(eyebrow, h3, p);

  if (heroItems.length) {
    const caseGrid = document.createElement('div');
    caseGrid.className = 'hero-case-grid';
    for (const item of heroItems) caseGrid.append(makeHeroCase(item));
    els.heroCases.replaceChildren(heading, caseGrid);
  } else {
    els.heroCases.replaceChildren(heading);
  }
  els.mechanismCaveat.hidden = true;
  els.replicationNote.hidden = true;
}

function animateAutopsyRows() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const rows = [...els.leaderboard.querySelectorAll('.leader-row')];
  rows.forEach((row, index) => {
    row.animate([
      { opacity: .15, transform: 'translateX(-10px)' },
      { opacity: 1, transform: 'translateX(0)' },
    ], {
      duration: 380,
      delay: Math.min(index * 28, 420),
      easing: 'cubic-bezier(.2,.8,.2,1)',
      fill: 'both',
    });
  });
}

function animateLeaderboardRows() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const rows = [...els.leaderboard.querySelectorAll('.leader-row')];
  rows.forEach((row, index) => {
    row.animate([
      { opacity: 0, transform: 'translateY(12px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ], { duration: 300, delay: Math.min(index * 18, 240), easing: 'ease-out', fill: 'both' });
  });
}

function updateTabs(stage) {
  const activeView = stage === 'capital-autopsy' ? 'capital' : stage;
  for (const tab of els.tabs) {
    const target = tab.dataset.stage;
    const active = target === activeView;
    const unlocked = state.unlocked.has(target);
    tab.classList.toggle('active', active);
    tab.classList.toggle('locked', !unlocked);
    tab.setAttribute('aria-selected', String(active));
    tab.setAttribute('aria-disabled', String(!unlocked));
    tab.tabIndex = active ? 0 : -1;
  }
}


function openTokenAutopsy(poolAddress, opener = document.activeElement) {
  const autopsy = buildTokenAutopsy(state.audit, state.catalog, poolAddress);
  state.currentAutopsy = autopsy;
  const ctx = auditContext(state.audit, state.selectedAuditEntry);
  els.tokenAutopsyEyebrow.textContent = ctx.locked
    ? 'TOKEN AUTOPSY · LOCKED TEST SET'
    : ctx.historical
      ? 'TOKEN AUTOPSY · VERIFIED AUDIT'
      : 'TOKEN AUTOPSY · LATEST AUDIT';
  els.tokenAutopsyTitle.textContent = `${autopsy.symbol} — launch autopsy`;
  els.tokenAutopsyIdentity.textContent = `${autopsy.name} · mint ${compactAddress(autopsy.baseMint)} · pool ${compactAddress(autopsy.poolAddress)}`;
  els.tokenAutopsySummary.textContent = autopsy.summary;
  els.autopsyPriceRank.textContent = autopsy.price.rankLabel;
  els.autopsyPriceMetric.textContent = autopsy.price.metric;
  els.autopsyCapitalRank.textContent = autopsy.capital.rankLabel;
  els.autopsyCapitalMetric.textContent = autopsy.capital.metric;
  els.autopsyChainRank.textContent = autopsy.chain.rankLabel;
  els.autopsyChainMetric.textContent = autopsy.chain.metric;
  els.autopsyActivity.textContent = `${autopsy.nativeSwaps ?? '—'} · ${autopsy.visibleTrades ?? '—'} · ${autopsy.uniqueVisibleTraders ?? '—'}`;
  els.autopsySetupGroup.textContent = `${autopsy.setupGroupSize}`;
  els.autopsyObservationNote.textContent = autopsy.observationNote;
  els.supportedClaimText.textContent = autopsy.supportedClaim;
  els.claimBoundaryText.textContent = autopsy.claimBoundary;
  els.copyClaimStatus.textContent = '';
  els.autopsyPool.textContent = autopsy.technical.poolAddress;
  els.autopsyMint.textContent = autopsy.technical.baseMint ?? '—';
  els.autopsyConfig.textContent = autopsy.technical.setupId;
  els.autopsyStandard.textContent = autopsy.tokenStandard;
  openManagedDialog(els.tokenAutopsyDialog, opener);
}

async function copySupportedClaim() {
  if (!state.currentAutopsy) return;
  try {
    await navigator.clipboard.writeText(state.currentAutopsy.supportedClaim);
    els.copyClaimStatus.textContent = 'Copied.';
  } catch {
    els.copyClaimStatus.textContent = 'Copy unavailable in this browser. Select the sentence above instead.';
  }
}


function openWinnerAudit(poolAddress, opener = document.activeElement) {
  const card = buildWinnerAudit(state.audit, state.catalog, poolAddress, state.selectedAuditEntry);
  state.currentWinnerAudit = card;
  els.winnerAuditScope.textContent = card.scopeLabel;
  els.winnerAuditSymbol.textContent = card.symbol;
  els.winnerAuditName.textContent = card.name;
  els.winnerAuditPriceRank.textContent = card.price.rankLabel;
  els.winnerAuditCapitalRank.textContent = card.capital.rankLabel;
  els.winnerAuditChainRank.textContent = card.chain.rankLabel;
  els.winnerAuditTakeaway.textContent = card.takeaway;
  els.winnerAuditChanged.textContent = card.changedLabel;
  document.querySelector('#winner-audit-price-overlap').textContent = card.chainOverlapLabel;
  els.winnerAuditSameSetup.textContent = card.sameSetupLabel;
  els.winnerAuditDifferentSetup.textContent = card.differentSetupLabel;
  els.winnerAuditProof.textContent = `Cohort ${compactAddress(card.proof.cohort, 10, 8)} · Evidence ${compactAddress(card.proof.evidence, 10, 8)} · Result ${compactAddress(card.proof.result, 10, 8)}`;
  els.winnerAuditAttribution.textContent = card.attribution;
  const identity = document.querySelector('#winner-audit-identity');
  identity.textContent = `Pool: ${card.poolAddress}. 30s ranks: price among ${card.population.observable} market-observable pools; native SOL/price among ${card.population.active} ungraduated pools.`;
  const source = document.querySelector('#winner-audit-source');
  source.href = proofUrl(state.audit, poolAddress);
  source.textContent = 'Inspect this exact launch and calculation';
  els.winnerAuditBoundary.textContent = card.boundary;
  els.copyWinnerAuditStatus.textContent = '';
  els.downloadWinnerAuditStatus.textContent = '';
  if (els.tokenAutopsyDialog.open) els.tokenAutopsyDialog.close();
  openManagedDialog(els.winnerAuditDialog, opener);
}

async function copyWinnerAuditText() {
  if (!state.currentWinnerAudit) return;
  try {
    await navigator.clipboard.writeText(state.currentWinnerAudit.shareText);
    els.copyWinnerAuditStatus.textContent = 'Copied.';
  } catch {
    els.copyWinnerAuditStatus.textContent = 'Copy unavailable. Select the card text instead.';
  }
}

function downloadWinnerAuditCard() {
  if (!state.currentWinnerAudit) return;
  const svg = winnerAuditSvg(state.currentWinnerAudit);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = state.currentWinnerAudit.fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
  els.downloadWinnerAuditStatus.textContent = 'Saved.';
}

function render(stage, { animate = true } = {}) {
  state.stage = stage;
  const vm = buildViewModel(state.audit, state.catalog, stage, state.selectedAuditEntry);
  const activeView = vm.view;

  els.viewEyebrow.textContent = vm.meta.eyebrow;
  els.viewTitle.textContent = vm.meta.title;
  els.viewSource.textContent = vm.meta.source;
  els.metricNote.textContent = vm.meta.metricNote;
  els.metricLabel.textContent = vm.meta.metricLabel;

  els.banner.className = `comparison-banner ${vm.comparison.tone}`;
  els.kicker.textContent = vm.comparison.kicker;
  els.headline.textContent = vm.comparison.headline;
  els.detail.textContent = vm.comparison.detail;
  els.action.textContent = vm.comparison.nextLabel;
  els.action.dataset.nextStage = vm.comparison.nextAction;

  els.comparisonColumnLabel.hidden = vm.mode !== 'autopsy';
  updateTabs(stage);
  renderOverlapStrip(vm);

  const isMechanism = vm.mode === 'mechanism';
  els.boardFrame.hidden = isMechanism;
  els.mechanismPanel.hidden = !isMechanism;
  els.identityNote.hidden = isMechanism;

  if (isMechanism) {
    els.leaderboard.replaceChildren();
    renderMechanism(vm);
  } else {
    els.replicationNote.hidden = true;
    const fragment = document.createDocumentFragment();
    for (const item of vm.leaderboard) fragment.append(makeRow(item, vm));
    els.leaderboard.replaceChildren(fragment);
  }

  document.documentElement.dataset.auditView = activeView;
  document.documentElement.dataset.auditStage = stage;

  if (animate && !isMechanism) {
    if (vm.mode === 'autopsy') animateAutopsyRows();
    else animateLeaderboardRows();
  }
}

function beginAudit() {
  state.unlocked.add('capital');
  els.workspace.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  const reveal = () => {
    render('capital-autopsy');
    els.workspace.focus({ preventScroll: true });
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) reveal();
  else setTimeout(reveal, 420);
}

function transition(nextStage) {
  if (nextStage === 'capital-autopsy') return beginAudit();
  if (nextStage === 'capital') {
    state.unlocked.add('capital');
    state.unlocked.add('chain');
    return render('capital');
  }
  if (nextStage === 'chain') {
    state.unlocked.add('chain');
    return render('chain');
  }
  if (nextStage === 'mechanism') {
    state.unlocked.add('mechanism');
    return render('mechanism');
  }
  if (nextStage === 'market') {
    state.unlocked = new Set(['market', 'capital']);
    return render('market');
  }
}

function pickerButton(entry) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'audit-choice';
  button.dataset.auditId = entry.audit_id;
  button.setAttribute('aria-pressed', String(entry.audit_id === state.selectedAuditId));

  const top = document.createElement('span');
  top.className = 'audit-choice-top';
  const label = document.createElement('strong');
  label.textContent = entry.label;
  const status = document.createElement('span');
  const statusTone = entry.status === 'FRESH' ? 'fresh' : 'sealed';
  status.className = `choice-status ${statusTone}`;
  status.textContent = entry.status === 'FRESH' ? 'FRESH' : entry.status === 'VERIFIED' ? 'VERIFIED' : 'SEALED';
  top.append(label, status);

  const date = document.createElement('span');
  date.className = 'audit-choice-date';
  date.textContent = entry.date_label;
  const note = document.createElement('small');
  note.textContent = entry.short_note;
  button.append(top, date, note);
  button.addEventListener('click', () => selectAudit(entry.audit_id));
  return button;
}

function renderAuditPicker() {
  els.auditPicker.replaceChildren();
  const entries = state.auditIndex.audits ?? [];
  const primary = entries.filter((entry) => entry.kind !== 'verified_audit');
  const history = entries.filter((entry) => entry.kind === 'verified_audit');

  for (const entry of primary) els.auditPicker.append(pickerButton(entry));

  if (history.length) {
    const details = document.createElement('details');
    details.className = 'audit-history';
    const summary = document.createElement('summary');
    summary.textContent = `Previous verified audits (${history.length})`;
    const list = document.createElement('div');
    list.className = 'audit-history-list';
    for (const entry of history) list.append(pickerButton(entry));
    details.append(summary, list);
    els.auditPicker.append(details);
  }
}

function updateAuditContext() {
  const ctx = auditContext(state.audit, state.selectedAuditEntry);
  els.auditStatusBadge.classList.toggle('fresh', ctx.fresh);
  els.auditStatusBadge.classList.toggle('sealed', !ctx.fresh);
  els.auditStatusText.textContent = ctx.badgeLabel;
  els.heroProof.textContent = ctx.heroProof;
  document.querySelector('#population-note').textContent = ctx.scopeText;
  const changed = 20 - state.audit.leaderboards.market_top20.filter(pool => state.audit.leaderboards.capital_top20.includes(pool)).length;
  document.querySelector('#editorial-consequence').textContent = `${ctx.dateLabel}: ${changed} of 20 price winners left the Top 20 when ranked by SOL left in curve.`;
  const check = buildClaimCheck(state.audit, state.catalog);
  document.querySelector('#result-date').textContent = `${ctx.dateLabel} · 30 SECONDS AFTER LAUNCH`;
  document.querySelector('#reserve-result').textContent = `${check.changed}/20`;
  document.querySelector('#price-result').textContent = `${check.priceOverlap}/20`;
  document.querySelector('.result-meaning').textContent = check.priceOverlap>10
    ? 'Two price sources mostly agree on the leaders. Changing the measurement to SOL left changes the story.'
    : 'The price-source check and the SOL-left check answer different questions. Inspect each comparison before making a claim.';
  document.querySelector('#result-sample').textContent = `Both Top 20 comparisons use the same ${check.population.observable} market-observable, ungraduated launches. “Leave” means set membership, not a reversal of every rank.`;
  renderClaimCheck();
  document.querySelector('#proof-entry').href = `./proof.html?audit=${encodeURIComponent(state.audit.audit_id)}`;
  document.querySelector('#evidence-proof-entry').href = document.querySelector('#proof-entry').href;
  els.heroNoteLabel.textContent = ctx.noteLabel;
  els.heroNoteStrong.textContent = ctx.noteStrong;
  els.heroNoteText.textContent = ctx.noteText;
  els.scopeText.textContent = ctx.scopeText;
  els.evidenceTitle.textContent = ctx.evidenceTitle;
  els.evidenceBody.textContent = ctx.evidenceBody;
  const replication = buildReplicationNote(state.audit, state.auditIndex);
  els.replicationNote.hidden = !replication;
  if (replication) {
    els.replicationEyebrow.textContent = replication.eyebrow;
    els.replicationStrong.textContent = replication.strong;
    els.replicationText.textContent = replication.text;
  }
  els.heroDeck.textContent = ctx.locked
    ? 'CoinGecko shows which launches rose fastest. Solana and Meteora show how much SOL was still in each launch curve after 30 seconds. This locked benchmark is the original proof set.'
    : ctx.historical
      ? 'CoinGecko shows which launches rose fastest. Solana and Meteora show how much SOL was still in each launch curve after 30 seconds. This verified audit applied the same locked method to an earlier completed day.'
      : 'CoinGecko shows which launches rose fastest. Solana and Meteora show how much SOL was still in each launch curve after 30 seconds. This audit applies the same locked method to a new completed day.';

  const methodology = state.audit.methodology ?? {};
  els.cohortLock.textContent = `Cohort lock ${compactAddress(methodology.cohort_lock_sha256, 10, 8)}`;
  els.evidenceLock.textContent = `Evidence lock ${compactAddress(methodology.evidence_lock_sha256, 10, 8)}`;
  els.lock.textContent = `Result lock ${compactAddress(methodology.result_lock_sha256, 10, 8)}`;
  renderAuditPicker();
  renderDayComparison();
}

function renderClaimCheck(poolAddress = null) {
  const check = buildClaimCheck(state.audit, state.catalog, poolAddress);
  state.currentClaimCheck = check;
  const select = document.querySelector('#claim-launch');
  select.replaceChildren(...check.candidates.map(launch => {
    const option = document.createElement('option');
    option.value = launch.poolAddress;
    option.textContent = `${launch.price.rankLabel} ${launch.symbol} · ${compactAddress(launch.poolAddress)}`;
    return option;
  }));
  select.value = check.launch.poolAddress;
  select.disabled = false;
  document.querySelector('#publication-check').setAttribute('aria-busy', 'false');
  document.querySelector('#claim-identity').textContent = `${auditContext(state.audit).dateLabel} · 30 seconds · ${check.launch.name} · Pool ${check.launch.poolAddress}`;
  const ranks = document.querySelector('#claim-ranks');
  ranks.replaceChildren();
  for (const [label, rank, tone] of [['CoinGecko price',check.launch.price.rankLabel,'market'],['Solana price',check.launch.chain.rankLabel,'chain'],['SOL left in curve',check.launch.capital.rankLabel,'capital']]) {
    const item = document.createElement('div');item.className=tone;
    const title=document.createElement('span');title.textContent=label;
    const value=document.createElement('strong');value.textContent=rank;
    item.append(title,value);ranks.append(item);
  }
  document.querySelector('#claim-populations').textContent = `Price rank: ${check.population.observable} market-observable launches. Both native ranks: ${check.population.active} ungraduated launches. ${check.launch.capital.metric} left at 30s.`;
  document.querySelector('#claim-observation').textContent=check.launch.observationNote;
  document.querySelector('#publication-sentence').textContent=check.sentence;
  document.querySelector('#publication-proof').href=check.proofUrl;
  document.querySelector('#copy-publication').disabled=false;
  document.querySelector('#share-publication').disabled=false;
  document.querySelector('#publication-copy-status').textContent='';
}

document.querySelector('#claim-launch').addEventListener('change', event => renderClaimCheck(event.target.value));
document.querySelector('#copy-publication').addEventListener('click', async () => {
  if (!state.currentClaimCheck) return;
  const status=document.querySelector('#publication-copy-status');
  try {await navigator.clipboard.writeText(state.currentClaimCheck.launch.supportedClaim);status.textContent='Copied with identity and evidence.';}
  catch {status.textContent='Copy unavailable. Select the sentence above; identity and source are in Verify this launch.';}
});
document.querySelector('#share-publication').addEventListener('click', event => {
  if(state.currentClaimCheck)openWinnerAudit(state.currentClaimCheck.launch.poolAddress,event.target);
});
async function renderDayComparison() {
  const panel=document.querySelector('#day-comparison');
  if (!panel.open || panel.dataset.loaded || panel.dataset.loading) return;
  const content=document.querySelector('#day-comparison-content');
  if (!state.auditIndex) {
    content.textContent='Loading the audit inventory…';
    return;
  }
  panel.dataset.loading='true';
  content.textContent='Verifying completed audit files…';
  try {
    const entries=state.auditIndex.audits.filter(e=>e.kind!=='sealed_benchmark');
    const audits=await Promise.all(entries.map(e=>loadVerifiedJson(e.audit_url,{kind:'audit',id:e.audit_id})));
    const table=document.createElement('table');
    const head=document.createElement('tr');
    for(const label of ['Day','Selected / compared','Leave reserve Top 20','Stay in price Top 20']){const th=document.createElement('th');th.scope='col';th.textContent=label;head.append(th);}table.append(head);
    audits.forEach(({data:a},i)=>{
      const check=buildClaimCheck(a,null);const tr=document.createElement('tr');
      const day=document.createElement('td');const button=document.createElement('button');button.type='button';button.textContent=entries[i].date_label;button.addEventListener('click',()=>selectAudit(entries[i].audit_id));day.append(button);tr.append(day);
      for(const value of [`${check.population.selected} / ${check.population.observable}`,`${check.changed}/20`,`${check.priceOverlap}/20`]){const td=document.createElement('td');td.textContent=value;tr.append(td);}table.append(tr);
    });
    content.replaceChildren(table);
    if(audits.some(a=>a.source==='cache')){const note=document.createElement('p');note.textContent='Some rows use SHA-256 verified browser copies because their network refresh failed.';content.append(note);}
    panel.dataset.loaded='true';
  } catch {content.textContent='Completed-day comparison unavailable. Close and reopen to retry; no missing day is inferred.';}
  finally {delete panel.dataset.loading;}
}
document.querySelector('#day-comparison').addEventListener('toggle', renderDayComparison);

const CACHE_KINDS = Object.freeze({ index: 'index', audit: 'audit', catalog: 'catalog' });

function storageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function storageSet(key, value) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}

async function readVerifiedCache(kind, id, expectedSha256) {
  const raw = storageGet(cacheKey(kind, id));
  if (!raw) return null;
  try {
    const record = JSON.parse(raw);
    const checked = await validateCacheRecord(record, { kind, id, expectedSha256 });
    if (!checked.ok) return null;
    return { data: JSON.parse(record.text), text: record.text, source: 'cache', ageMs: checked.ageMs };
  } catch {
    return null;
  }
}

async function loadVerifiedJson(url, { kind, id }) {
  const governed = RESILIENCE_FILES[url];
  if (!governed?.sha256) throw new Error(`No resilience hash governs ${url}.`);
  let networkError = null;
  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const text = await response.text();
    const actual = await sha256Hex(text);
    if (actual !== governed.sha256) throw new Error('SHA-256 integrity check failed.');
    storageSet(cacheKey(kind, id), JSON.stringify(makeCacheRecord({ kind, id, text, sha256: governed.sha256 })));
    return { data: JSON.parse(text), text, source: 'network', ageMs: 0 };
  } catch (error) {
    networkError = error;
  }
  const cached = await readVerifiedCache(kind, id, governed.sha256);
  if (cached) return { ...cached, networkError };
  throw new Error(`${networkError?.message || 'Network request failed.'} No verified browser copy is available.`);
}

function refreshAuditStatusBadge() {
  if (!state.audit) return;
  const ctx = auditContext(state.audit, state.selectedAuditEntry);
  els.auditStatusBadge.classList.toggle('fresh', state.deliveryMode === 'live' && ctx.fresh);
  els.auditStatusBadge.classList.toggle('sealed', state.deliveryMode === 'live' && !ctx.fresh);
  els.auditStatusBadge.classList.toggle('stale', state.deliveryMode === 'stale');
  els.auditStatusText.textContent = state.deliveryMode === 'stale' ? 'Cached audit' : ctx.badgeLabel;
}

function setDeliveryState(mode, detail = '') {
  state.deliveryMode = mode;
  const view = deliveryState(mode, detail);
  if (mode === 'live') {
    els.deliveryState.hidden = true;
  } else {
    els.deliveryState.hidden = false;
    els.deliveryState.dataset.mode = mode;
    els.deliveryLabel.textContent = view.label;
    els.deliveryHeadline.textContent = view.headline;
    els.deliveryDetail.textContent = view.detail;
    els.retryDelivery.hidden = !view.retry;
  }
  refreshAuditStatusBadge();
  if(mode==='incomplete' && !state.audit){
    els.auditStatusText.textContent='Unavailable';
    els.auditStatusBadge.classList.remove('fresh');
    document.querySelector('#publication-check').setAttribute('aria-busy','false');
    document.querySelector('#publication-sentence').textContent='A verified audit is unavailable. Retry above to check a claim.';
    document.querySelector('#result-date').textContent='AUDIT UNAVAILABLE';
    document.querySelector('.result-meaning').textContent='No finding is shown until a completed audit passes its integrity check.';
  }
}

function setWorkspaceBusy(busy) {
  els.workspace.setAttribute('aria-busy', String(Boolean(busy)));
  els.auditPicker?.setAttribute('aria-busy', String(Boolean(busy)));
}

async function selectAudit(auditId, { initial = false, force = false, inheritedStaleDetail = '', preserveStage = null } = {}) {
  const entry = state.auditIndex.audits.find((item) => item.audit_id === auditId);
  if (!entry) throw new Error(`Unknown audit set: ${auditId}`);
  if (!force && !initial && auditId === state.selectedAuditId) return;

  setWorkspaceBusy(true);
  try {
    const [auditLoaded, catalogLoaded] = await Promise.all([
      loadVerifiedJson(entry.audit_url, { kind: CACHE_KINDS.audit, id: auditId }),
      loadVerifiedJson(entry.catalog_url, { kind: CACHE_KINDS.catalog, id: auditId }),
    ]);

    state.audit = auditLoaded.data;
    state.catalog = catalogLoaded.data;
    state.selectedAuditId = auditId;
    state.selectedAuditEntry = entry;
    state.pendingAuditId = null;

    const targetStage =
      preserveStage === 'mechanism'
        ? 'mechanism'
        : 'market';

    state.stage = targetStage;

    state.unlocked =
      targetStage === 'mechanism'
        ? new Set(['market', 'capital', 'chain', 'mechanism'])
        : new Set(['market', 'capital']);

    const cachedLoads = [auditLoaded, catalogLoaded].filter((item) => item.source === 'cache');
    const staleDetail = cachedLoads.length
      ? `Refresh failed. Showing a SHA-256 verified browser copy (${cacheAgeLabel(Math.max(...cachedLoads.map((item) => item.ageMs)))}).`
      : inheritedStaleDetail;

    if (staleDetail) setDeliveryState('stale', staleDetail);
    else setDeliveryState('live');

    updateAuditContext();
    refreshAuditStatusBadge();
    render(targetStage, { animate: false });
    els.auditButton.disabled = false;
  } catch (error) {
    state.pendingAuditId = auditId;
    if (state.audit) {
      setDeliveryState('switch-failed', error.message);
      renderAuditPicker();
      return;
    }
    setDeliveryState('incomplete', error.message);
    els.banner.className = 'comparison-banner error';
    els.kicker.textContent = 'AUDIT UNAVAILABLE';
    els.headline.textContent = 'The completed audit could not be verified in this browser.';
    els.detail.textContent = 'No result is shown until a network payload or previously verified browser copy passes its SHA-256 check.';
    els.action.hidden = true;
    els.auditButton.disabled = true;
    throw error;
  } finally {
    setWorkspaceBusy(false);
  }
}

async function load() {
  setWorkspaceBusy(true);
  try {
    const indexLoaded = await loadVerifiedJson('./audits/index.json', { kind: CACHE_KINDS.index, id: 'root' });
    state.auditIndex = indexLoaded.data;
    if (!Array.isArray(state.auditIndex.audits) || !state.auditIndex.audits.length) throw new Error('No completed audits are available.');
    const inheritedStaleDetail = indexLoaded.source === 'cache'
      ? `Audit index refresh failed. Using a SHA-256 verified browser copy (${cacheAgeLabel(indexLoaded.ageMs)}).`
      : '';
    await selectAudit(state.auditIndex.default_audit_id, { initial: true, inheritedStaleDetail });
  } catch (error) {
    if (!state.audit) {
      setDeliveryState('incomplete', error.message);
      els.banner.className = 'comparison-banner error';
      els.kicker.textContent = 'AUDIT UNAVAILABLE';
      els.headline.textContent = 'The completed audit could not be verified in this browser.';
      els.detail.textContent = 'No result is shown until a network payload or previously verified browser copy passes its SHA-256 check.';
      els.action.hidden = true;
      els.auditButton.disabled = true;
    }
    throw error;
  } finally {
    setWorkspaceBusy(false);
  }
}

async function retryDelivery() {
  els.retryDelivery.disabled = true;
  els.retryDelivery.textContent = 'Retrying…';
  try {
    if (!state.auditIndex || !state.audit) await load();
    else await selectAudit(state.pendingAuditId || state.selectedAuditId, { force: true });
  } catch {
    // selectAudit/load already expose an explicit visible failure state.
  } finally {
    els.retryDelivery.disabled = false;
    els.retryDelivery.textContent = 'Retry';
  }
}

els.auditButton.addEventListener('click', beginAudit);
els.action.addEventListener('click', () => transition(els.action.dataset.nextStage || 'capital-autopsy'));
for (const tab of els.tabs) {
  tab.addEventListener('click', () => {
    const target = tab.dataset.stage;
    if (!state.unlocked.has(target)) return;
    if (target === 'capital' && state.stage === 'market') return beginAudit();
    render(target);
  });
  tab.addEventListener('keydown', (event) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    const enabled = els.tabs.filter((item) => state.unlocked.has(item.dataset.stage));
    if (!enabled.length) return;
    const current = Math.max(0, enabled.indexOf(tab));
    let next = current;
    if (event.key === 'ArrowRight') next = (current + 1) % enabled.length;
    if (event.key === 'ArrowLeft') next = (current - 1 + enabled.length) % enabled.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = enabled.length - 1;
    event.preventDefault();
    enabled[next].focus();
    enabled[next].click();
  });
}
els.evidenceButton.addEventListener('click', () => openManagedDialog(els.evidenceDialog, els.evidenceButton));
els.evidenceClose.addEventListener('click', () => els.evidenceDialog.close());
els.evidenceDialog.addEventListener('click', (event) => {
  if (event.target === els.evidenceDialog) els.evidenceDialog.close();
});

els.tokenAutopsyClose.addEventListener('click', () => els.tokenAutopsyDialog.close());
els.tokenAutopsyDialog.addEventListener('click', (event) => {
  if (event.target === els.tokenAutopsyDialog) els.tokenAutopsyDialog.close();
});
els.copyClaim.addEventListener('click', copySupportedClaim);
els.winnerAuditFromAutopsy.addEventListener('click', () => {
  if (state.currentAutopsy) openWinnerAudit(state.currentAutopsy.poolAddress, els.winnerAuditFromAutopsy);
});
els.winnerAuditClose.addEventListener('click', () => els.winnerAuditDialog.close());
els.winnerAuditDialog.addEventListener('click', (event) => {
  if (event.target === els.winnerAuditDialog) els.winnerAuditDialog.close();
});
els.copyWinnerAudit.addEventListener('click', copyWinnerAuditText);
els.downloadWinnerAudit.addEventListener('click', downloadWinnerAuditCard);
els.retryDelivery.addEventListener('click', retryDelivery);

load().catch(() => {
  // The visible INCOMPLETE state is already rendered by selectAudit/load.
});

