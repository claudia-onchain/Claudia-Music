# Claudia Music Group: launch requirements

Status as of 2026-10-13. Sources and the detailed findings are in `docs/research/`. Items marked ⚠️ are the ones most likely to block launch.

## 0. The one decision that gates everything

⚠️ **Sign a distribution partner that accepts AI music in writing.** CMG can't deliver to Spotify or Apple directly. A new company plugs into a white-label or API distributor, and several of them now reject or restrict AI music:

| Partner | Fit |
|---|---|
| **LabelGrid** | Best fit found. Public REST API, accepts AI-assisted and AI-generated music with per-track disclosure, and maps that disclosure to Spotify DDEX AI fields and Apple Transparency Tags. Flat annual pricing (vendor-reported $1.4k–9k/yr). |
| **Symphonic** | Conditional. Accepts if the model is licensed and the track passes disclosure and fingerprint checks. API not confirmed. |
| SonoSuite, FUGA | AI stance unknown. Ask. |
| **Revelator** | ❌ Content policy excludes wholly or partially AI-generated material. |
| **CD Baby** | ❌ Bans AI music. |
| **Believe / TuneCore** | ❌ for Suno. Blocks tracks from unlicensed generators, Suno included, since 30 Apr 2026. |

**Ask every partner for:**
- written AI acceptance terms
- their position on Suno and Udio output
- API sandbox access
- minimums and revenue share
- the royalty statement format and payout/tax flow
- whether they assign ISRCs and UPCs

**Why a flat fee matters:** the pricing model (free distribution, artists keep 100%) only works with a flat-fee partner. With a revenue-share partner, fall back to Free at 95% and Pro at 100%.

**What's already in the app:** delivery is partner-neutral. The admin "delivery package" endpoint (`GET /api/admin/releases/:id/package`) produces a DDEX ERN-shaped JSON with AI disclosure, file hashes and deal terms. Wiring a partner means one adapter that posts this package and a webhook that calls the existing per-store status logic.

## 1. Replit setup (in this order)

1. **Database.** Open the Database pane. The `postgresql-16` module provisions `DATABASE_URL`, and the schema migrates itself on boot. Production gets its own database when you publish.
2. **App Storage.** In the App Storage pane, choose *Create new bucket*. This sets `DEFAULT_OBJECT_STORAGE_BUCKET_ID` and `PRIVATE_OBJECT_DIR`. In production the server refuses to start without it.
3. **Clerk Auth (X only).**
   - Ask Replit Agent or the Auth pane to enable **Clerk Auth**. This provisions `CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`.
   - In *Configure → SSO providers*, enable **X** and disable the others.
   - For production, create an X developer app and paste its credentials in *Configure → Production → Custom credentials*.
   - The app only renders an X button, and the server rejects any Clerk user without a linked X account.
   - ⚠️ It isn't confirmed whether the Replit-managed tenant lets you disable email/password at the API level. If that matters, connect your own Clerk app.
4. **Reown (Solana wallets).**
   - Create a project at dashboard.reown.com and set the `REOWN_PROJECT_ID` secret.
   - Add every domain under *Project Domains*: the `*.replit.dev` dev URL, `*.replit.app`, and your custom domain. Without this, wallets fail with error APKT002.
5. **AI agents.** Enable Replit **AI Integrations → Anthropic**, which provides `AI_INTEGRATIONS_ANTHROPIC_*` and bills to Replit credits. Alternatively set `ANTHROPIC_API_KEY`.
   - The default model is `claude-opus-5-5`.
   - Replit's integration model list (2 Oct 2026) didn't yet include it. If calls fail, set `AI_MODEL` to a model the integration lists.
   - With a direct API key the app also turns on server-side refusal fallbacks.
6. **Payments.**
   - **Cards:** set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. Point a Stripe webhook at `https://<domain>/api/payments/stripe/webhook` for `checkout.session.completed`.
   - **Crypto:** set `SOLANA_TREASURY` to the receiving wallet, `SOLANA_CLUSTER=mainnet`, and a paid `SOLANA_RPC_URL` (Helius, Triton or QuickNode; the public RPC is rate-limited).
