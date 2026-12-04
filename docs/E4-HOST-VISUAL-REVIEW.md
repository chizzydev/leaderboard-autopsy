# Long Tail — E4 Host Visual Review
Date: 2026-12-03
Artifact reviewed: LongTail(2).mp4
Duration reviewed: ~157 seconds
Decision: **E4 HOST VISUAL FAIL — DO NOT PROMOTE**

## Why E4 is blocked

E4 is technically strong, visually coherent, and scientifically disciplined. The Market → Capital → Chain sequence still works. The new Mechanism stage is based on the correct sealed result and the BARON / ROCKET cases are powerful.

However, E4 fails the newly frozen Plain-English Communication Standard. The product becomes most technical at the exact moment where the judge needs the simplest explanation.

The evidence is not the problem. The language is.

## What passed

- Editorial / forensic visual direction remains strong.
- Market → Capital shock still works.
- 19 of 20 changed is immediately understandable.
- Market → Chain control still works.
- 18 of 20 remain is immediately understandable.
- Repeated token symbols now include mint / pool context.
- Overlap strips use visible check / cross marks, not color alone.
- Sponsor-facing control wording is more neutral than E3.
- Mechanism evidence is scientifically scoped rather than universalized.
- BARON and ROCKET are deterministic, not hand-picked.

## Blocking plain-English failures

### 1. Mechanism reveal is written like a research paper

Current phrases include:

- “Meteora DBC economic-configuration comparison”
- “native-price versus retained-capital pair ordering”
- “sealed-cohort mechanism result”
- “0% within config. 51.53% across configs.”
- “pair inversion”
- “eligible pairs”
- “mechanism-conditioned”
- “cohort-scoped”

A smart non-specialist should not need to decode those phrases.

### 2. The meaning of 0% vs 51.53% is not obvious before the statistics appear

The first sentence should explain the human meaning:

> **When two launches used the same setup, their order did not flip. When they used different setups, the order flipped about half the time.**

Then show:

**Same launch setup — 0% changed order**  
**Different launch setups — 51.53% changed order**

Technical terminology can appear later in Methodology.

### 3. “Economic config” should not be public-first language

Use **launch setup** in the main UI.

The technical term “economic configuration” may appear in Evidence / Methodology.

### 4. “Pair inversion” should not be public-first language

Use **order flipped** or **switched order**.

Example:

> “Across different launch setups, the price order and SOL-kept order switched about half the time.”

### 5. Homepage is still too technical

Current opening includes:

- “economically comparable”
- “native price”
- “quote capital”
- “mechanism”
- “Comparability engine”
- “Sealed benchmark”
- “30s primary horizon”

These terms should not be the price of admission.

Recommended opening direction:

**Headline**
> Did the biggest price winners also keep the most SOL?

**Subhead**
> CoinGecko shows which launches rose fastest. Solana and Meteora show how much SOL stayed in each launch curve. We compare the two lists.

**Audience line**
> For analysts and writers checking whether a “top winners” list tells the full story.

Supporting badge:
> **Locked test set — 420 launches**

Time control:
> **First 30 seconds**

Technical equivalents can live behind Evidence & Methodology.

### 6. Capital screen still needs simpler wording

Instead of:
> “Original Market Top 20, mapped to native retained-SOL rank”

Prefer:
> **Where did the 20 price winners land when we ranked the same launches by SOL kept in their launch curves?**

Instead of:
> “Capital is native retained wSOL quote reserve at the same horizon.”

Prefer:
> **“SOL kept” means the SOL still held in the launch curve at the 30-second mark.**

Then keep the exact technical definition in Methodology.

### 7. Chain screen is scientifically correct but still dense

Current:
> “Native return uses the configured DBC start-price baseline. Compare winner-set and rank agreement with Market—not equality of raw percentages.”

Public-first rewrite:
> **This is a ranking check, not a percentage check. We use Solana’s own price state to see whether the same launches still appear near the top.**

Then technical baseline details go to Methodology.

### 8. Hero case labels are research language

Current:
- “DETERMINISTIC DEMOTION”
- “DETERMINISTIC PROMOTION”

Prefer:
- **Biggest drop**
- **Biggest rise**

Then a small proof label:
> **Chosen automatically using rules fixed before the results.**

### 9. BARON / ROCKET can become a much stronger human explanation

Current cards expose “native return”, “retained SOL”, and an economic-config hash.

The config hash is meaningless to most judges.

Better public-first story:

**BARON**
> Price rank: **#17 → SOL-kept rank: #357**  
> Price rose about **297%**.  
> Only **0.998 SOL** was still in its launch curve after 30 seconds.

**ROCKET**
> Price rank: **#304 → SOL-kept rank: #7**  
> Price rose only **7.61%**.  
> **40.03 SOL** was still in its launch curve after 30 seconds.

Technical native-return and config IDs can be expanded in Evidence.

### 10. Bottom caveat is too technical

Current wording about the Token-2022 population, `retained_sol`, protocol-native wSOL quote capital, true demand and future returns is correct but too dense.

Prefer:

> **This result comes from this tested set of Meteora launches, most of which used Token-2022. It does not prove that every Solana leaderboard behaves this way. “SOL kept” means SOL still held in the launch curve after 30 seconds—not total money spent and not a prediction of future returns.**

## Natural-flow timing finding

In the recording, the first Capital shock appears roughly 45–50 seconds after landing because the user naturally inspected the Market board before triggering the audit.

This is acceptable for exploratory use but too slow for the final demo.

The demo script must trigger the audit quickly. The website should also make the one-click payoff more tempting without leaking the result.

Suggested microcopy near the CTA:

> **Same 420 launches. One click. See whether the winners survive a different ranking.**

Do not reveal “19 of 20” before the click.

## Evidence modal

Current “Sealed before the verdict” is strong.

But the body can become simpler:

> **We chose the 420 launches and locked the rules before calculating any winner rankings. The full technical proof, hashes and methods are available in the repository.**

The result-lock hash can remain in a technical-details subsection rather than the default visual hierarchy.

## Recommended mechanism stage

### Why did the ranking split?

> **The launch setup changed the relationship between price and SOL kept.**

**Same launch setup**
> **0% changed order**  
> In 4,719 comparisons between launches using the same setup, the price order and SOL-kept order stayed the same.

**Different launch setups**
> **51.53% changed order**  
> In 74,284 comparisons across different setups, the order flipped about half the time.

Then a small technical link:
> “See exact method: native-price vs retained-capital pair ordering.”

This preserves the science while making the result understandable without prior DeFi knowledge.

## Promotion decision

**E4 automated status:** PASS  
**E4 host visual status:** FAIL  
**E4 promotion:** BLOCKED

### Next required round

**E4P — Plain-English Judge Repair**

E4P must:
1. Rewrite all public-first copy under the plain-English standard.
2. Keep technical definitions behind Methodology / Evidence.
3. Replace “config” with “launch setup” in the main UI.
4. Replace “pair inversion” with “order changed / switched order.”
5. Rewrite the homepage hook and subhead.
6. Rewrite Capital and Chain explanations.
7. Rewrite BARON / ROCKET as human stories.
8. Rewrite the mechanism reveal around meaning first, numbers second.
9. Rewrite caveats in plain English without weakening them.
10. Preserve every scientific invariant and all current tests.
11. Add copy-level tests for forbidden public jargon.
12. Return to host screen recording before promotion.

E5 remains blocked until E4P earns host visual PASS.
