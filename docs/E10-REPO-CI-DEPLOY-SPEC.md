# E10 — Repository, CI, Secret Scan, Clean Clone, Deployment

E10 changes delivery engineering only. It does not change the audit science or judge-facing product story.

## Contracts
- `npm ci` from a clean checkout is authoritative.
- `npm run ci` must pass secret scan + full product check + E10 verification.
- `.env` and `.env.*` never belong in git.
- The public website is served from `public/` by the repository-owned Node static server.
- Public deployment requires no CoinGecko or Solana runtime secret.
- Fresh acquisition credentials remain outside this static website.
- Railway runs `npm start`; the repository-owned server supplies the production security/cache headers.
- Audit/catalog JSON is `no-store`; E9's verified browser cache remains the explicit reliability layer.

## E10F Windows clean-clone repair

The first Windows host clean-clone gate exposed a repository transport defect: Git's `core.autocrlf` checkout converted LF text to CRLF, changing the raw bytes of the hash-locked E6B candidate and correctly tripping the immutable source SHA gate.

E10F does not normalize or relax that scientific hash. The repository now carries `.gitattributes` with canonical `eol=lf` for text and explicit binary exceptions. CI verifies the policy and the candidate's exact raw-byte SHA.

## E10R Railway deployment target

Railway is not a campaign deployment target. Railway Hobby is the canonical host.

Railway deployment uses:
- build: `npm run build:prod`
- start: `npm start`
- healthcheck: `/`
- Railway-injected `PORT`
- `0.0.0.0` binding in production
- zero public runtime secrets

The public Railway service must not receive CoinGecko, Helius, or Solana RPC credentials.
