import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import rateLimit from 'express-rate-limit'
import { ZodError } from 'zod'
import { config, ROOT } from './config.js'
import { initDb, closeDb } from './db/index.js'
import { clerkMiddlewareOrNoop } from './auth/clerk.js'
import { attachUser, csrfGuard, requireUser } from './auth/middleware.js'
import { authRouter } from './routes/auth.js'
import { meRouter } from './routes/me.js'
import { catalogRouter } from './routes/catalog.js'
import { filesRouter } from './routes/files.js'
import { agentsRouter } from './routes/agents.js'
import { moneyRouter } from './routes/money.js'
import { analyticsRouter, academyRouter, adminRouter, publicRouter } from './routes/misc.js'
import { publicPricing } from './lib/pricing.js'
import { stripeWebhook } from './lib/payments.js'
import { v1Router, apiErrorBody } from './routes/v1.js'
import { developerRouter } from './routes/developer.js'
import { mcpRouter } from './api/mcp.js'
import { agentDocs } from './api/llms.js'
import { startWebhookWorker } from './lib/webhooks.js'
import { resumeSandbox } from './lib/sandbox.js'

const dbName = await initDb()
const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1) // Replit terminates TLS in front of the app

const STORAGE_ORIGIN = 'https://storage.googleapis.com'
app.use(helmet({
  contentSecurityPolicy: config.isProd ? {
    useDefaults: true,
    directives: {
      'default-src': ["'self'"],
      'script-src': ["'self'", "'wasm-unsafe-eval'", 'https://*.clerk.accounts.dev', 'https://challenges.cloudflare.com'],
      'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com', 'https://fonts.reown.com'],
      'img-src': ["'self'", 'data:', 'blob:', 'https:'],
      'media-src': ["'self'", 'blob:', STORAGE_ORIGIN],
      'connect-src': ["'self'", 'https:', 'wss:'],
      'frame-src': ["'self'", 'https://challenges.cloudflare.com', 'https://verify.walletconnect.org', 'https://verify.walletconnect.com', 'https://secure.walletconnect.org'],
      'worker-src': ["'self'", 'blob:'],
      'object-src': ["'none'"],
      'base-uri': ["'self'"],
      'form-action': ["'self'", 'https://checkout.stripe.com'],
      'frame-ancestors': ["'none'"],
    },
  } : false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'same-site' },
}))

// Clerk's frontend API proxy + auth state must come before body parsers.
app.use(await clerkMiddlewareOrNoop())

// Stripe needs the raw body to verify webhook signatures.
app.post('/api/payments/stripe/webhook', express.raw({ type: 'application/json', limit: '1mb' }), async (req, res) => {
  try {
    res.json(await stripeWebhook(req.body, req.get('stripe-signature')))
  } catch (err) {
    res.status(400).json({ error: `Webhook error: ${err.message}` })
  }
})

app.use(cookieParser())
app.use('/api', express.json({ limit: '12mb' }))
app.use('/mcp', express.json({ limit: '4mb' }))

const limiter = (windowMs, limit) => rateLimit({ windowMs, limit, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Too many requests, slow down a little.' } })
app.use('/api', limiter(60_000, 600))
app.use('/api/auth', limiter(60_000, 30))
app.use('/api/uploads', limiter(60_000, 60))
app.use('/api/payments', limiter(60_000, 30))
app.use('/mcp', limiter(60_000, 600))

// Agent-readable docs (llms.txt convention) and a Claude skill file, generated with the live origin.
for (const [route, type] of [['/llms.txt', 'text/plain'], ['/llms-full.txt', 'text/plain'], ['/skill.md', 'text/markdown']]) {
  app.get(route, (_req, res) => res.type(`${type}; charset=utf-8`).set('Cache-Control', 'public, max-age=300').send(agentDocs(route)))
}

// Agent API (bearer keys, no cookies) and remote MCP server. Mounted before the cookie/CSRF stack.
app.use('/api/v1', v1Router)
app.use('/mcp', mcpRouter)

app.get('/api/health', (_req, res) => res.json({ ok: true, db: dbName }))
app.get('/api/config', (_req, res) => {
  res.json({
    clerkPublishableKey: config.clerk.publishableKey,
    reownProjectId: config.reownProjectId,
    solanaCluster: config.solana.cluster,
    devLogin: config.devLogin,
    publicOrigin: config.publicOrigin,
    aiEnabled: config.ai.enabled,
    storage: config.storage.replit ? 'replit' : 'local',
    payments: { stripe: Boolean(config.stripe.secretKey), solana: Boolean(config.solana.treasury) },
    pricing: publicPricing(),
  })
})

app.use('/api', attachUser, csrfGuard)
app.use('/api/auth', authRouter)
app.use('/api', publicRouter)
app.use('/api', filesRouter) // per-route auth: local signed-URL routes are token-authorized
app.use('/api/me', requireUser, meRouter)
app.use('/api/developer', developerRouter)
app.use('/api/admin', adminRouter)
app.use('/api', requireUser, catalogRouter, agentsRouter, moneyRouter, analyticsRouter, academyRouter)
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }))

// Production: serve the built SPA.
const dist = path.join(ROOT, 'dist')
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: '1h', setHeaders: (res, p) => { if (p.includes('/assets/')) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable') } }))
  app.get(/^(?!\/api\/|\/__clerk\/|\/mcp(\/|$)).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')))
}

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  if (req.originalUrl.startsWith('/api/v1') || req.originalUrl.startsWith('/mcp')) {
    const { status, body } = apiErrorBody(err)
    if (status >= 500) console.error(`[${req.method} ${req.path}]`, err)
    return res.status(status).json(body)
  }
  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'Some fields are invalid', issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) })
  }
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' })
  const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 500
  if (status >= 500) console.error(`[${req.method} ${req.path}]`, err)
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on our side.' : err.message, ...(err.report ? { report: err.report } : {}) })
})

const server = app.listen(config.port, '0.0.0.0', () => {
  startWebhookWorker()
  resumeSandbox().catch((err) => console.error('sandbox resume failed', err))
  console.log(`CMG API on :${config.port} · db=${dbName} · storage=${config.storage.replit ? 'replit' : 'local'} · clerk=${config.clerk.enabled} · ai=${config.ai.enabled ? config.ai.model : 'off'}`)
})

// Graceful shutdown: stop accepting requests, then close the DB (PGlite must flush to disk).
let closing = false
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    if (closing) return
    closing = true
    server.close()
    closeDb().finally(() => process.exit(0))
    setTimeout(() => process.exit(0), 5000).unref()
  })
}
