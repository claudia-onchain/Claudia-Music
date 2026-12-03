# Platform + auth research (2026-10-13)

## Replit built-in Clerk Auth
- Separate from legacy "Replit Auth". Each app gets its own Clerk tenant, "Managed by Replit, owned by your app", Dev + Prod environments with **separate user stores**. Enabled by asking Replit Agent / Auth pane. Docs: https://docs.replit.com/features/auth-and-identity/clerk-auth
- Secrets: `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` (pk_test/sk_test in workspace; pk_live/sk_live on publish). No `VITE_` var — expose the publishable key to Vite ourselves (we serve it from `/api/config`).
- Clerk frontend API proxy: `clerkMiddleware({ frontendApiProxy: { enabled: true } })` mounted **before body parsers** (serves `/__clerk`).
- Managed tenant: SSO providers Google/GitHub/Apple/X only, toggle per environment in Auth pane → Configure → SSO providers. No MFA/phone/orgs. Whether email/password can be disabled in the managed tenant is **unverified** → we render only an X button and the server rejects users without an X external account.
- Production X sign-in needs your own X developer app (Configure → Production → Custom credentials).
- Packages: `@clerk/react` 6.17.8 (v6: `useSignIn()` → `{ signIn }`, `signIn.sso({ strategy: 'oauth_x', redirectUrl, redirectCallbackUrl })`, callback via `<HandleSSOCallback>`), `@clerk/express` 2.1.78 (`clerkMiddleware`, `getAuth(req)`, `clerkClient.users.getUser`). `requireAuth()` is deprecated.
- Strategy string is `oauth_x` (`oauth_twitter` is legacy OAuth 1.0a).

## Reown AppKit (Solana)
- `@reown/appkit` + `@reown/appkit-adapter-solana` 1.8.24; `createAppKit({ adapters: [new SolanaAdapter()], networks: [solana, solanaDevnet], projectId, metadata })`.
- Hooks from `@reown/appkit/react`: `useAppKit`, `useAppKitAccount`, `useAppKitProvider('solana')`, `useDisconnect`. `walletProvider.signMessage(Uint8Array)`.
- Must add domains (`*.replit.dev` dev URL, `*.replit.app`, custom) at dashboard.reown.com → Project Domains, else error APKT002.
- Heavy bundle → lazy-load. React 19 supported.
- Sign-in: server nonce (single use, 5 min), CAIP-122/SIWS-style message, verify ed25519 with `@noble/curves` + `bs58`.

## Replit App Storage
- Use `@google-cloud/storage` with the Replit sidecar (`http://127.0.0.1:1106`) external_account credentials. Sign URLs via `POST /object-storage/signed-object-url` (never `file.getSignedUrl()`).
- Env: `DEFAULT_OBJECT_STORAGE_BUCKET_ID`, `PRIVATE_OBJECT_DIR` (`/bucket/.private`), `PUBLIC_OBJECT_SEARCH_PATHS`.
- Buckets are always private; one project per bucket; dev and prod share the bucket. $0.03/GiB-month.
- `createReadStream({start,end})` supports ranges; signed GET URLs honour Range.

## Replit Postgres
- `DATABASE_URL`. Dev = Helium (PG16, no SSL). Prod = separate Neon-backed DB created on publish; `ssl: { rejectUnauthorized: false }` in production.

## Deployments
- `[deployment] deploymentTarget = "autoscale"`, `build`, `run`; listen on `0.0.0.0:$PORT`; one external port (80). Homepage must answer within 5 s.
- Filesystem is not persistent. **Autoscale request body cap reportedly 32 MiB** → large uploads must go direct-to-storage via signed PUT.

## Replit AI Integrations (Anthropic)
- `AI_INTEGRATIONS_ANTHROPIC_BASE_URL` + `AI_INTEGRATIONS_ANTHROPIC_API_KEY`, billed to Replit credits; Messages API only. Model list on 2026-10-02 did not yet include `claude-opus-5-5` → set `AI_MODEL` if needed.

## Node 24 permission model
- `--permission` stable; flags `--allow-fs-read/write`, `--allow-child-process`, `--allow-worker`, `--allow-addons`. **No network restriction in Node 24** (`--allow-net` is Node 25+). It's a seat belt, not a hard boundary → also strip env, cap memory/time, copy file to a private temp dir.
