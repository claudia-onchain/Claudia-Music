# Claudia Music Group (CMG) — build plan

CMG is a music distribution platform **for AI-made music only**. Distribution is **free (artists keep 100% of DSP royalties)**; revenue comes from **boosts, credits and an optional Pro/Label membership**. It is agentic: Claude-powered agents don't just chat — they inspect releases, fix metadata, plan campaigns and queue actions, with a human approval gate on anything that spends money or submits a release.

Research behind every decision lives in `docs/research/`.

## Product surface

| Area | What it does |
|---|---|
| Landing (`/`) | Existing CMG editorial site, updated for AI music, free distribution, boosts, pricing |
| Auth (`/login`) | **Continue with X** (Replit built-in Clerk, `oauth_x` only) or **Connect Solana wallet** (Reown AppKit, signed nonce). Link the other method later in Settings |
| Home (`/app`) | Greeting, release pipeline, agent inbox (pending approvals), credits, next academy lesson |
| Releases (`/app/releases`) | List + filters; create flow: *How many tracks?* → 5-step wizard (Cover Art → Main Info → Tracks & AI disclosure → Platforms & Schedule → Review & Submit) mirroring the reference screenshots |
| Release details (`/app/releases/:id`) | Tabs: Metadata · Track List · Platforms · Split · Analytics · Agent |
| Agents (`/app/agents`) | Release Agent, Campaign Agent, Career Coach. Streaming chat, live tool-call timeline, approval cards |
| Boosts (`/app/boosts`) | Boost catalog, credits balance, buy credits (card via Stripe Checkout, or SOL/USDC via Solana Pay-style transfer with +10% bonus) |
| Tools (`/app/tools`) | Loudness/peak meter (client Web Audio), cover-art checker, split calculator, release-date planner, ISRC/UPC validator, metadata style linter |
| Academy (`/app/academy`) | "How to become an artist" course: modules + lessons + progress |
| Analytics (`/app/analytics`) | Import distributor CSV reports → streams/revenue charts |
| Earnings (`/app/earnings`) | Royalty ledger + credit ledger |
| Settings (`/app/settings`) | Profile, linked X / wallets, delete account |
| Admin (`/app/admin`) | Review queue (agent compliance report + approve/reject), delivery status updates |

PC: sidebar layout (like the reference). Mobile: bottom tab bar + sheet menu, installable PWA.

## Architecture

```
artifacts/cmg/
  server/                  Express 5 API (ESM, plain JS)
    index.js               app bootstrap, static serving of dist/, security headers
    config.js              env parsing
    db/                    pg (DATABASE_URL) or PGlite fallback for local dev; schema.sql; migrations on boot
    auth/                  clerk.js (X), wallet.js (SIWS nonce/verify), session.js (own cookie for wallet users), middleware.js (req.user)
    storage/               replit.js (GCS via sidecar), local.js (disk, dev), index.js (pick)
    uploads/               pipeline.js (sign → finalize → inspect → promote), inspector.js (sandboxed child process)
    agents/                client.js (Anthropic), runner.js (streaming loop + approval gates), tools/*.js, prompts/*.js
    routes/                me, releases, tracks, files, agents, boosts, payments, analytics, academy, tools, admin
    lib/                   pricing.js, identifiers.js (ISRC/UPC), validation.js (metadata lint), genres.js, platforms.js
  src/                     React 19 + Vite + react-router + motion
    landing/               marketing site
    app/                   app shell + pages
    components/            UI kit
    lib/                   api client, auth, wallet (lazy Reown)
```

### Upload isolation (defence in depth)
1. Client asks `POST /api/uploads` `{kind: 'audio'|'cover', size, name}` → server checks quota/size, creates a `files` row (status `pending`), returns a **signed PUT URL** to `quarantine/<userId>/<fileId>` (15 min TTL). Large files never pass through Express.
2. Browser PUTs directly to App Storage.
3. `POST /api/uploads/:id/finalize` → server streams the object to a private temp dir (size-capped), then runs the **inspector child process**: `node --permission --allow-fs-read=<file>,<inspector>,<node_modules> --max-old-space-size=256`, `env: {}`, 60 s timeout, no write access, no child processes. It checks magic bytes, parses with `music-metadata` / `sharp`, enforces specs (WAV/FLAC 16/24-bit ≥44.1 kHz stereo, 60 s–20 min; cover square JPG/PNG ≥3000 px, ≤20 MB) and **re-encodes the cover to a fresh sRGB JPEG** (strips EXIF/polyglots).
4. Pass → SHA-256 dedupe check (same audio uploaded by another account = flagged) → promote to `clean/<userId>/<fileId>.<ext>` with server-set content type; quarantine object deleted. Fail → deleted, reason stored.
5. Files are only ever served through `GET /api/files/:id/url` (ownership check, or admin) → short-lived signed GET URL on the storage origin — never from the app origin. Original filenames are never used in storage paths.
6. Tenant isolation: every query is scoped by `user_id`; agents' tools receive the user from the server session, never from model input.

