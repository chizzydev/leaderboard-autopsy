# Leaderboard Autopsy

**Check a price-winner story before you publish it.** Leaderboard Autopsy helps market analysts and data writers turn a tempting leaderboard inference into an identified, sourced sentence.

In the completed **December 6, 2026** cohort, **none of the price Top 20 remained in the Top 20 by SOL left in curve**. Yet **17 of 20 stayed in the Top 20 by native Solana price**. Two price measures mostly agreed on the leaders. Asking about reserve stock produced a different list.

“20/20 changed” means **zero shared members between the price and reserve Top 20 sets**, within the same 120-launch comparison sample. It does not mean every rank reversed, CoinGecko was wrong, reserves fell or reserve leaders are better tokens.

[Try production](https://leaderboard-autopsy-production.up.railway.app/) · [Public repository](https://github.com/chizzydev/leaderboard-autopsy) · [Exact Dec 6 evidence](https://leaderboard-autopsy-production.up.railway.app/audits/audit-2026-12-06.json)

[Inspect the worked proof](https://leaderboard-autopsy-production.up.railway.app/proof.html?audit=latest-audit-2026-12-06). The championship candidate `3e0e039` was promoted normally on December 7 and verified against 12 critical production resources. [Championship gate](docs/CHAMPIONSHIP-GATE.md) records the hostile review and subsequent focused improvements; final delivery receipts identify the exact released revision.

**Demo video:** not recorded or published. This remains a submission requirement. [Prepared 2:45 path](docs/DEMO-PATH.md).

## One publication decision

The inference to check: “A top price winner, so it must also be a reserve leader.” This is an illustrative risk, not an allegation about a publisher.

**Check a claim → choose any price Top 20 launch → compare three measurements → copy sentence + evidence**. BUFFVAULT pool `AekSakWdLAn3KCovxPU44J1pN2zubYNkWV2xAmzvNQUL` provides a concrete example:

| CoinGecko price rank | Solana price rank | SOL-left rank |
|---|---|---|
| **#13** among 120 market-observable launches | **#19** among 126 ungraduated launches | **#99** among 126 ungraduated launches; **8.498 SOL** left |

The sentence: **“In the Dec 6, 2026 audit, BUFFVAULT ranked #13 by CoinGecko price change, but #99 by SOL left in its Meteora curve after 30 seconds.”**

Copied text adds identity, date, rank populations, the exact-launch proof link, source URL and caveat. Observation warnings follow the claim into proof and export. Winner Audit carries the same measurements into a standalone SVG. The proof link opens that exact launch. The four-stage **Price → SOL in curve → Solana check → Why** investigation remains available.

Scope: **140 selected; 14 graduated by 30 seconds; 126 ungraduated; 120 with usable market-price comparisons**. Board positions and Top 20 overlaps use the 120-pool common sample. Native SOL and native price ranks use all 126 ungraduated pools. Counts derive from each audit and horizon.

**Same locked method, separate completed days.** Dec 2: 19/20 leave the reserve Top 20, 19/20 stay in the native price Top 20 (121 compared). Dec 3: 18/20 leave, 18/20 stay (122 compared). Dec 6: 20/20 leave, 17/20 stay (120 compared). Each day selected 140 launches and excludes its own graduated/unobservable pools. The app exposes this in one collapsed comparison. No pooled trend or whole-market estimate is claimed; earlier audits and the benchmark remain available.

![Result-led opening](docs/screenshots/championship-opening.jpg)

![Claim Check and supported sentence](docs/screenshots/championship-claim-check.jpg)

![Actual downloaded SVG rendered in the browser](docs/screenshots/championship-export.jpg)

![390px opening: both comparisons visible together](docs/screenshots/championship-mobile-opening.png)

[Inspect the exported SVG itself](docs/exports/buffvault-2026-12-06.svg). This is a dated research figure, not a reusable market-data feed.

## Run locally

Node.js 22 or newer; CI pins 22.16.0. Viewing, rebuilding and testing completed audits need **no credentials**.

```sh
npm ci --ignore-scripts
npm run ci
npm run dev
```

Open `http://127.0.0.1:4173/`, then `/proof.html`. [`.env.example`](.env.example) documents optional private acquisition variables. The server does not automatically load that file; set variables in the private worker environment only when acquiring a new day. Never place keys in `public/`.

## How Coingecko API is used

CoinGecko megafilter supplies discovery. Reconciled pool trades supply first-to-last execution-price returns. Cursor pagination and signature/amount matching determine usable market observations. Removing CoinGecko removes the market ranking and comparison with native state. This is a custom cohort ranking, not an official gainers-screen capture.

[Powered by CoinGecko API](https://www.coingecko.com/en/api/). No partnership or endorsement is claimed.

## How Solana is used

Finalized history, decoded Meteora events and configuration identities reconstruct native prices and quote reserves. The native-price check separates price-source agreement from disagreement caused by measuring reserves instead. This is read-only onchain analysis; no wallet or transaction is needed.

## Verify the result

The live `/proof.html` follows population → exact launch → normalized measurements → formulas → overlap → limits. It calculates the headline from linked Top 20 arrays. `npm run ci` rebuilds derived artifacts, checks frozen results, tests population/identity contracts, scans credential patterns and checks source/browser-model identity.

Public artifacts permit downstream arithmetic reproduction. Original RPC checkpoints and paid API responses are not shipped; complete historical source-to-state replay remains unavailable publicly. Hashes are integrity references, not proof of empirical truth. Method and authorized reruns avoid assuming permission to redistribute reusable paid datasets.

For an independent check using Python's exact fractions and no project metric imports:

```sh
python src/verify-normalized-audit.py 2026-12-06
```

This recomputes population counts, both Top 20 overlaps and same/different-setup native inversion counts at all three horizons from the committed normalized states. It does not reauthenticate original source responses.

Historical Pump evidence exists locally. Its validation card is withheld from the judged product pending public derivation and rights review. No replacement cohort was acquired.

## Method and limits

- A: first-to-last reconciled execution-price return. B: native horizon price relative to configured start. C: quote reserve left at the horizon. A/B have different baselines; compare order, not raw percentages.
- Common-curve monotonicity makes within-setup agreement expected. The contribution is the measured magnitude and editorial consequence of mixing setups.
- Descriptive evidence does not establish cause. Configuration balance affects magnitude; pairs share launches and are not independent experiments. Graduated pools are excluded, not assigned zero SOL.
- Reserves are not capital invested, total demand, profit, executable exit capacity or future quality. Observation flags remain visible. No trading signal is claimed.

The focused advantage is a complete publication decision: a price-based inference, three checked measurements, an identified replacement sentence and its proof. [Current competitor comparison](docs/COMPETITOR-DIFFERENTIATION.md) records where visible rivals do better and what we can defend. No claim of validated competitor inferiority is made.

## Publication and build chronology

The default is the completed Dec 6 audit; Dec 2, Dec 3 and the November 28–30 benchmark remain immutable history. A [genuine manually dispatched run](https://github.com/chizzydev/leaderboard-autopsy/actions/runs/47789899191) completed acquisition of all 140 pools, evidence sealing, analysis, outcome-blind publication and [exact-publication CI](https://github.com/chizzydev/leaderboard-autopsy/actions/runs/47807414885). It published commit `22031203051a635ea694d34dd09e200bbf3317ce`. Independent exact-fraction calculations reproduce the normalized-state overlaps and inversion counts at 30, 60 and 120 seconds.

**Daily scheduling remains disabled.** One successful manual run establishes the executed pipeline; it is not evidence of unattended daily reliability. The earlier missing-credential blocker is resolved. No further acquisition is required to view or verify the published result.

Public history begins Dec 4 with substantial imported work. Dec 5 records completed-audit/robustness changes; Dec 7 records trust-chain improvements and the genuine Dec 6 publication. The December 7 championship work adds the publication workflow, selected-launch proof, standalone export and mobile comparison hierarchy. Historical Pump work remains withheld from the judged product. Observation dates are not build dates. [The chronology worksheet](docs/BUILD-CHRONOLOGY-WORKSHEET.md) separates dated commits from exact owner evidence still needed to substantiate pre-existing components and eligible December work.

Outstanding submission steps: public video below three minutes; owner eligibility, registration, one-track and final-form checks; required build-in-public post; rights/grant review; final deployed revision and signed-out link verification. The championship candidate was pushed normally and Railway deployed it; delivery is checked against the promoted commit. No submission, social post, final recording or schedule activation was performed.

[Engineering history](docs/ENGINEERING-HISTORY.md) · [A–C ledger](docs/CHAMPIONSHIP-LEDGER.md)
