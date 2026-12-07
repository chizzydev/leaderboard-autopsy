# Leaderboard Autopsy

**Check a price-winner story before you publish it.** For market analysts and data writers, Leaderboard Autopsy compares price appreciation with SOL left in the same launches’ Meteora curves.

In the completed **December 6, 2026** cohort, **20 of 20 price winners changed** when ranked by SOL left in curve. **17 of 20 remained** when checked against native Solana price. Price appreciation alone cannot support a claim about reserve leadership.

[Try production](https://leaderboard-autopsy-production.up.railway.app/) · [Public repository](https://github.com/chizzydev/leaderboard-autopsy) · [Exact Dec 6 evidence](https://leaderboard-autopsy-production.up.railway.app/audits/audit-2026-12-06.json)

[Inspect the worked proof](https://leaderboard-autopsy-production.up.railway.app/proof.html). The championship trust-chain changes are deployed; critical production assets were compared byte-for-byte with the promoted commit.

**Demo video:** not recorded or published. This remains a submission requirement. [Prepared 2:45 path](docs/DEMO-PATH.md).

## Try the editorial correction

Dec 6 → Check this leaderboard → SOL in curve → Solana check → Why. Inspect BUFFVAULT pool `AekSakWdLAn3KCovxPU44J1pN2zubYNkWV2xAmzvNQUL`: price #13, native price #19, native reserve #99, 8.498 SOL left at 30 seconds. Copy the supported claim or download Winner Audit. Both retain full pool identity, date, horizon, rank populations, caveat and exact evidence URL.

Scope: **140 selected; 14 graduated by 30 seconds; 126 ungraduated; 120 with usable market-price comparisons**. Board positions and Top 20 overlaps use the 120-pool common sample. Native SOL and native price ranks use all 126 ungraduated pools. Counts derive from each audit and horizon.

The previous Dec 3 audit remains available in history with its own **18/20 changed and 18/20 price agreement**, 127 ungraduated and 122 market-observable launches. No historical observations were replaced.

![Dec 6 live ranking reveal](docs/screenshots/dec6-ranking-reveal.jpg)

![Dec 6 live mobile proof](docs/screenshots/dec6-proof-mobile.jpg)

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

The focused advantage over a price-only dashboard is an identified replacement sentence that carries three measurements, populations and evidence. No claim of validated competitor inferiority is made.

## Publication and build chronology

The default is the completed Dec 6 audit; Dec 2, Dec 3 and the November 28–30 benchmark remain immutable history. A [genuine manually dispatched run](https://github.com/chizzydev/leaderboard-autopsy/actions/runs/47789899191) completed acquisition of all 140 pools, evidence sealing, analysis, outcome-blind publication and [exact-publication CI](https://github.com/chizzydev/leaderboard-autopsy/actions/runs/47807414885). It published commit `22031203051a635ea694d34dd09e200bbf3317ce`. Independent exact-fraction calculations reproduce the normalized-state overlaps and inversion counts at 30, 60 and 120 seconds.

**Daily scheduling remains disabled.** One successful manual run establishes the executed pipeline; it is not evidence of unattended daily reliability. The earlier missing-credential blocker is resolved. No further acquisition is required to view or verify the published result.

Public history begins Dec 4 with imported work; Dec 5 adds completed-audit/robustness work and Dec 7 adds Pump integration. This Dec 7 engineering round repairs populations, attribution, identity transport, evidence access and packaging. Observation dates are not build dates. The owner must substantiate any pre-December components and separate eligible December work before submission; repository history alone does not settle it.

Outstanding submission steps: public video below three minutes; owner eligibility, registration, one-track and final-form checks; required build-in-public post. The engineering branch and main were pushed normally and Railway deployed. No submission, social post or final recording was performed.

[Engineering history](docs/ENGINEERING-HISTORY.md) · [A–C ledger](docs/CHAMPIONSHIP-LEDGER.md)
