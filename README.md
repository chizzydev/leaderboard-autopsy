# Leaderboard Autopsy

**Check whether a price-winner story still holds when the same Solana launches are ranked by native price and by SOL left in their launch curves.**

[Open the live product](https://leaderboard-autopsy-production.up.railway.app/) · [Verify the BUFFVAULT example](https://leaderboard-autopsy-production.up.railway.app/proof.html?audit=latest-audit-2026-12-06&pool=AekSakWdLAn3KCovxPU44J1pN2zubYNkWV2xAmzvNQUL)

## Key finding

In the completed **December 6, 2026** audit, 140 launches were selected. At 30 seconds, 126 were ungraduated and 120 had usable market-price observations. Within that same 120-launch comparison sample:

- **Zero shared members** between the CoinGecko price Top 20 and the Top 20 by SOL left in curve.
- **17 of the price Top 20** remained in the native Solana-price Top 20.

The two price measures mostly agreed on the leaders. Changing the measurement from price performance to reserve stock produced a different leaderboard.

**“20/20 changed” means all 20 price winners left the reserve Top 20.** It describes membership in two sets, not a reversal of every rank, a fall in reserves, or an error in CoinGecko's data.

## Why it matters

Price appreciation does not establish reserve leadership. Leaderboard Autopsy helps an analyst or data writer check that inference before publishing, then take away a scoped, sourced sentence and a link to the exact evidence.

## How it works

1. **Price:** inspect the launches leading by CoinGecko execution-price change.
2. **SOL in curve:** rank the same launches by remaining native quote reserves.
3. **Solana check:** compare a second price measure to distinguish price-source agreement from measurement disagreement.
4. **Why:** inspect launch setups, pair comparisons and the limits of the result.

**Claim Check** lets you choose any audited price Top 20 launch, compare its three ranks and copy a supported sentence with identity, populations, sources, observation warnings and proof. **Winner Audit** packages those measurements as a standalone SVG with attribution and a caveat. Previous completed audits remain available, with a collapsed comparison that keeps each day's population separate.

## Worked example: BUFFVAULT

At 30 seconds in the December 6 audit:

| Measurement | Rank | Population |
|---|---:|---|
| CoinGecko price change | **#13** | 120 market-observable, ungraduated launches |
| Native Solana price change | **#19** | 126 ungraduated launches |
| SOL left in curve | **#99** | 126 ungraduated launches; **8.498 SOL** left |

> In the Dec 6, 2026 audit, BUFFVAULT ranked #13 by CoinGecko price change, but #99 by SOL left in its Meteora curve after 30 seconds.

Exact pool: `AekSakWdLAn3KCovxPU44J1pN2zubYNkWV2xAmzvNQUL`.

[Inspect this launch's proof](https://leaderboard-autopsy-production.up.railway.app/proof.html?audit=latest-audit-2026-12-06&pool=AekSakWdLAn3KCovxPU44J1pN2zubYNkWV2xAmzvNQUL) · [Open the exported Winner Audit](docs/exports/buffvault-2026-12-06.svg)

## How Coingecko API is used

CoinGecko's megafilter provides pool discovery. Pool-trade observations, reconciled against native signatures and amounts, provide the first-to-last execution prices used for the market ranking. Cursor pagination and reconciliation determine which launches have usable observations.

Removing CoinGecko removes the market-price leaderboard and its comparison with native state. This is a custom ranking of a selected cohort, not an official CoinGecko gainers list or a whole-market ranking.

## How Solana is used

Finalized Solana history and decoded Meteora events/configuration state reconstruct each launch's native price and quote reserves. Native price supplies the second price check; native reserve state supplies SOL left in curve. CoinGecko price observations alone cannot establish that reserve measurement. The product is read-only and needs no wallet.

## Method

The locked method selects 140 eligible launches per completed UTC day using deterministic, outcome-blind hash ordering. The primary horizon is 30 seconds, with 60- and 120-second checks.

| Measure | Calculation |
|---|---|
| A — CoinGecko price change | Last reconciled execution price / first reconciled execution price − 1 |
| B — native price change | Native horizon price / configured starting price − 1 |
| C — SOL left in curve | Native quote reserve in lamports / 1,000,000,000 |

A and B use different baselines: their ranking agreement is compared, not their raw return percentages. Top 20 membership comparisons use the common market-observable, ungraduated sample. Individual native-price and reserve ranks use all ungraduated launches. Graduated pools are excluded rather than assigned zero reserves; each horizon has its own population.

The [public proof](https://leaderboard-autopsy-production.up.railway.app/proof.html?audit=latest-audit-2026-12-06) connects population, exact launch, measurements, formulas, Top 20 membership and limits. [Verification documentation](docs/VERIFICATION.md) links the underlying locks and normalized states.

## Verification

The December 6 pipeline acquired all 140 selected pools, sealed evidence before effect analysis and published through an outcome-blind gate. Independent Python exact-fraction recomputation reproduces downstream population counts, Top 20 overlaps and native inversion counts at **30, 60 and 120 seconds**.

```sh
python src/verify-normalized-audit.py 2026-12-06
```

This uses committed normalized states with no project metric imports or network calls. It does **not** independently authenticate the original paid API responses or native checkpoints. Hashes establish artifact integrity; public normalized-state reproduction is not complete historical upstream replay. See [Verification](docs/VERIFICATION.md) for evidence and boundaries.

## Run locally

Use **Node.js 22 or newer**; CI pins 22.16.0. No credentials are required to view, rebuild or test completed audits.

```sh
npm ci --ignore-scripts
npm run ci
npm run dev
```

Open [localhost:4173](http://127.0.0.1:4173/). The CI command rebuilds derived artifacts, verifies locked results, runs the tests and scans for secrets.

[`.env.example`](.env.example) documents credentials for optional **private new-day acquisition**, not the public website. The server does not automatically load that file. Unattended scheduling is intentionally disabled. For hosting, see [Railway deployment](docs/RAILWAY-DEPLOYMENT.md).

## Screenshots

### Product overview

![Product overview showing the price-versus-reserve result](docs/screenshots/product-overview.jpg)

### Claim Check

![BUFFVAULT Claim Check with three ranks and a supported sentence](docs/screenshots/claim-check.jpg)

### Winner Audit

![Rendered BUFFVAULT Winner Audit export](docs/screenshots/winner-audit.png)

### Mobile overview

![Mobile product overview with both Top 20 comparisons](docs/screenshots/mobile-overview.png)

## Limitations

- Remaining reserves are not invested capital, total demand, profit, executable exit capacity or future quality. This is descriptive evidence, not a trading signal or prediction.
- Results concern completed sampled cohorts. Separate days are not pooled into a whole-market estimate. Launch-setup composition, observation differences and changing horizon membership affect interpretation.
- Pairs share launches and are not independent experiments. Agreement within the same curve setup is expected from its monotonic relationship; it does not establish causation.
- Original paid API responses and native checkpoints are not redistributed here. Public artifacts support downstream calculations, subject to that upstream replay boundary.

## Attribution

**[Powered by CoinGecko API](https://www.coingecko.com/en/api/).** Native state: **Solana + Meteora**. Source attribution and evidence links accompany the product's publication outputs. No provider partnership or endorsement is claimed.