### Auth
- X users: Clerk session (via `@clerk/express` `clerkMiddleware` + `getAuth`). On first request we upsert `users` by `clerk_user_id` and require an X external account.
- Wallet users: `POST /api/auth/wallet/nonce` → sign SIWS message → `POST /api/auth/wallet/verify` → server verifies ed25519 signature, consumes nonce, upserts user by wallet, sets `cmg_session` httpOnly SameSite=Lax Secure cookie (random 32-byte token, SHA-256 stored).
- Linking: signed-in user can link a wallet (`/api/me/wallets/link`) or link X (sign in with X while a wallet session exists → merged if the X account isn't used elsewhere).
- Dev without Clerk keys: `DEV_LOGIN=1` enables a local-only dev sign-in.
- CSRF: SameSite=Lax cookies + all mutating `/api` requests require `X-CMG: 1` header and same-origin `Origin`.

### Agents (Claude, `@anthropic-ai/sdk`)
- Model `claude-opus-5-5` (override `AI_MODEL`), adaptive thinking, `effort: medium`, streaming manual loop with `eager_input_streaming` + zod validation, server-side refusal fallback on direct Anthropic API.
- Uses Replit AI Integrations env vars when present, else `ANTHROPIC_API_KEY`.
- Tools are scoped to the signed-in user. Read tools run immediately. Draft-edit tools run immediately on **drafts only**. Tools that spend credits, submit a release, or are irreversible create a **pending action** that the user approves in the UI.
- Agents: **Release Agent** (lint + fix metadata, AI disclosure, preview start, release date, readiness), **Campaign Agent** (release campaign plan as tasks, promo copy, boost recommendations → approvals), **Career Coach** (roadmap from Academy, goals, tasks). Plus an automatic **Compliance Reviewer** run on submit (vision check of cover art + disclosure + metadata) writing a report for the admin queue.
- Monthly agent message quota per plan.

### Payments
- Credits ledger (`credit_ledger`), never a mutable balance column alone.
- Card: Stripe Checkout (`STRIPE_SECRET_KEY`, webhook `STRIPE_WEBHOOK_SECRET`).
- Crypto: Solana Pay-style. Server creates intent with a unique reference key + treasury (`SOLANA_TREASURY`); client sends SOL or USDC transfer including the reference; server verifies on-chain via RPC (`SOLANA_RPC_URL`) and credits +10% bonus. No custody of user funds.

## API contract (JSON, all under `/api`, mutating requests need header `X-CMG: 1`)
- `GET /config` → `{ clerkPublishableKey, reownProjectId, solanaCluster, devLogin, features }`
- `GET /me` → `{ user, plan, credits, quotas, wallets, x }` (401 if signed out)
- `POST /auth/wallet/nonce` `{address}` → `{ nonce, message }`; `POST /auth/wallet/verify` `{address, message, signature}`; `POST /auth/logout`; `POST /auth/dev` `{name}` (dev only)
- `POST /me/wallets/link` `{address, message, signature}`; `DELETE /me/wallets/:address`; `PATCH /me` `{displayName, bio, ...}`; `DELETE /me` (account deletion)
- Artists: `GET/POST /artists`, `PATCH/DELETE /artists/:id`
- Releases: `GET /releases`, `POST /releases` `{type:'single'|'multi'}`, `GET/PATCH/DELETE /releases/:id`, `POST /releases/:id/validate` → lint report, `POST /releases/:id/submit`, `POST /releases/:id/takedown`
- Tracks: `POST /releases/:id/tracks`, `PATCH/DELETE /tracks/:id`, `POST /releases/:id/tracks/reorder`
- Splits: `PUT /tracks/:id/splits` `[{name, email, wallet, role, share}]`
- Uploads: `POST /uploads` `{kind, size, contentType}` → `{ fileId, uploadUrl, method:'PUT', headers }`; `POST /uploads/:id/finalize` → file; `GET /files/:id/url` → `{ url, expiresAt }`
- Agents: `GET /agents` (catalog), `GET /agents/threads`, `POST /agents/threads` `{agent, releaseId?}`, `GET /agents/threads/:id`, `POST /agents/threads/:id/messages` `{text}` → **SSE stream** events: `text`, `tool_start`, `tool_result`, `action_pending`, `done`, `error`; `POST /actions/:id/approve`, `POST /actions/:id/reject`, `GET /actions?status=pending`
- Tasks: `GET /tasks`, `PATCH /tasks/:id`
- Boosts/credits: `GET /boosts`, `POST /boosts/purchase` `{boostId, releaseId?}` (direct, user-initiated), `GET /credits/ledger`, `POST /payments/stripe/checkout` `{packId}`, `POST /payments/stripe/webhook`, `POST /payments/solana/intent` `{packId, currency:'SOL'|'USDC'}`, `POST /payments/solana/confirm` `{intentId, signature}`, `POST /membership` `{plan}`
- Analytics: `POST /analytics/import` (CSV text), `GET /analytics?releaseId&range`
- Academy: `GET /academy`, `POST /academy/lessons/:id/complete`
- Admin: `GET /admin/queue`, `POST /admin/releases/:id/decision` `{decision, note}`, `POST /admin/releases/:id/platforms` status updates

## Phases (in order)
1. Server core: config, db + schema, auth (Clerk X, wallet, dev), security middleware, storage, upload pipeline + inspector.
2. Catalog API: artists, releases, tracks, splits, validation/lint, identifiers, submit/review.
3. Agents: runner, tools, prompts, approvals, compliance reviewer.
4. Monetization: pricing, credits ledger, boosts, Stripe, Solana pay.
5. Frontend: design system, app shell (desktop + mobile), auth flows, wizard, release details, agents UI, boosts, tools, academy, analytics, settings, admin.
6. PWA, Replit config (`.replit` deployment, modules), README, LAUNCH.md.
7. Verify: boot locally with PGlite + local storage + dev login, exercise upload pipeline with real WAV/PNG and a malicious file, build passes.

## Agents platform (added 2026-10-17)

CMG is built for AI artists **and** the autonomous agents behind them.

**Identity.** `agent_accounts` belong to an owner user. Two ways in:
- Dashboard: the owner creates the agent (claimed immediately).
- Keypair: `POST /api/v1/agents/challenge` → sign → `POST /api/v1/agents/register`. A placeholder `agent_shell` user owns it, it gets a **test** key and a claim link (`/claim/:token`). Claiming moves every row the shell owned to the person and deletes the shell. Live keys need a claimed agent. Wallet nonces carry a `purpose` (login | link | agent) so signatures can't cross flows.

**Keys.** `cmg_live_…` / `cmg_test_…`, SHA-256 hashed, per-key scopes (`releases:read|write|submit`, `uploads:write`, `analytics:read`, `webhooks:manage`, `boosts:purchase` off by default). Bearer keys work only on `/api/v1` and `/mcp`; cookies are ignored there, so CORS is open and there is no CSRF surface. An admin's agent never gets admin reach (role pinned to artist).

**Scoping.** An agent sees only releases it created, in its key's mode. Test releases (`releases.sandbox`) never enter the admin queue or the owner's catalog, can't be pushed to real review, don't consume ISRC/UPC or monthly track quota, and walk a simulated lifecycle that fires real webhooks (`simulate` forces changes_requested / rejected).

**Autonomy.** `approval_policy` = `ask` (default) or `auto`. With `ask`, live submits and boost purchases create an `agent_actions` row (kinds `agent_submit_release`, `agent_purchase_boost`) that the owner approves in the existing approval cards; the agent gets `pending_approval` and later `action.approved|rejected`. Boosts must also fit `monthly_spend_cap`. Monthly track caps are shared by the owner and all their agents. Royalties always go to the owner.

**Surface.**
- REST `/api/v1` (routes/v1.js → api/service.js): one-call `POST /releases` (create + tracks + optional submit), PATCH release/track, validate, submit, takedown, uploads by `sourceUrl` (SSRF-guarded fetch) or signed PUT, approvals, boosts, analytics, webhooks. Errors `{error:{code,message,…}}`; lint issues carry camelCase `field` paths like `tracks[0].aiDisclosure.tools`. `Idempotency-Key` replays for 24 h. 300 req/min/key.
- MCP `/mcp` (api/mcp.js): stateless Streamable HTTP, 22 tools over the same service layer.
- Webhooks (lib/webhooks.js): per agent + mode, HMAC `CMG-Signature: t=…,v1=…`, exponential retry ×8, auto-disable after 50 consecutive failures.
- Docs: `/developers` (React), `/api/v1/openapi.json` (schemas generated from the zod validators), `/llms.txt`, `/llms-full.txt`, `/skill.md`.
- Owner UI: `/app/developer` (agents, keys shown once, scopes, policy, spend cap, releases, webhooks, approvals).

**Provenance.** The admin delivery package includes `provenance.operatedByAgent` / `agentId` / `agentName`.
