# E5 — Fresh-Cohort Acquisition Pipeline

## Mission

E5 makes the frozen research method reusable without changing the sealed benchmark.

The public browser remains instant. It never performs native Solana reconstruction, CoinGecko range acquisition, historical transaction enumeration, or evidence sealing during a judge request.

## Production path

1. **Discovery** — collect new Solana pool identities and creation metadata.
2. **Static selection** — verify the frozen DBC eligibility rules and select deterministically by identity-only hash.
3. **Evidence acquisition** — run the migrated R3B worker against the selected cohort.
4. **Native reconstruction** — preserve the Meteora event/reserve chain and observation mapping.
5. **Audit compute** — E6 applies the frozen metric engine.
6. **Evidence seal** — hash every scientific input/output before publication.
7. **Public dataset build** — only a completed seal can become a public audit artifact.

## Frozen fresh-cohort contract

- Solana / Meteora DBC / wSOL quote.
- Migration threshold >= 1 SOL.
- Configured transfer fee = 0.
- SPL or Token-2022 only.
- Valid native state.
- Target = 140 eligible launches for one UTC date.
- Deterministic order = `SHA256(protocol_lock + YYYY-MM-DD + pool_address)`.
- 30s primary / 60s confirmatory / 120s sensitivity.
- CoinGecko market observation uses `include_anomalous=false`.
- Insufficient evidence becomes `INCOMPLETE`; it is never padded or manufactured.

## Sealed Benchmark vs Latest Audit

The Sealed Benchmark is immutable. E5 cannot overwrite it.

A fresh audit is a separate artifact. It may show a stronger effect, a weaker effect, or almost no inversion. That outcome is accepted as observed. The product proves reuse by applying the same frozen method, not by forcing the original result to repeat.

## Security repair

The research R3B v1.0.1 worker once wrote the full `SOLANA_RPC_URL` into `logs/run.log`. E5 migrates a copy of the research harness into a production worker workspace, patches the unsafe log sink, verifies no unsafe RPC log line remains, and leaves the original research runs untouched.

API values are never packaged into the public product.

## E5 / E6 boundary

E5 proves the acquisition pipeline and host migration.

E6 performs the first real fresh audit, seals it, and introduces `Latest Audit | Choose Date` to the public app.

Therefore E5 must report:

- `LIVE_NETWORK_RUN_PERFORMED=NO`
- `LATEST_AUDIT_PUBLISHED=NO`

That is deliberate, not incomplete engineering.


## E5F host-gate repair

The first E5 host preflight incorrectly required at least one RPC logger patch. That conflated the remediation action with the security invariant and rejected already-sanitized R3B source. E5F accepts either `PATCHED` or `ALREADY_SAFE`, but only when the migrated R3B source tree has zero unsafe direct `SOLANA_RPC_URL` log sinks. This does not weaken the gate; it makes the gate test the actual postcondition.
