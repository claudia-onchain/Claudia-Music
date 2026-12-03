import { Router } from 'express'
import { query } from '../db/index.js'
import { HttpError, asyncRoute, requireUser } from '../auth/middleware.js'
import { SCOPES, DEFAULT_SCOPES } from '../auth/apikeys.js'
import {
  claimAgent, createAgent, createKey, deleteAgent, listAgents, listKeys, mustOwnAgent, previewClaim, publicAgent, revokeKey, updateAgent,
} from '../lib/agentAccounts.js'
import { EVENTS, deleteEndpoint, listEndpoints, recentDeliveries } from '../lib/webhooks.js'
import { publicAction } from '../agents/actions.js'
import { serializeRelease } from '../lib/serialize.js'

// Owner side of "Agents & API": the signed-in person manages their agents, keys and webhooks,
// and claims agents that registered themselves with a keypair.
export const developerRouter = Router()

developerRouter.get('/meta', (_req, res) => res.json({ scopes: SCOPES, defaultScopes: DEFAULT_SCOPES, events: EVENTS }))

developerRouter.get('/claim/:token', asyncRoute(async (req, res) => {
  const p = await previewClaim(req.params.token)
  if (!p) throw new HttpError(404, 'This claim link is invalid or was already used')
  res.json(p)
}))

developerRouter.post('/claim', requireUser, asyncRoute(async (req, res) => {
  const a = await claimAgent(req.user, req.body?.token)
  res.json({ agent: await publicAgent(a) })
}))

developerRouter.use(requireUser)

developerRouter.get('/agents', asyncRoute(async (req, res) => {
  res.json({ agents: await listAgents(req.user) })
}))

developerRouter.post('/agents', asyncRoute(async (req, res) => {
  const a = await createAgent(req.user, req.body)
  res.status(201).json({ agent: await publicAgent(a, { withStats: true }) })
}))

developerRouter.get('/agents/:id', asyncRoute(async (req, res) => {
  const a = await mustOwnAgent(req.user, req.params.id)
  const [keys, webhooks, deliveries, releases, actions] = await Promise.all([
    listKeys(req.user, a.id),
    listEndpoints(a.id),
    recentDeliveries(a.id, 20),
    query('SELECT * FROM releases WHERE agent_id = $1 ORDER BY created_at DESC LIMIT 30', [a.id]),
    query(`SELECT a.*, ag.name AS agent_name FROM agent_actions a JOIN agent_accounts ag ON ag.id = a.agent_id WHERE a.agent_id = $1 ORDER BY a.created_at DESC LIMIT 30`, [a.id]),
  ])
  res.json({
    agent: await publicAgent(a, { withStats: true }),
    keys,
    webhooks,
    deliveries,
    releases: releases.map((r) => ({ id: r.id, title: r.title, status: r.status, sandbox: r.sandbox, releaseDate: serializeRelease(r).releaseDate, createdAt: r.created_at })),
    actions: actions.map(publicAction),
  })
}))

developerRouter.patch('/agents/:id', asyncRoute(async (req, res) => {
  const a = await updateAgent(req.user, req.params.id, req.body)
  res.json({ agent: await publicAgent(a, { withStats: true }) })
}))

developerRouter.delete('/agents/:id', asyncRoute(async (req, res) => {
  await deleteAgent(req.user, req.params.id)
  res.json({ ok: true })
}))

developerRouter.post('/agents/:id/keys', asyncRoute(async (req, res) => {
  res.status(201).json(await createKey(req.user, req.params.id, req.body))
}))

developerRouter.delete('/agents/:id/keys/:keyId', asyncRoute(async (req, res) => {
  await revokeKey(req.user, req.params.id, req.params.keyId)
  res.json({ ok: true })
}))

developerRouter.delete('/agents/:id/webhooks/:webhookId', asyncRoute(async (req, res) => {
  const a = await mustOwnAgent(req.user, req.params.id)
  await deleteEndpoint(a.id, req.params.webhookId)
  res.json({ ok: true })
}))
