# Genuine Dec 6 audit validation

The credentialed pipeline succeeded through acquisition, evidence seal, analysis, outcome-blind publication, exact-commit CI and production delivery. This supersedes the earlier missing-credential blocker. It establishes one manually dispatched successful run; daily scheduling remains disabled.

- [Genuine workflow run 47789899191](https://github.com/chizzydev/leaderboard-autopsy/actions/runs/47789899191), starting revision `3c75c384d79f516e21bfd599de299befc5701cc2`.
- Publication `22031203051a635ea694d34dd09e200bbf3317ce`, parent `3c75c384d79f516e21bfd599de299befc5701cc2`.
- [Exact publication CI 47807414885](https://github.com/chizzydev/leaderboard-autopsy/actions/runs/47807414885): success. Post-publication local CI: 149/149.
- [Publication receipt](../data/verified-audits/2026-12-06/PUBLICATION-RECEIPT.json): outcome-blind gate true; headline used as gate false.
- [Evidence receipt](../data/verified-audits/2026-12-06/evidence-receipt.json): all 140 ACQUIRED, 8,113 RPC calls, 144 CoinGecko evidence requests, one recovered transport retry and no pool errors.
- [Cache-busted production asset hashes](remote-validation/2203120-assets.json): all 12 resources matched the publication commit, including the new audit and catalog. Earlier published audits are byte-identical.

The cancelled engineering attempt and successful replacement produced the identical cohort lock: `5C6EBF605A2AE630686CFB7D5AC99586159E5B8500178A6226CCF57D0ABB49FF`. The intervening repair isolated a backfill test's modeled history from future production entries. No scientific worker, acquisition rule, publication gate, selected date or observation was changed to improve a result.

## Independent normalized-state arithmetic

Run `python src/verify-normalized-audit.py 2026-12-06`. Python Fraction arithmetic uses the committed CSV directly, with no project metric imports and no network. It reproduces the following:

| Horizon | Selected / active / observable | Graduated | Price winners changed | Native-price overlap | Same-setup inversions / comparable pairs | Different-setup inversions / comparable pairs |
|---|---|---|---|---|---|---|
| 30s | 140 / 126 / 120 | 14 | 20/20 | 17/20 | 0/676 | 3,780/7,198 |
| 60s | 140 / 118 / 112 | 22 | 20/20 | 17/20 | 0/641 | 3,221/6,261 |
| 120s | 140 / 105 / 100 | 35 | 20/20 | 18/20 | 0/521 | 2,250/4,935 |

This verifies downstream arithmetic, not original upstream authenticity. Full public replay of original paid API responses/native checkpoints remains unavailable. Configuration composition, dependent pairs, changing horizon membership, observation flags, baseline differences and reserve-stock semantics continue to limit interpretation.

## Product checks

Production default is Dec 6. The full Price → SOL in curve → Solana check → Why sequence, later-horizon counts and proof were inspected. BUFFVAULT's actual copy action preserved pool `AekSakWdLAn3KCovxPU44J1pN2zubYNkWV2xAmzvNQUL`, Dec 6, 30s, ranks #13 / #99 / #19, population labels, source URL and caveat. At 390px, card identity wraps and the proof document's scroll width is 375px. Switching proof back to Dec 3 restores its own q/acc identity and 127/122 populations. Pump remains absent. No production browser fault injection was performed.

README, demo path and screenshots now describe the actual latest audit while retaining the Dec 3 story as historical evidence. No final video, social post or submission was published. Owner eligibility, build chronology, final-form details, license specifics and final pre-submission rule recheck remain open.
