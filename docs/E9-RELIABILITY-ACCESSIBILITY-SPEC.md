# E9 — Reliability, caching, accessibility, responsive hardening

## Delivery contract

1. Network payloads are accepted only after matching the build-time SHA-256 resilience manifest.
2. Verified payloads are cached as exact text plus hash and save timestamp.
3. Network failure + verified cache => visible `STALE` state and Retry.
4. No verified cache => visible `INCOMPLETE` state and Retry.
5. Audit-switch failure never silently changes the current audit.
6. Browser cache never authorizes a new scientific claim; it only preserves a previously completed immutable audit.

## Accessibility contract

- Skip link reaches the audit workspace.
- Audit tabs support Left/Right/Home/End navigation with roving tabindex.
- Native dialogs retain Escape behavior and restore focus to their opener.
- Copy/save/recovery feedback uses polite live regions.
- Reduced-motion preference disables non-essential motion.

## Responsive contract

- 320px minimum layout remains usable.
- Audit controls stack without horizontal page overflow.
- Autopsy and Winner Audit cards collapse to one-column rank stories on narrow screens.
- Long addresses/hashes wrap instead of forcing horizontal overflow.
