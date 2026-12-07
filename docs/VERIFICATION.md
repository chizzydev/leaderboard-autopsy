# Verification

Leaderboard Autopsy exposes completed-audit evidence and downstream calculations. The December 6, 2026 audit is the worked example below.

## Acquisition, sealing and publication

The [completed acquisition workflow](https://github.com/chizzydev/leaderboard-autopsy/actions/runs/47789899191) acquired all 140 selected pools. The [evidence receipt](../data/verified-audits/2026-12-06/evidence-receipt.json) records 8,113 RPC calls, 144 CoinGecko evidence requests, one recovered transport retry and no pool errors.

Selection and evidence were locked before effect analysis. The [publication receipt](../data/verified-audits/2026-12-06/PUBLICATION-RECEIPT.json) records an outcome-blind publication gate: the headline was not a publication criterion. This establishes a completed manual run, not unattended daily reliability. Scheduling is intentionally disabled.

The evidence chain is available directly:

- [Cohort lock](../data/verified-audits/2026-12-06/cohort-lock.json) and [selection receipt](../data/verified-audits/2026-12-06/cohort-receipt.json).
- [Discovery inventory](../data/verified-audits/2026-12-06/cohort-discovery-inventory.csv), [hash order](../data/verified-audits/2026-12-06/cohort-hash-order.csv) and [static classification](../data/verified-audits/2026-12-06/cohort-static-classification.csv).
- [Evidence lock](../data/verified-audits/2026-12-06/evidence-lock.json), [normalized horizon states](../data/verified-audits/2026-12-06/pool-horizon-states.csv), [analysis results](../data/verified-audits/2026-12-06/analysis-results.json) and [result lock](../data/verified-audits/2026-12-06/analysis-result-lock.json).
- [Published audit](../public/audits/audit-2026-12-06.json) and [interactive proof](https://leaderboard-autopsy-production.up.railway.app/proof.html?audit=latest-audit-2026-12-06&pool=AekSakWdLAn3KCovxPU44J1pN2zubYNkWV2xAmzvNQUL).

## Independent normalized-state arithmetic

With Python 3, run:

```sh
python src/verify-normalized-audit.py 2026-12-06
```

The verifier reads the committed CSV directly and uses Python `Fraction` arithmetic, without project metric imports or network access. It reproduces these results:

| Horizon | Selected / ungraduated / market-observable | Graduated | Price winners outside reserve Top 20 | Native-price Top 20 overlap | Same-setup inversions / comparable pairs | Different-setup inversions / comparable pairs |
|---|---|---|---|---|---|---|
| 30s | 140 / 126 / 120 | 14 | 20/20 | 17/20 | 0/676 | 3,780/7,198 |
| 60s | 140 / 118 / 112 | 22 | 20/20 | 17/20 | 0/641 | 3,221/6,261 |
| 120s | 140 / 105 / 100 | 35 | 20/20 | 18/20 | 0/521 | 2,250/4,935 |

Both Top 20 membership comparisons use the same market-observable, ungraduated sample at each horizon. The native inversion calculation uses ungraduated native states. Individual native ranks in the product also include ungraduated launches without a usable market observation.

“20/20” means zero shared members between the price and reserve Top 20 sets. It does not mean every rank reversed, reserves fell, or one provider's prices were wrong.

## Repository checks

```sh
npm ci --ignore-scripts
npm run ci
```

Use Node.js 22 or newer. No credentials are needed for completed audits. CI rebuilds public derivatives, checks frozen scientific results and vendor hashes, exercises selection/publication and product contracts, and scans for secrets. The normalized-state Python calculation is an additional independent arithmetic check.

Earlier completed days and the locked benchmark retain their own artifacts and populations. The [audit index](../public/audits/index.json) identifies the available audits; they are not pooled into a stronger aggregate claim.

## What these checks establish

**Integrity:** locks and hashes detect changes to the referenced artifacts. They do not prove the original observations were true.

**Reproducibility:** committed normalized states permit independent downstream arithmetic. That calculation does not independently authenticate how those states were acquired.

**Upstream authenticity and replay:** original paid API responses and native checkpoints are not redistributed. Complete public source-to-state historical replay remains unavailable. Acquisition receipts document the executed pipeline within that boundary.

Price measures use different baselines. Graduated pools leave the risk set; observation availability and horizon membership vary. Pair counts contain dependent comparisons, and launch-setup composition affects the magnitude. Reserve stock is not demand, invested capital, profit, exit capacity or future quality. The result is descriptive, not causal or predictive.
