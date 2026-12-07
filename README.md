# Leaderboard Autopsy

**Check a price-winner story before you publish it.** For market analysts and data writers, Leaderboard Autopsy compares price appreciation with SOL left in the same launches’ Meteora curves.

In the completed **December 3, 2026** cohort, **18 of 20 price winners changed** when ranked by SOL left in curve. **18 of 20 remained** when checked against native Solana price. Price appreciation alone cannot support a claim about reserve leadership.

[Try production](https://leaderboard-autopsy-production.up.railway.app/) · [Public repository](https://github.com/chizzydev/leaderboard-autopsy) · [Exact Dec 3 evidence](https://leaderboard-autopsy-production.up.railway.app/audits/audit-2026-12-03.json)

[Inspect the worked proof](https://leaderboard-autopsy-production.up.railway.app/proof.html). The championship trust-chain changes are deployed; critical production assets were compared byte-for-byte with the promoted commit.

**Demo video:** not recorded or published. This remains a submission requirement. [Prepared 2:45 path](docs/DEMO-PATH.md).

## Try the editorial correction

Dec 3 → Check this leaderboard → SOL in curve → Solana check → Why. Inspect q/acc pool `HTYgQdFZFLC8eDW4GR8EDH2qreLii1RxTbeverFR2ean`: price #11, native price #13, native reserve #102, 8.212 SOL left at 30 seconds. Copy the supported claim or download Winner Audit. Both retain full pool identity, date, horizon, rank populations, caveat and exact evidence URL.

Scope: **140 selected; 13 graduated by 30 seconds; 127 ungraduated; 122 with usable market-price comparisons**. Board positions and Top 20 overlaps use the 122-pool common sample. Native SOL and native price ranks use all 127 ungraduated pools. Counts are derived for each audit. Later horizons condition on pools still ungraduated.

![Current local ranking reveal](docs/screenshots/ranking-reveal.jpg)

![Current local proof entry point](docs/screenshots/proof.jpg)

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

Historical Pump evidence exists locally. Its validation card is withheld from the judged product pending public derivation and rights review. No replacement cohort was acquired.

## Method and limits

- A: first-to-last reconciled execution-price return. B: native horizon price relative to configured start. C: quote reserve left at the horizon. A/B have different baselines; compare order, not raw percentages.
- Common-curve monotonicity makes within-setup agreement expected. The contribution is the measured magnitude and editorial consequence of mixing setups.
- Descriptive evidence does not establish cause. Configuration balance affects magnitude; pairs share launches and are not independent experiments. Graduated pools are excluded, not assigned zero SOL.
- Reserves are not capital invested, total demand, profit, executable exit capacity or future quality. Observation flags remain visible. No trading signal is claimed.

The focused advantage over a price-only dashboard is an identified replacement sentence that carries three measurements, populations and evidence. No claim of validated competitor inferiority is made.

## Publication and build chronology

Dated Dec 2 and Dec 3 audits remain separate from the immutable November 28–30 benchmark. GitHub accepted the repaired Living Audit workflow and created its refresh job. Scheduling remains guarded; unattended daily publication has **not** been demonstrated. The authorized Dec 6 validation attempt stopped before acquisition because the workflow had no COINGECKO_API_KEY; SOLANA_RPC_URL was also empty. No seal or publication occurred. Repository credentials must be configured by the owner before another genuine validation.

Public history begins Dec 4 with imported work; Dec 5 adds completed-audit/robustness work and Dec 7 adds Pump integration. This Dec 7 engineering round repairs populations, attribution, identity transport, evidence access and packaging. Observation dates are not build dates. The owner must substantiate any pre-December components and separate eligible December work before submission; repository history alone does not settle it.

Outstanding submission steps: public video below three minutes; owner eligibility, registration, one-track and final-form checks; required build-in-public post. The engineering branch and main were pushed normally and Railway deployed. No submission, social post or final recording was performed.

[Engineering history](docs/ENGINEERING-HISTORY.md) · [A–C ledger](docs/CHAMPIONSHIP-LEDGER.md)