7. **Admins.** Set `ADMIN_X_USERNAMES` (comma-separated, no @) and/or `ADMIN_WALLETS`.
8. **Identifiers (optional).**
   - `ISRC_PREFIX`: country plus registrant code, e.g. `QZWBE`. A US prefix is a one-time $95 at usisrc.org.
   - `UPC_PREFIX`: your GS1 company prefix.
   - Leave both empty to let the partner assign codes.
9. **Publish.** Deploy as Autoscale. `.replit` already has the build and run commands.
   - Uploads go straight from the browser to App Storage through signed URLs, so Autoscale's request-size cap (reportedly 32 MiB) doesn't apply.
   - Processing of each file still happens on the server: it downloads the file to `/tmp` and inspects it.
   - Move to a **Reserved VM** if you expect many simultaneous 200 MB+ WAVs.
10. **Deployment secrets.** Re-enter the secrets in *Publishing → Deployment secrets*. Replit's docs disagree on whether they sync automatically.

### 1b. Domain: music.useclaudia.xyz

1. In Replit *Deployments → Settings → Custom domain*, add `music.useclaudia.xyz`. Create the records Replit shows at your DNS host for `useclaudia.xyz` (an A record and a TXT verification record for the `music` subdomain).
2. Set the deployment secret `PUBLIC_ORIGIN=https://music.useclaudia.xyz`. It is also the production default, and it's what API responses, `/llms.txt`, the OpenAPI spec and agent claim links use.
3. Add `https://music.useclaudia.xyz` to Reown *Project Domains* and as an allowed origin and redirect URL in Clerk (production instance), and point the Stripe webhook at `https://music.useclaudia.xyz/api/payments/stripe/webhook`.
4. After the first deploy, check `https://music.useclaudia.xyz/api/v1`, `/llms.txt` and `/mcp` (should return 401 without a key).

### 1c. Agent API before launch

