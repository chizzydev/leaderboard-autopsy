import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  buildRobustnessView,
  ROBUSTNESS_HORIZONS,
} from '../src/ui-model.mjs';

const root = resolve(import.meta.dirname, '..');

async function json(relative) {
  return JSON.parse(
    await readFile(
      resolve(root, relative),
      'utf8',
    ),
  );
}

function publicRelative(url) {
  return `public/${String(url).replace(/^\.\//, '')}`;
}

const index =
  await json(
    'public/audits/index.json',
  );

test('published audits expose sealed 30/60/120 robustness values without changing the math', async () => {
  assert.deepEqual(
    ROBUSTNESS_HORIZONS,
    [30, 60, 120],
  );

  for (const entry of index.audits) {
    const audit =
      await json(
        publicRelative(
          entry.audit_url,
        ),
      );

    const catalog =
      await json(
        publicRelative(
          entry.catalog_url,
        ),
      );

    for (const horizon of ROBUSTNESS_HORIZONS) {
      const sealed =
        audit.mechanism[
          String(horizon)
        ];

      assert.ok(
        sealed,
        `${entry.audit_id} missing ${horizon}s mechanism`,
      );

      const within =
        buildRobustnessView(
          audit,
          catalog,
          horizon,
          'within',
          entry,
        );

      const cross =
        buildRobustnessView(
          audit,
          catalog,
          horizon,
          'cross',
          entry,
        );

      assert.equal(
        within.within.rate,
        Number(
          sealed.within_config_inversion_rate,
        ),
      );

      assert.equal(
        within.within.pairs,
        Number(
          sealed.within_config_pairs,
        ),
      );

      assert.equal(
        cross.cross.rate,
        Number(
          sealed.cross_config_inversion_rate,
        ),
      );

      assert.equal(
        cross.cross.pairs,
        Number(
          sealed.cross_config_pairs,
        ),
      );

      assert.equal(
        cross.delta,
        Number(
          sealed.cross_minus_within,
        ),
      );
    }
  }
});

test('primary 30-second pair selection is deterministic for both setup classes', async () => {
  const latestEntry =
    index.audits.find(
      (entry) =>
        entry.audit_id ===
        index.default_audit_id,
    );

  const audit =
    await json(
      publicRelative(
        latestEntry.audit_url,
      ),
    );

  const catalog =
    await json(
      publicRelative(
        latestEntry.catalog_url,
      ),
    );

  for (const setup of ['within', 'cross']) {
    const first =
      buildRobustnessView(
        audit,
        catalog,
        30,
        setup,
        latestEntry,
      );

    const second =
      buildRobustnessView(
        audit,
        catalog,
        30,
        setup,
        latestEntry,
      );

    assert.deepEqual(
      first.pairExample?.poolAddresses,
      second.pairExample?.poolAddresses,
    );

    if (first.pairExample) {
      assert.match(
        first.pairExample.selectionRule,
        /outcome is not used to choose the example/i,
      );
    }
  }
});

test('pair selection does not search for a dramatic outcome', () => {
  const audit = {
    kind: 'latest_audit',
    cohort: {
      dates_utc: [
        '2026-12-03',
      ],
    },
    mechanism: {
      30: {
        within_config_pairs: 1,
        within_config_inversion_rate: 0,
        cross_config_pairs: 2,
        cross_config_inversion_rate: 0.5,
        cross_minus_within: 0.5,
      },
    },
    rows: [
      {
        pool_address: 'pool-a',
        economic_config_signature: 'setup-a',
        market_rank: 1,
        chain_rank: 2,
        capital_rank: 2,
      },
      {
        pool_address: 'pool-b',
        economic_config_signature: 'setup-b',
        market_rank: 2,
        chain_rank: 1,
        capital_rank: 1,
      },
      {
        pool_address: 'pool-c',
        economic_config_signature: 'setup-c',
        market_rank: 3,
        chain_rank: 3,
        capital_rank: 1,
      },
    ],
  };

  const view =
    buildRobustnessView(
      audit,
      {
        tokens: [],
      },
      30,
      'cross',
    );

  assert.deepEqual(
    view.pairExample.poolAddresses,
    [
      'pool-a',
      'pool-b',
    ],
  );

  assert.equal(
    view.pairExample.flipped,
    false,
  );

  assert.equal(
    view.pairExample.resultLabel,
    'ORDER STAYED THE SAME',
  );

  assert.match(
    view.pairExample.chainPriceOrderLabel,
    /pool-b.*ahead of.*pool-a/i,
  );

  assert.match(
    view.explanation,
    /between Solana price and SOL in curve/i,
  );
});

