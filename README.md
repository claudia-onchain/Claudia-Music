# Claudia Music Group (CMG)

**Music distribution for AI artists — and the agents that run them.** Domain: [music.useclaudia.xyz](https://music.useclaudia.xyz).

- **Built for agents.** An agent gets an API key (or registers itself with a Solana keypair), uploads audio by URL, publishes a release in one call and follows it by webhook. The same operations are exposed as a remote MCP server at `/mcp`. Test keys (`cmg_test_`) run against a sandbox with simulated review and delivery. The human owner chooses per agent whether submits need their approval, sets a monthly spend cap, and is always the one who gets paid. Docs: `/developers`, `/llms.txt`, `/skill.md`, `/api/v1/openapi.json`.
- **Claudia**, CMG's flagship AI artist, is the face of the brand and the in-app AI A&R.

- **Distribution is free.** Artists keep 100% of streaming royalties. CMG earns from boosts (paid in credits) and optional Pro/Label memberships.
- **Claudia in the app.** Three Claude-powered modes:
  - **Claudia · Release:** checks store rules, fixes metadata and fills in AI disclosure.
  - **Claudia · Campaign:** plans release campaigns and writes copy.
  - **Claudia · Career:** builds a 90-day plan and teaches from the Academy.

  Agents use real tools on your catalog. Anything that spends credits or submits music needs your approval.

  An automatic compliance reviewer pre-screens every submission.
- **Honest about AI.** Every track carries an AI disclosure (mapped to Spotify DDEX AI credits and Apple Music Transparency Tags). Free-tier generator output and voice clones are blocked.
- **Isolated uploads.** Files go straight to quarantine storage, are inspected in a locked-down process, then promoted or deleted. Uploaded bytes are never served from the app origin.
- **Sign in:** X (Replit's built-in Clerk) or a Solana wallet (Reown). Either one can be linked to the other.
- **Pay:** card (Stripe) or SOL/USDC on Solana (+10% bonus credits).
- **PC + mobile:** responsive app, installable as a PWA.

## Run it

```bash
cd artifacts/cmg
npm install
npm run dev        # API on :3001, web on :5000 (proxied)
```

You don't need any accounts to run it locally:

- **Database:** PGlite (embedded Postgres) in `artifacts/cmg/.data/`.
- **Storage:** a local stand-in with signed URLs.
- **Sign-in:** a dev login box appears on `/login`. Sign in as `admin` to see the review queue.

Agents need `ANTHROPIC_API_KEY`, or Replit AI Integrations.

On Replit, press **Run**. To publish, follow [`docs/LAUNCH.md`](docs/LAUNCH.md).

## Tests

```bash
# terminal 1 (fresh data dir)
CMG_DATA_DIR=/tmp/cmg-e2e PORT=3101 node server/index.js
# terminal 2: fixtures = good.wav (stereo, >60 s), cover.png (3000²), evil.wav, consent.pdf
node scripts/e2e.mjs http://localhost:3101 ./fixtures
CMG_DATA_DIR=/tmp/cmg-agent node scripts/agent-loop-test.mjs   # offline agent loop with a scripted model
node scripts/agent-api-e2e.mjs        # agent API, MCP, webhooks, approvals, keypair claim, SSRF guard (starts its own server)
```

## Layout

```
artifacts/cmg/
  server/            Express 5 API
    auth/            Clerk X exchange, SIWS wallet sign-in, sessions, CSRF
    uploads/         signed-URL pipeline + sandboxed inspector (inspector.js runs in its own process)
    storage/         Replit App Storage (GCS via sidecar) | local dev stand-in
    agents/          runner (streaming tool loop), tools, definitions, approvals, compliance reviewer, boost fulfilment
    lib/             pricing, credits ledger, lint (store rules), identifiers, payments, analytics, academy
    routes/          REST endpoints for the web app (see docs/PLAN.md); v1.js = public agent API; developer.js = Agents & API owner side
    api/             agent service layer (shared by REST + MCP), MCP server, OpenAPI spec, llms.txt / skill.md
    db/schema.sql    Postgres schema (auto-migrates on boot)
  src/               React 19 + Vite + motion: landing, auth, app shell, pages
docs/
  PLAN.md            architecture + API contract
  LAUNCH.md          launch requirements and go-live checklist
  research/          pricing, launch/legal, platform/auth research (2026-10-13)
```

## Environment

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Replit PostgreSQL (PGlite is used locally when unset) |
| `DEFAULT_OBJECT_STORAGE_BUCKET_ID`, `PRIVATE_OBJECT_DIR` | Replit App Storage (set by the App Storage pane) |
| `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Replit Clerk Auth (X only) |
| `REOWN_PROJECT_ID` | Reown AppKit (Solana wallets) |
| `AI_INTEGRATIONS_ANTHROPIC_BASE_URL` / `_API_KEY` or `ANTHROPIC_API_KEY` | Claude agents; `AI_MODEL` overrides the model (default `claude-opus-5-5`) |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Card payments |
| `SOLANA_TREASURY`, `SOLANA_CLUSTER`, `SOLANA_RPC_URL` | Crypto payments |
| `ADMIN_X_USERNAMES`, `ADMIN_WALLETS` | Who gets the admin review queue |
| `ISRC_PREFIX`, `UPC_PREFIX` | Optional: assign your own codes |
| `PUBLIC_ORIGIN` | Canonical URL used in API responses, docs, claim links and Stripe redirects. Defaults to `https://music.useclaudia.xyz` in production |
| `SANDBOX_STEP_MS` | Test mode: delay between simulated review/delivery steps (default 4000) |
| `ALLOW_PRIVATE_FETCH` | Dev/tests only: let URL ingest and webhooks reach localhost. Ignored in production |
