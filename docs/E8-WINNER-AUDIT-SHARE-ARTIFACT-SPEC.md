# E8 — Winner Audit + Share Artifact

## Product rule
E8 makes a completed audit easy to remember and share without adding a fifth primary stage. The judge path remains Price → SOL in curve → Solana check → Why.

## Winner Audit
Winner Audit is a secondary, token-level artifact derived only from the selected completed audit. It shows:
- Price rank
- SOL-in-curve rank
- Solana-native price rank
- audit-wide 19/20 context
- same-setup vs different-setup order-change result
- audit scope/date
- short cohort/evidence/result proof locks

The card uses the same token row and completed-audit metrics already available to Token Autopsy. It does not make a new API request and it does not recompute native evidence in the browser.

## Share artifact
The browser can generate a deterministic 1200×630 SVG from Winner Audit. The SVG contains the audit scope, rank story, mechanism context, attribution, proof locks and a non-trading boundary. It is generated locally from the selected completed audit.

The product also exposes one copyable plain-English share sentence. The sentence is scoped to the selected audit and never claims total demand, manipulation, CoinGecko error, prediction or trading advice.

## Non-goals
No fifth stage. No score. No recommendation. No prediction. No arbitrary token lookup. No screenshot service. No runtime API. No secret. No social-network SDK.
