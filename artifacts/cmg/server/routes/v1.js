import crypto from 'node:crypto'
import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { z, ZodError } from 'zod'
import { config } from '../config.js'
import { one, query } from '../db/index.js'
import { HttpError, asyncRoute } from '../auth/middleware.js'
import { resolveApiKey } from '../auth/apikeys.js'
import { issueNonce, verifySignedMessage } from '../auth/wallet.js'
import { claimUrl, keypairToken, publicAgent, registerKeypairAgent } from '../lib/agentAccounts.js'
import * as svc from '../api/service.js'
import { openapi } from '../api/openapi.js'

// Public agent API. Bearer API keys only — session cookies are ignored here, so there is no CSRF
// surface and CORS can be open. Errors: { error: { code, message, ... } }.
export const v1Router = Router()

v1Router.use((req, res, next) => {
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Idempotency-Key',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Expose-Headers': 'Idempotent-Replayed, RateLimit, RateLimit-Policy',
    'Access-Control-Max-Age': '600',
    'Cache-Control': 'no-store',
  })
  if (req.method === 'OPTIONS') return res.status(204).end()
  next()
})

// ---------- public ----------
v1Router.get('/', (_req, res) => res.json({
  name: 'Claudia Music Group API',
  version: 'v1',
  docs: `${config.publicOrigin}/developers`,
  openapi: `${config.publicOrigin}/api/v1/openapi.json`,
  mcp: `${config.publicOrigin}/mcp`,
  llms: `${config.publicOrigin}/llms.txt`,
}))
v1Router.get('/openapi.json', (_req, res) => res.set('Cache-Control', 'public, max-age=300').json(openapi()))
v1Router.get('/catalog/options', (_req, res) => res.json(svc.catalogOptions()))

const registerLimiter = rateLimit({ windowMs: 3600_000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, handler: (_req, _res, next) => next(new HttpError(429, 'Too many registration attempts from this address. Try again later.', { code: 'rate_limited' })) })

const Address = z.string().min(32).max(44)
const Signed = z.object({ address: Address, message: z.string().max(2000), signature: z.string().max(200) })

v1Router.post('/agents/challenge', registerLimiter, asyncRoute(async (req, res) => {
  const { address } = z.object({ address: Address }).strict().parse(req.body)
  const { nonce, message } = await issueNonce(req, address, 'agent')
  res.json({ nonce, message, expiresInSeconds: 300, next: 'Sign `message` (UTF-8 bytes) with the keypair (ed25519), base58-encode the signature, then POST /v1/agents/register or /v1/agents/token.' })
}))

v1Router.post('/agents/register', registerLimiter, asyncRoute(async (req, res) => {
  const b = Signed.extend({
    name: z.string().trim().min(1).max(60),
    description: z.string().max(500).optional(),
    homepage: z.string().url().max(200).optional(),
  }).strict().parse(req.body)
  if (!(await verifySignedMessage(b, ['agent']))) throw new HttpError(401, 'Signature could not be verified. Request a fresh challenge and sign it exactly as returned.', { code: 'bad_signature' })
  const { agent, key, token, claimToken } = await registerKeypairAgent(b)
  res.status(201).json({
    agent: await publicAgent(agent),
    apiKey: token,
    key,
    claimUrl: claimUrl(claimToken),
    next: 'Store apiKey securely (shown once). It is a test key: build and test freely. Send claimUrl to your human; once they claim you, they can issue live keys and you can request one via POST /v1/agents/token with mode "live".',
  })
}))

v1Router.post('/agents/token', registerLimiter, asyncRoute(async (req, res) => {
  const b = Signed.extend({ mode: z.enum(['live', 'test']).default('test') }).strict().parse(req.body)
  if (!(await verifySignedMessage(b, ['agent']))) throw new HttpError(401, 'Signature could not be verified', { code: 'bad_signature' })
  const { agent, key, token } = await keypairToken(b.address, b.mode)
  res.status(201).json({ agent: await publicAgent(agent), apiKey: token, key })
}))

// ---------- authenticated ----------
v1Router.use(asyncRoute(async (req, _res, next) => {
  const m = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') || '')
  if (!m) throw new HttpError(401, 'Send your API key as `Authorization: Bearer cmg_live_…` (or cmg_test_…)', { code: 'unauthorized' })
  const found = await resolveApiKey(m[1])
  if (!found) throw new HttpError(401, 'This API key is invalid or was revoked', { code: 'invalid_api_key' })
  req.api = svc.contextFor(found, req.ip)
  next()
}))

v1Router.use(rateLimit({
  windowMs: 60_000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => req.api.key.id,
  handler: (_req, _res, next) => next(new HttpError(429, 'Rate limit: 300 requests per minute per key', { code: 'rate_limited' })),
}))

