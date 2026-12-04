# E3J — Judge Experience Repair Specification

E3J exists because the first full screen recording of E3 exposed judge-facing defects that technical tests and static screenshots did not catch.

## Hard repairs

| Gate | Repair |
|---|---|
| J1 | Future Chain/Capital ranks are not shown in the initial Market board. |
| J2 | Hero CTA scrolls to the audit workspace and starts the audit payoff. |
| J3 | Guided story order is Market → Capital → Chain. Chain is initially locked. |
| J4 | The first Capital reveal keeps the original Market Top 20 and shows each Capital destination rank; 19 are OUT, one SURVIVES. |
| J5 | Internal `K` shorthand for Capital is removed from user-facing UI. |
| J6 | Market↔Chain language explicitly describes winner-set/rank agreement, not raw-return equality. |
| J7 | Primary user/job is stated above the fold: market analysts and data writers auditing a winner claim. |
| J8 | Result-lock jargon is demoted behind Evidence & Methodology. |
| J9 | Market and native return baselines are explained in-context. |
| J10 | Editorial/forensic visual language is preserved. |

## Additional hardening

- Capital-autopsy destination ranks stay visible on small screens.
- Capital and Chain comparisons both render a 20-position overlap strip.
- Chain Top-20 entries not present in Market Top-20 receive a `NEW VS MARKET` marker.
- The sole Capital Top-20 survivor from Market receives a `MARKET SURVIVOR` marker.
- Browser-visible signature values continue to be derived from sealed audit data, never hard-coded into `app.js`.

## Promotion policy

E3J may pass automated checks but is not considered judge-experience promoted until a real host screen recording is reviewed.
