# Railway deployment

Leaderboard Autopsy is deployed as a small Node web service on Railway.

## Production contract

- Source: public GitHub repository.
- Builder: Railway Railpack / Node.
- Install: `npm ci`.
- Build command: `npm run build:prod`.
- Start command: `npm start`.
- Healthcheck path: `/`.
- Public networking: generate a Railway `*.up.railway.app` domain.
- Runtime secrets: **none** for the public website.
- Railway injects `PORT`; `src/serve.mjs` binds to `0.0.0.0` whenever `PORT` is present.
- Audit/catalog JSON responses are `Cache-Control: no-store`.
- The local server supplies CSP, `X-Content-Type-Options`, and `Referrer-Policy` headers.

CoinGecko and Solana credentials are refresh-worker credentials only. They must not be added to the public Railway service.

## Dashboard settings

In the Railway service:

1. Connect the GitHub repository.
2. Set **Build Command** to `npm run build:prod`.
3. Set **Start Command** to `npm start`.
4. Set **Healthcheck Path** to `/`.
5. Generate a public domain under **Networking**.
6. Do not add `COINGECKO_API_KEY`, `SOLANA_RPC_URL`, or a Helius key to this service.

Run `npm run ci` before promotion and check the GitHub Actions CI result for the deployed commit.