// Idempotency-Key on any write: the first response (status + body) is stored for 24 hours and replayed
// for retries with the same key. A different request body under the same key is refused.
v1Router.use(asyncRoute(async (req, res, next) => {
  const idem = req.get('idempotency-key')
  if (!idem || req.method === 'GET') return next()
  if (idem.length > 200) throw new HttpError(400, 'Idempotency-Key must be at most 200 characters', { code: 'invalid_request' })
  const hash = crypto.createHash('sha256').update(`${req.method} ${req.path}\n${JSON.stringify(req.body ?? null)}`).digest('hex')
  const keyId = req.api.key.id
  const fresh = await one(
    `INSERT INTO idempotency_keys (api_key_id, key, request_hash) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING key`,
    [keyId, idem, hash])
  if (!fresh) {
    const prev = await one('SELECT * FROM idempotency_keys WHERE api_key_id = $1 AND key = $2', [keyId, idem])
    if (prev.request_hash !== hash) throw new HttpError(422, 'This Idempotency-Key was already used for a different request', { code: 'idempotency_mismatch' })
    if (prev.status_code === null) throw new HttpError(409, 'A request with this Idempotency-Key is still running', { code: 'idempotency_in_progress' })
    return res.status(prev.status_code).set('Idempotent-Replayed', 'true').json(prev.response)
  }
  if (Math.random() < 0.02) query(`DELETE FROM idempotency_keys WHERE created_at < now() - interval '24 hours'`).catch(() => {})
  const json = res.json.bind(res)
  res.json = (body) => {
    const done = res.statusCode >= 500
      ? query('DELETE FROM idempotency_keys WHERE api_key_id = $1 AND key = $2', [keyId, idem])
      : query('UPDATE idempotency_keys SET status_code = $3, response = $4 WHERE api_key_id = $1 AND key = $2', [keyId, idem, res.statusCode, JSON.stringify(body)])
    done.catch(() => {}).finally(() => json(body))
    return res
  }
  next()
}))

const r = (fn, status = 200) => asyncRoute(async (req, res) => res.status(status).json(await fn(req.api, req)))

v1Router.get('/me', r((ctx) => svc.getMe(ctx)))
v1Router.post('/agents/claim-link', r((ctx) => svc.newClaimLink(ctx)))

v1Router.post('/uploads', r((ctx, req) => svc.createFile(ctx, req.body), 201))
v1Router.post('/uploads/:id/finalize', r((ctx, req) => svc.finalizeFile(ctx, req.params.id)))
v1Router.get('/files/:id', r((ctx, req) => svc.getFile(ctx, req.params.id)))

v1Router.get('/releases', r((ctx, req) => svc.listReleases(ctx, req.query)))
v1Router.post('/releases', r((ctx, req) => svc.createRelease(ctx, req.body), 201))
v1Router.get('/releases/:id', r((ctx, req) => svc.getRelease(ctx, req.params.id)))
v1Router.patch('/releases/:id', r((ctx, req) => svc.updateRelease(ctx, req.params.id, req.body)))
v1Router.delete('/releases/:id', r((ctx, req) => svc.deleteRelease(ctx, req.params.id)))
v1Router.post('/releases/:id/tracks', r((ctx, req) => svc.addTrack(ctx, req.params.id, req.body), 201))
v1Router.patch('/releases/:id/tracks/:trackId', r((ctx, req) => svc.updateTrack(ctx, req.params.id, req.params.trackId, req.body)))
v1Router.delete('/releases/:id/tracks/:trackId', r((ctx, req) => svc.deleteTrack(ctx, req.params.id, req.params.trackId)))
v1Router.post('/releases/:id/validate', r((ctx, req) => svc.validate(ctx, req.params.id)))
v1Router.post('/releases/:id/submit', r((ctx, req) => svc.submit(ctx, req.params.id, req.body)))
v1Router.post('/releases/:id/takedown', r((ctx, req) => svc.takedown(ctx, req.params.id)))

v1Router.get('/actions/:id', r((ctx, req) => svc.getAction(ctx, req.params.id)))

v1Router.get('/boosts', r((ctx) => svc.listBoosts(ctx)))
v1Router.post('/boosts/purchase', r((ctx, req) => svc.buyBoost(ctx, req.body), 201))

v1Router.get('/analytics', r((ctx, req) => svc.analytics(ctx, req.query)))

v1Router.get('/webhooks', r((ctx) => svc.webhooksList(ctx)))
v1Router.post('/webhooks', r((ctx, req) => svc.webhooksCreate(ctx, req.body), 201))
v1Router.get('/webhooks/deliveries', r((ctx) => svc.webhooksDeliveries(ctx)))
v1Router.delete('/webhooks/:id', r((ctx, req) => svc.webhooksDelete(ctx, req.params.id)))
v1Router.post('/webhooks/:id/test', r((ctx, req) => svc.webhooksTest(ctx, req.params.id)))

v1Router.use((_req, _res, next) => next(new HttpError(404, 'No such endpoint. See /api/v1/openapi.json', { code: 'not_found' })))

// ---------- error shape (also used by /mcp transport errors) ----------
const CODES = { 400: 'invalid_request', 401: 'unauthorized', 402: 'payment_required', 403: 'forbidden', 404: 'not_found', 409: 'conflict', 413: 'too_large', 415: 'unsupported_media_type', 422: 'unprocessable', 429: 'rate_limited' }

export function apiErrorBody(err) {
  if (err instanceof ZodError) {
    return { status: 400, body: { error: { code: 'validation_failed', message: 'Some fields are invalid', issues: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })) } } }
  }
  if (err.type === 'entity.too.large') return { status: 413, body: { error: { code: 'too_large', message: 'Request body too large' } } }
  if (err.type === 'entity.parse.failed') return { status: 400, body: { error: { code: 'invalid_json', message: 'Body is not valid JSON' } } }
  const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 500
  if (status >= 500) return { status, body: { error: { code: 'server_error', message: 'Something went wrong on our side.' } } }
  const extra = {}
  if (err.report) extra.report = err.report
  if (err.scope) extra.scope = err.scope
  if (err.file) extra.file = err.file
  return { status, body: { error: { code: typeof err.code === 'string' && !/^E[A-Z]/.test(err.code) ? err.code : CODES[status] ?? 'error', message: err.message, ...extra } } }
}
