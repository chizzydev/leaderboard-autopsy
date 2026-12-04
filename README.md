# Leaderboard Autopsy — E8

Leaderboard Autopsy checks whether the launches that look like the biggest price winners are also the launches with the most SOL still in their launch curves.

The judge-facing flow stays simple:

**Price → SOL in curve → Solana check → Why**

## What changed in E6C

E6C adds the first completed fresh audit to the product.

The site now opens on **Latest Audit — Dec 2, 2026** and lets the judge switch to the original **Locked Benchmark — Nov 28–30, 2026**.

These are separate audit sets. The fresh audit does not replace, merge with, or rewrite the benchmark.

### Latest Audit — Dec 2, 2026

- 140 launches selected before outcome analysis.
- 125 were still active at 30 seconds.
- 121 had enough market-visible trades for the Price comparison.
- 19 of the Price Top 20 changed when ranked by SOL in the curve.
- 19 of the Price Top 20 remained in Solana's native price Top 20.
- Same launch setup: 0% changed order over 552 comparable pairs.
- Different launch setups: 56.8848131166% changed order over 7,197 comparable pairs.

The result is shown only as a completed, scoped audit. It is not a universal Solana claim and not a trading signal.

## Why the fresh audit matters

The original 420-launch benchmark proved the idea on a locked test set. The Dec 2 audit asks the same question on a new completed day using the same analysis math.

That turns Leaderboard Autopsy from a one-off study into a repeatable audit product.

## Evidence chain

Fresh audit:

- Cohort lock: `6CA283EFA90919FA619148E21AEFEDD63B9DA339512E0A25EC011F819932DE79`
- Evidence lock: `266DA5C55A6ACA4BCED4EEA05395C0A16B82B3AD52DFFF9273369BA32E490F63`
- Result lock: `C26C2D0F13789AA0D186556A30F2BDA479F5AC444C76C9D4F65AE61E3A025F4B`
- E6B source candidate SHA-256: `2B93933A256EC49702BFE6200BD96409382B2C0FBD2EA4D4C21D28DDE5187112`

Original locked benchmark SHA-256 remains:

`70FA47D6C1D190F189D55E019171AF7C26DD233733255948F70F65FA8C80F7B5`

## Run locally

```powershell
npm run check
npm run dev
```

Then open:

`http://127.0.0.1:4173`

No CoinGecko or Solana secret is required for ordinary website viewing. The browser only reads completed audit artifacts.

## Heavy refresh boundary

Fresh acquisition remains outside the browser. CoinGecko and Solana credentials belong only to the refresh worker / CI environment. A failed refresh must never fabricate a live result or silently overwrite the last completed audit.

## Current gate

E7 is promoted. E8 adds Winner Audit and the local share artifact while preserving the four-stage judge path. Automated E8 verification and a host visual review are required before E8 promotion.


## E7 — Token Autopsy + Claim Check

E7 adds a secondary token-level inspection dialog without changing the four-stage judge path. Every displayed launch can open an autopsy with Price, SOL-in-curve and Solana-price ranks, activity counts, setup-group context, a copyable scoped claim, and explicit claim boundaries. It performs no runtime API calls.


## E8 — Winner Audit + share artifact

E8 turns any completed token autopsy into a one-glance Winner Audit. The card shows the Price rank, SOL-in-curve rank, Solana price check, the audit-wide 19/20 context, same-vs-different setup result, audit scope and short proof locks.

Winner Audit stays secondary to the main Price → SOL in curve → Solana check → Why flow. It adds no score, prediction, recommendation, runtime API call or fifth stage.

The browser can copy a scoped share sentence or save a deterministic 1200×630 SVG locally. The SVG is generated from the selected completed audit only; no screenshot service or external social SDK is used.


## E9 — Judge-day reliability

E9 hardens delivery without changing the scientific result or the four-stage story.

- Every browser audit/catalog payload is SHA-256 governed by `public/resilience-manifest.json`.
- Successful payloads are cached locally only after hash verification.
- If refresh fails and a verified cache exists, the UI says **Cached audit** / **STALE** and shows the cache age.
- If no verified copy exists, the UI enters **INCOMPLETE** and exposes Retry; it never manufactures a result.
- A failed audit switch preserves the currently verified audit and says so explicitly.
- Keyboard tab navigation, focus restoration, skip navigation, live status announcements, reduced-motion behavior, and narrow-screen layouts are hardened.

The public browser still performs no Solana/CoinGecko acquisition and holds no runtime API secrets.

## E10 — Repo, CI, clean clone and deployment

E10 makes the promoted product reproducible outside the campaign machine.

```bash
npm ci
npm run ci
npm run dev
```

Production deployment is static: build with `npm run build:prod` and publish `public/`.
The public site requires no CoinGecko or Solana runtime secret. Refresh credentials remain outside the website.

## E10R — Railway production deployment

The canonical deployment target is Railway Hobby.

Railway production settings:

- Build command: `npm run build:prod`
- Start command: `npm start`
- Healthcheck path: `/`
- Public website runtime secrets: none

Railway injects `PORT`; the server binds to `0.0.0.0` in that environment. CoinGecko and Solana RPC credentials remain outside the public website.