- ⚠️ Decide the **terms for agent operators**: the human owner warrants rights and disclosures for everything their agents submit, and is the payee. Add this to the Artist Distribution Agreement.
- ⚠️ Keypair self-registration is rate-limited per IP (20/hour). If spam shows up, add a proof-of-work or require a claim before any upload.
- Webhook delivery and URL ingest use an SSRF-guarded client (public IPs only, https, standard ports, re-checked per redirect). Keep `ALLOW_PRIVATE_FETCH` unset in production (it's ignored there anyway).
- Consider OAuth for the MCP server later, so MCP clients can connect without pasting a key.

## 2. Product and policy (must have)

The app already implements most of these (✅). The rest is for you or your lawyer.

**Release checks**
- ✅ Per-track AI disclosure: level, tools and plan, which elements used AI, human contribution, voice-of-a-real-person plus authorization, rights confirmations, and the AI-training opt-in/out. These map to DDEX AI fields and Apple Transparency Tags.
- ✅ Free-tier generator output is blocked (for example, Suno's free plan gives ownership to Suno). Udio gets a warning.
- ✅ Store-rule linting:
  - titles: no emoji, no "feat." in the title, no promo words, caps and spaces
  - artist names, copyright lines and release date lead time
  - preview start, ISRC format, explicit-lyrics check and split totals
  - release type versus track count
- ✅ Audio spec: WAV/FLAC, 16/24-bit, 44.1–192 kHz, stereo, 60 s to 30 min.
- ✅ Cover spec: square JPG/PNG, at least 3000 px and at most 10,000 px. The cover is re-encoded to clean sRGB JPEG.
- ✅ Anti-spam: monthly track caps per plan (8 / 40 / 200), duplicate-audio detection across accounts, and a 60-second minimum.

**Review and takedowns**
- ✅ Human review queue with an automatic AI compliance report: vision check of the cover, metadata, and disclosure consistency.
- ✅ Takedown requests and in-app account deletion (Apple 5.1.1(v), GDPR).
- ⚠️ **Audio fingerprinting** (Audible Magic, ACRCloud or Pex) to catch uploads of other people's music. The upload pipeline has a hook point after SHA-256 dedupe; add the vendor call there.

**Legal documents (for your lawyer)**
- ⚠️ **Terms of Service** and **Artist Distribution Agreement**. The agreement covers the non-exclusive license, AI warranties and indemnity, takedown rights, fraud-fee pass-through and clawback.
- ⚠️ **Privacy Policy** (GDPR/UK GDPR and CCPA/CPRA), DPAs with Clerk, Replit, Stripe and the partner, and a cookie notice for the EU.
- ⚠️ **AI and Acceptable Use policy page**: no voice clones without consent, no impersonation, no bought streams, honest disclosure.
- ⚠️ **DMCA agent** registered with the US Copyright Office ($6, renew every 3 years). Also a notice/counter-notice process and a repeat-infringer policy.
- ⚠️ **Age:** 13+ for an account, and 18+ (or guardian co-signature) to sign the distribution agreement and receive payouts.

## 3. Money

**What's built**
- ✅ Credits ledger: append-only and idempotent per payment.
- ✅ Boosts catalog with plan discounts.
- ✅ Stripe Checkout. Packs and memberships are one-time payments; plans extend `plan_renews_at`.
- ✅ Solana Pay-style SOL/USDC payments, verified on-chain by reference key, amount and treasury, with a +10% crypto bonus. **CMG never holds user funds.**

**Before launch**
- ⚠️ **Royalty payouts to artists are not built yet** and are required before you collect royalties:
  - Ingest partner statements; the analytics CSV importer is a start.
  - Keep a royalty ledger per user and per split.
  - Pay out through **Stripe Connect Express** or **Tipalti**. Either one collects W-9/W-8BEN and runs KYC.
  - Royalties are generally reported on 1099-MISC. Non-US payees face 30% withholding unless a treaty applies (Form 1042-S).
  - Confirm thresholds with a tax advisor.
- ⚠️ **No USDC payouts unless through a licensed provider.** Holding and sending stablecoins to users yourself can make CMG a money transmitter. Screen wallets against OFAC sanctions lists. Accepting crypto for credits, which is what's built, is the lower-risk direction.
- Hold a 60-day reserve on new accounts' royalties, and pass Spotify artificial-streaming fees through to the account that caused them.

**Should have:** move Stripe memberships to real subscriptions (Stripe Billing) with auto-renew and cancel.

## 4. Security (built, plus launch tasks)

**Built**
- **Isolated uploads.**
  - The browser uploads to `quarantine/<user>/<id>` with a 15-minute signed URL.
  - The server copies the file into a private 0700 temp directory and runs the inspector in a **separate Node process**. That process has the permission model on (it can read only the file, the inspector and `node_modules`), no write access, no child processes, an **empty environment** (no secrets), a 256 MB heap and a 60-second kill.
  - Magic bytes are checked, so the file extension and the browser's MIME type are ignored. Covers are re-encoded from decoded pixels, which kills polyglots, EXIF and trailing payloads.
  - Clean files are promoted to `clean/<user>/<id>.<ext>` with a server-set content type. Quarantine copies are deleted.
- **Serving.** Files are only reachable through 5-minute signed URLs on the storage origin, after an ownership check, never from the app origin. The local dev server mirrors this with `nosniff` and `sandbox` CSP.
- **Tenant isolation.** Every query is scoped by `user_id`. Agent tools take the user from the session, never from model input. Cross-account access returns 404.
- **Auth.**
  - X via Clerk, exchanged for an httpOnly `SameSite=Lax` session cookie that stores a SHA-256 of the token.
  - Wallet sign-in uses a server-built SIWS message with a single-use 5-minute nonce, consumed atomically before ed25519 verification, so replays are rejected.
- **CSRF.** A custom header is required on every mutation, plus a same-origin `Origin` check.
- **Headers and limits.** Helmet with a strict CSP in production, rate limits on auth, uploads and payments, zod validation on every input, and an audit log.
- **Agents.** They can edit **drafts only**. Spending credits and submitting releases need explicit approval cards. They can't tick legal confirmations.

**Tested** (`scripts/e2e.mjs`, 48 checks, all passing):
- HTML disguised as WAV rejected, polyglot PNG neutralised
- other users get 404s, duplicate audio from another account rejected
- forged and replayed wallet signatures rejected, CSRF blocked
- foreign ISRCs in CSV imports ignored

**Before launch**
- ⚠️ **External penetration test**, plus dependency scanning (`npm audit`, Dependabot).
- ⚠️ **Malware scanning.** ClamAV doesn't fit on Autoscale. Use a scanning API or a Reserved VM with clamd, called right after the inspector. Audio and images are re-encoded or never executed, so the risk is low, but do it for defence in depth.
- ⚠️ **OS-level sandbox.** Node 24's permission model doesn't block network access and isn't a hard boundary. On a Reserved VM, run the inspector under a separate Unix user or a container with no network.
- **Backups.** Replit Postgres plus a nightly `pg_dump` to a separate bucket or provider. App Storage has no versioning, so keep a second copy of masters.
- **Monitoring.** Error tracking such as Sentry, uptime checks, and alerting on 5xx and on payment or webhook failures.
- **Admin hygiene.** Admins sign in with X. Require 2FA on those X accounts, and review `audit_log`.
- **Incident response plan**, including the GDPR 72-hour breach notice.

## 5. Mobile

- **Now:** an installable **PWA** (manifest and service worker; the worker never caches `/api`). This works on iOS and Android with no store review.
- **Later, native wrappers (Capacitor):**
  - ⚠️ **Apple 4.8:** an app whose primary login is X must also offer **Sign in with Apple**. Enable Apple in Clerk before submitting.
  - **Apple 3.1.5:** wallet features need an Apple Developer **organization** account.
  - **Apple 3.1.1 / Google Play Billing:** credits and memberships bought *inside* the native app must use IAP or Play Billing. Keep purchases on the web (US link-outs are allowed) or add IAP.
  - **Google Play:** complete the blockchain-content declaration and provide an account-deletion URL. In-app deletion already exists.

## 6. Go-live checklist

- [ ] Partner signed; AI terms in writing; sandbox delivery tested end to end
- [ ] ToS, Distribution Agreement, Privacy, AI/AUP pages published and linked at signup
- [ ] DMCA agent registered
- [ ] All Replit secrets set in **deployment** secrets; Clerk production X credentials; Reown domains
- [ ] Stripe live keys and webhook; Solana treasury plus paid RPC on mainnet (test a $1 USDC purchase)
- [ ] Fingerprinting vendor wired in; malware scan; pen test done
- [ ] Royalty statements → ledger → Stripe Connect payouts (or launch as "royalty payouts start <date>" with a clear notice)
- [ ] Admin accounts configured; review SLA defined (fast-track under 24 h)
- [ ] Backups and restore drill; monitoring and alerts
- [ ] `node scripts/e2e.mjs` passes against staging

## 7. Pricing (live in the app)

Pricing lives in `server/lib/pricing.js`; the rationale is in `docs/research/pricing-research.md`.

- **Plans:** Free $0 (distribution, 100% royalties, 40 agent messages a month). Pro $7.99/mo or $69/yr. Label $24.99/mo or $229/yr.
- **Credits:** 1 credit = $1. Packs are 10 for $10, 30 for $27 and 75 for $60, with +10% when paying in SOL or USDC.
- **Boosts:** Fast-track 5 · Clearance Scan 2 · Promo Pack 5 · Cover concepts 1 · Career plan 3 · Curator pitch ×5 10 · AI mastering 4 · Smart link Pro 3 · Content ID 5/yr (+15% of income) · Visualizer 7.
- **Team-fulfilled boosts** are queued in the admin panel: curator pitch, mastering, Content ID and visualizer. **Each needs a vendor or partner before you sell it**: a mastering engine (e.g. a white-label API), a curator network, and Content ID through the partner. Hide any of them in `pricing.js` until it's ready.