test('zero same-setup sealed inversion cannot render a flipped 30-second pair', async () => {
  const latestEntry =
    index.audits.find(
      (entry) =>
        entry.audit_id ===
        index.default_audit_id,
    );

  const audit =
    await json(
      publicRelative(
        latestEntry.audit_url,
      ),
    );

  const catalog =
    await json(
      publicRelative(
        latestEntry.catalog_url,
      ),
    );

  const view =
    buildRobustnessView(
      audit,
      catalog,
      30,
      'within',
      latestEntry,
    );

  assert.equal(
    view.within.rate,
    0,
  );

  assert.ok(
    view.pairExample,
    'Expected a deterministic same-setup primary pair.',
  );

  assert.equal(
    view.pairExample.flipped,
    false,
  );

  assert.equal(
    view.pairExample.resultLabel,
    'ORDER STAYED THE SAME',
  );
});

test('60-second and 120-second views refuse to invent pair-level evidence', async () => {
  const latestEntry =
    index.audits.find(
      (entry) =>
        entry.audit_id ===
        index.default_audit_id,
    );

  const audit =
    await json(
      publicRelative(
        latestEntry.audit_url,
      ),
    );

  const catalog =
    await json(
      publicRelative(
        latestEntry.catalog_url,
      ),
    );

  for (const horizon of [60, 120]) {
    const view =
      buildRobustnessView(
        audit,
        catalog,
        horizon,
        'cross',
        latestEntry,
      );

    assert.equal(
      view.pairExample,
      null,
    );

    assert.match(
      view.pairNote,
      /without inventing pair-level detail/i,
    );
  }
});

test('robustness copy contains an explicit causal boundary', async () => {
  const latestEntry =
    index.audits.find(
      (entry) =>
        entry.audit_id ===
        index.default_audit_id,
    );

  const audit =
    await json(
      publicRelative(
        latestEntry.audit_url,
      ),
    );

  const catalog =
    await json(
      publicRelative(
        latestEntry.catalog_url,
      ),
    );

  const view =
    buildRobustnessView(
      audit,
      catalog,
      30,
      'cross',
      latestEntry,
    );

  assert.match(
    view.boundary,
    /does not prove that launch setup caused the split/i,
  );

  assert.match(
    view.boundary,
    /what any token will do next/i,
  );
});

test('historical robustness keeps verified-audit semantics', async () => {
  const historicalEntry =
    index.audits.find(
      (entry) =>
        entry.kind ===
        'verified_audit',
    );

  assert.ok(
    historicalEntry,
    'Expected at least one previous verified audit.',
  );

  const audit =
    await json(
      publicRelative(
        historicalEntry.audit_url,
      ),
    );

  const catalog =
    await json(
      publicRelative(
        historicalEntry.catalog_url,
      ),
    );

  const view =
    buildRobustnessView(
      audit,
      catalog,
      30,
      'cross',
      historicalEntry,
    );

  assert.match(
    view.scopeLabel,
    /^VERIFIED AUDIT · /,
  );

  assert.doesNotMatch(
    view.scopeLabel,
    /LOCKED TEST SET/,
  );
});

test('unsupported robustness controls fail closed', async () => {
  const latestEntry =
    index.audits.find(
      (entry) =>
        entry.audit_id ===
        index.default_audit_id,
    );

  const audit =
    await json(
      publicRelative(
        latestEntry.audit_url,
      ),
    );

  const catalog =
    await json(
      publicRelative(
        latestEntry.catalog_url,
      ),
    );

  assert.throws(
    () =>
      buildRobustnessView(
        audit,
        catalog,
        45,
        'cross',
        latestEntry,
      ),
    /Unsupported robustness horizon/,
  );

  assert.throws(
    () =>
      buildRobustnessView(
        audit,
        catalog,
        30,
        'dramatic',
        latestEntry,
      ),
    /Unsupported robustness setup/,
  );
});
