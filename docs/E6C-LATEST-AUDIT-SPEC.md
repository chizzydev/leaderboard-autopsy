# E6C — Latest Audit + Audit Selection

E6C turns the completed Dec 2 fresh audit into a judge-facing product surface without changing the sealed benchmark.

## What judges see

The website opens on **Latest Audit — Dec 2, 2026**. Judges can switch to **Sealed Benchmark — Nov 28–30, 2026** at any time.

Both audit sets use the same four plain-English stages:

1. **Price** — what CoinGecko trades showed.
2. **SOL in curve** — how much SOL remained in each launch curve after 30 seconds.
3. **Solana check** — whether Solana's own price ranking tells a different price-winner story.
4. **Why** — whether ordering stayed the same for launches using the same setup versus different setups.

## Fresh-audit result

Dec 2, 2026 UTC:

- 140 launches selected before outcome analysis.
- 125 remained active at 30 seconds.
- 121 were market-observable under the locked rules.
- 19 of the price Top 20 changed when ranked by SOL in the curve.
- 19 of the price Top 20 remained in Solana's native price Top 20.
- Same setup: 0% order changes over 552 comparable pairs.
- Different setups: 56.8848131166% order changes over 7,197 comparable pairs.

The result is published only as a **scoped completed audit**. It is not a universal Solana claim, a live market feed, or a trading signal.

## Separation rule

The fresh audit does not overwrite or merge with the sealed benchmark. The benchmark remains the immutable Nov 28–30 proof artifact. The fresh audit has its own cohort, evidence, and result locks.

## Provenance

- E6B candidate SHA-256: `2B93933A256EC49702BFE6200BD96409382B2C0FBD2EA4D4C21D28DDE5187112`
- Fresh cohort lock: `6CA283EFA90919FA619148E21AEFEDD63B9DA339512E0A25EC011F819932DE79`
- Fresh evidence lock: `266DA5C55A6ACA4BCED4EEA05395C0A16B82B3AD52DFFF9273369BA32E490F63`
- Fresh result lock: `C26C2D0F13789AA0D186556A30F2BDA479F5AC444C76C9D4F65AE61E3A025F4B`
- Sealed benchmark SHA-256 remains `70FA47D6C1D190F189D55E019171AF7C26DD233733255948F70F65FA8C80F7B5`.
