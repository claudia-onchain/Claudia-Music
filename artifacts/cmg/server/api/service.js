import crypto from 'node:crypto'
import { z } from 'zod'
import { config } from '../config.js'
import { one, query, audit } from '../db/index.js'
import { HttpError } from '../auth/middleware.js'
import { SCOPES } from '../auth/apikeys.js'
import { ReleasePatch, TrackPatch, patchRelease, patchTrack } from '../routes/catalog.js'
import { EDITABLE, assertOwnFile, loadReleaseBundle, submitRelease } from '../lib/releases.js'
import { lintRelease, expectedType } from '../lib/lint.js'
import { serializeRelease, serializeTrack, toCamel } from '../lib/serialize.js'
import { GENRES, LANGUAGES, PLATFORMS, AI_TOOLS, AI_ELEMENTS, AI_LEVELS } from '../lib/catalog-data.js'
import { createUpload, finalizeUpload, ingestFromUrl, publicFile, signedFileUrl } from '../uploads/pipeline.js'
import { boostCatalogFor, purchaseBoost } from '../lib/boosts.js'
import { BOOSTS, PLANS, boostPrice } from '../lib/pricing.js'
import { balance, usage } from '../lib/credits.js'
import { summary as analyticsSummary } from '../lib/analytics.js'
import { proposeAgentAction, publicAction } from '../agents/actions.js'
import { agentSpentThisMonth, publicAgent, claimUrl, rotateClaimToken } from '../lib/agentAccounts.js'
import { EVENTS, createEndpoint, deleteEndpoint, emitEvent, listEndpoints, recentDeliveries } from '../lib/webhooks.js'
import { simulateReview, simulateTakedown } from '../lib/sandbox.js'

// Everything an external agent can do, shared by the REST API (/api/v1) and the MCP server (/mcp).
// ctx = { user, agent, key, mode: 'live' | 'test', sandbox: boolean, ip }
//  - user is the agent's owner, with role pinned to 'artist' so an admin's key never gets admin reach.
//  - an agent only sees releases it created, in the mode of the key it's using.

export function contextFor({ user, agent, key }, ip = null) {
  return { user: { ...user, role: 'artist' }, agent, key, mode: key.mode, sandbox: key.mode === 'test', ip }
}

export function requireScope(ctx, scope) {
  if (!ctx.key.scopes.includes(scope)) {
    throw new HttpError(403, `This key is missing the "${scope}" scope. The owner can create a key with it under Agents & API.`, { code: 'insufficient_scope', scope })
  }
}

const isUuid = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v ?? ''))

async function agentRelease(ctx, id) {
  if (!isUuid(id)) return null
  return one('SELECT * FROM releases WHERE id = $1 AND user_id = $2 AND agent_id = $3 AND sandbox = $4', [id, ctx.user.id, ctx.agent.id, ctx.sandbox])
}

async function mustAgentRelease(ctx, id) {
  const r = await agentRelease(ctx, id)
  if (!r) throw new HttpError(404, `Release not found${ctx.sandbox ? ' in test mode' : ''}. Agents can only see releases they created with a key of the same mode.`, { code: 'release_not_found' })
  return r
}

// ---------- shaping ----------
function fieldOf(path, trackIndex) {
  const camel = (rest) => rest.split('.').map(toCamel).join('.')
  if (path.startsWith('release.')) return camel(path.slice(8))
  const m = /^track:([^.]+)\.?(.*)$/.exec(path)
  if (m) return `tracks[${trackIndex[m[1]] ?? '?'}]${m[2] ? `.${camel(m[2])}` : ''}`
  return path
}

export function apiReport(report, tracks) {
  const idx = Object.fromEntries(tracks.map((t, i) => [t.id, i]))
  return {
    ready: report.ready,
    errors: report.errors,
    warnings: report.warnings,
    score: report.score,
    issues: report.issues.map((i) => ({ level: i.level, field: fieldOf(i.path, idx), message: i.message, ...(i.fix !== undefined ? { fix: i.fix } : {}) })),
  }
}

function apiRelease(b) {
  const out = serializeRelease(b.release, b)
  delete out.reviewReport
  delete out.smartlinkSlug
  out.smartLinkUrl = b.release.smartlink_slug && ['approved', 'delivered', 'live'].includes(b.release.status) ? `${config.publicOrigin}/r/${b.release.smartlink_slug}` : null
  return out
}

async function bundle(ctx, id) {
  const r = await mustAgentRelease(ctx, id)
  const b = await loadReleaseBundle(ctx.user, r.id)
  return { ...b, report: apiReport(lintRelease(b.release, b.tracks, b.files), b.tracks) }
}

function absolute(url) {
  return /^https?:\/\//.test(url) ? url : `${config.publicOrigin}${url}`
}

// ---------- account ----------
export async function getMe(ctx) {
  const plan = PLANS[ctx.user.plan] ?? PLANS.free
  const [tracks, spent, credits] = await Promise.all([usage(ctx.user.id, 'tracks'), agentSpentThisMonth(ctx.agent.id), balance(ctx.user.id)])
  const agent = await publicAgent(ctx.agent)
  return {
    agent,
    key: { id: ctx.key.id, name: ctx.key.name, mode: ctx.key.mode, scopes: ctx.key.scopes, hint: ctx.key.hint },
    owner: agent.claimed ? { displayName: ctx.user.display_name, xUsername: ctx.user.x_username, plan: plan.id } : null,
    limits: {
      tracksPerMonth: { used: tracks, limit: plan.tracksPerMonth, note: 'Shared by the owner and all of their agents (anti-spam).' },
      spend: { usedThisMonth: spent, cap: ctx.agent.monthly_spend_cap, credits },
    },
    ...(agent.claimed ? {} : { claim: { required: true, note: 'Live keys, store delivery and payouts unlock once a person claims this agent. Ask your human to open the claim link (POST /v1/agents/claim-link issues a fresh one).' } }),
  }
}

export async function newClaimLink(ctx) {
  const token = await rotateClaimToken(ctx.agent)
  return { claimUrl: claimUrl(token), note: 'Send this link to your human. It works once and replaces any previous link.' }
}

export function catalogOptions() {
  return {
    genres: GENRES,
    languages: LANGUAGES,
    platforms: PLATFORMS.map(({ id, name, group, default: d, aiReach }) => ({ id, name, group, default: d, aiReach })),
    aiTools: AI_TOOLS,
    aiElements: AI_ELEMENTS,
    aiLevels: AI_LEVELS,
    aiToolPlans: ['free', 'paid', 'enterprise', 'own_model'],
    writerRoles: ['composer', 'lyricist', 'composer_lyricist', 'arranger', 'producer'],
    artistRoles: ['main', 'featuring', 'remixer', 'producer'],
    events: EVENTS,
    scopes: SCOPES,
  }
}

// ---------- files ----------
export const UploadSlot = z.object({ kind: z.enum(['audio', 'cover', 'consent']), size: z.number().int().positive(), contentType: z.string().max(100) }).strict()
export const UploadIngest = z.object({ kind: z.enum(['audio', 'cover', 'consent']), sourceUrl: z.string().url().max(2000) }).strict()

export async function createFile(ctx, body) {
  requireScope(ctx, 'uploads:write')
  if (body?.sourceUrl !== undefined) {
    const b = UploadIngest.parse(body)
    const f = await ingestFromUrl(ctx.user, { ...b, agentId: ctx.agent.id })
    if (f.status === 'rejected') throw new HttpError(422, f.reject_reason || 'File rejected', { code: 'file_rejected', file: publicFile(f) })
    return { file: publicFile(f) }
  }
  const b = UploadSlot.parse(body)
  const slot = await createUpload(ctx.user, { ...b, agentId: ctx.agent.id })
  return {
    file: { id: slot.fileId, kind: b.kind, status: 'pending' },
    upload: { url: absolute(slot.uploadUrl), method: slot.method, headers: slot.headers, expiresInSeconds: 900 },
    next: `PUT the bytes to upload.url, then POST /v1/uploads/${slot.fileId}/finalize`,
  }
}

export async function finalizeFile(ctx, id) {
  requireScope(ctx, 'uploads:write')
  if (!isUuid(id)) throw new HttpError(404, 'Upload not found')
  const f = await finalizeUpload(ctx.user, id)
  if (f.status === 'rejected') throw new HttpError(422, f.reject_reason || 'File rejected', { code: 'file_rejected', file: publicFile(f) })
  return { file: publicFile(f) }
}

export async function getFile(ctx, id) {
  requireScope(ctx, 'releases:read')
  if (!isUuid(id)) throw new HttpError(404, 'File not found')
  const f = await one('SELECT * FROM files WHERE id = $1 AND user_id = $2', [id, ctx.user.id])
  if (!f) throw new HttpError(404, 'File not found')
  const out = { file: publicFile(f) }
  if (f.status === 'ready') out.download = await signedFileUrl(ctx.user, f.id).then((d) => ({ ...d, url: absolute(d.url) }))
  return out
}

// ---------- releases ----------
export async function listReleases(ctx, { status, limit = 50 } = {}) {
  requireScope(ctx, 'releases:read')
  const n = Math.min(Math.max(Number(limit) || 50, 1), 100)
  const rows = await query(
    `SELECT * FROM releases WHERE user_id = $1 AND agent_id = $2 AND sandbox = $3 ${status ? 'AND status = $5' : ''} ORDER BY created_at DESC LIMIT $4`,
    status ? [ctx.user.id, ctx.agent.id, ctx.sandbox, n, String(status)] : [ctx.user.id, ctx.agent.id, ctx.sandbox, n],
  )
  return { releases: rows.map((r) => ({ ...serializeRelease(r), reviewReport: undefined, smartlinkSlug: undefined })) }
}

export async function getRelease(ctx, id) {
  requireScope(ctx, 'releases:read')
  const b = await bundle(ctx, id)
  const pending = await query(`SELECT * FROM agent_actions WHERE agent_id = $1 AND status = 'pending' AND input->>'releaseId' = $2`, [ctx.agent.id, b.release.id])
  return { release: apiRelease(b), report: b.report, pendingApprovals: pending.map(publicAction) }
}

export const CreateRelease = ReleasePatch.extend({
  tracks: z.array(TrackPatch).min(1).max(40),
  submit: z.boolean().optional(),
  simulate: z.enum(['live', 'changes_requested', 'rejected']).optional(),
}).strict()

export async function createRelease(ctx, body) {
  requireScope(ctx, 'releases:write')
  const { tracks, submit, simulate, ...rel } = CreateRelease.parse(body)
  if (submit) requireScope(ctx, 'releases:submit')
  const drafts = await one(`SELECT count(*)::int AS n FROM releases WHERE agent_id = $1 AND sandbox = $2 AND status = 'draft'`, [ctx.agent.id, ctx.sandbox])
  if (drafts.n >= 25) throw new HttpError(429, 'This agent has 25 drafts in this mode. Submit or delete some first.', { code: 'too_many_drafts' })

  // Check every referenced file before writing anything, so a bad id doesn't leave a half-made draft.
  if (rel.coverFileId) await assertOwnFile(ctx.user, rel.coverFileId, 'cover')
  for (const t of tracks) if (t.audioFileId) await assertOwnFile(ctx.user, t.audioFileId, 'audio')

  const year = new Date().getUTCFullYear()
  const artists = rel.artists?.length ? rel.artists : [{ name: ctx.agent.name, role: 'main' }]
  const main = artists.find((a) => (a.role || 'main') === 'main')?.name ?? ctx.agent.name
  const audioIds = tracks.map((t) => t.audioFileId).filter(Boolean)
  const durations = audioIds.length ? await query('SELECT id, meta FROM files WHERE id = ANY($1::uuid[])', [audioIds]) : []
  const totalMs = durations.reduce((n, f) => n + (f.meta?.durationMs || 0), 0)
  const defaults = {
    type: expectedType(tracks.length, totalMs),
    artists,
    cLineYear: year, cLine: main, pLineYear: year, pLine: main,
    platforms: PLATFORMS.filter((p) => p.default).map((p) => p.id),
    releaseDate: new Date(Date.now() + 28 * 86400_000).toISOString().slice(0, 10),
  }
  const r = await one(
    `INSERT INTO releases (user_id, agent_id, sandbox, multi) VALUES ($1, $2, $3, $4) RETURNING *`,
    [ctx.user.id, ctx.agent.id, ctx.sandbox, tracks.length > 1],
  )
  try {
    await patchRelease(ctx.user, r.id, { ...defaults, ...rel })
    for (const [i, t] of tracks.entries()) {
      const row = await one(
        `INSERT INTO tracks (release_id, user_id, position, artists, language, primary_genre, p_line_year, p_line) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [r.id, ctx.user.id, i + 1, JSON.stringify(artists), rel.language ?? 'English', rel.primaryGenre ?? '', rel.pLineYear ?? year, rel.pLine ?? main],
      )
      await patchTrack(ctx.user, row.id, t)
    }
  } catch (err) {
    await query('DELETE FROM releases WHERE id = $1', [r.id])
    throw err
  }
  await audit(ctx.user.id, 'release.created', { releaseId: r.id, agentId: ctx.agent.id, sandbox: ctx.sandbox })
  let submission = null
  if (submit) submission = await submitForAgent(ctx, r.id, { simulate, quiet: true })
  const out = await getRelease(ctx, r.id)
  return { ...out, submission: submission ?? { status: 'draft' } }
}

export async function updateRelease(ctx, id, body) {
  requireScope(ctx, 'releases:write')
  const r = await mustAgentRelease(ctx, id)
  await patchRelease(ctx.user, r.id, body)
  return getRelease(ctx, r.id)
}

export async function deleteRelease(ctx, id) {
  requireScope(ctx, 'releases:write')
  const r = await mustAgentRelease(ctx, id)
  if (!['draft', 'rejected', 'changes_requested'].includes(r.status)) throw new HttpError(409, 'Only drafts can be deleted. Request a takedown for released music.')
  await query('DELETE FROM releases WHERE id = $1', [r.id])
  return { deleted: true }
}

export async function addTrack(ctx, releaseId, body) {
  requireScope(ctx, 'releases:write')
  const r = await mustAgentRelease(ctx, releaseId)
  if (!EDITABLE.has(r.status)) throw new HttpError(409, 'Release is locked while in review or live')
  const p = TrackPatch.parse(body)
  if (p.audioFileId) await assertOwnFile(ctx.user, p.audioFileId, 'audio')
  const n = await one('SELECT count(*)::int AS n, COALESCE(max(position), 0)::int AS maxpos FROM tracks WHERE release_id = $1', [r.id])
  if (n.n >= 40) throw new HttpError(400, 'A release can have at most 40 tracks')
  const row = await one(
    `INSERT INTO tracks (release_id, user_id, position, artists, language, primary_genre, p_line_year, p_line) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [r.id, ctx.user.id, n.maxpos + 1, JSON.stringify(r.artists), r.language, r.primary_genre, r.p_line_year, r.p_line],
  )
  const t = await patchTrack(ctx.user, row.id, p)
  if (!r.multi) await query('UPDATE releases SET multi = true WHERE id = $1', [r.id])
  return { track: serializeTrack(t) }
}

async function agentTrack(ctx, releaseId, trackId) {
  const r = await mustAgentRelease(ctx, releaseId)
  if (!isUuid(trackId)) throw new HttpError(404, 'Track not found')
  const t = await one('SELECT * FROM tracks WHERE id = $1 AND release_id = $2', [trackId, r.id])
  if (!t) throw new HttpError(404, 'Track not found')
  return { r, t }
}

export async function updateTrack(ctx, releaseId, trackId, body) {
  requireScope(ctx, 'releases:write')
  const { t } = await agentTrack(ctx, releaseId, trackId)
  return { track: serializeTrack(await patchTrack(ctx.user, t.id, body)) }
}

export async function deleteTrack(ctx, releaseId, trackId) {
  requireScope(ctx, 'releases:write')
  const { r, t } = await agentTrack(ctx, releaseId, trackId)
  if (!EDITABLE.has(r.status)) throw new HttpError(409, 'Release is locked')
  const n = await one('SELECT count(*)::int AS n FROM tracks WHERE release_id = $1', [r.id])
  if (n.n <= 1) throw new HttpError(400, 'A release needs at least one track')
  await query('DELETE FROM tracks WHERE id = $1', [t.id])
  await query(`UPDATE tracks SET position = sub.rn FROM (SELECT id, row_number() OVER (ORDER BY position, created_at) AS rn FROM tracks WHERE release_id = $1) sub WHERE tracks.id = sub.id`, [r.id])
  return { deleted: true }
}

export async function validate(ctx, id) {
  requireScope(ctx, 'releases:read')
  const b = await bundle(ctx, id)
  return { report: b.report }
}

const SANDBOX_DAILY_SUBMITS = 50

// Submit honouring the agent's mode and approval policy. Returns { status, ... } where status is
// submitted | pending_approval | not_ready. Explicit submit calls throw 422 on not_ready instead.
async function submitForAgent(ctx, id, { simulate, quiet = false } = {}) {
  const b = await bundle(ctx, id)
  const r = b.release
  if (!EDITABLE.has(r.status)) throw new HttpError(409, `Release is ${r.status.replace('_', ' ')} and can't be submitted`, { code: 'release_locked' })
  if (!b.report.ready) {
    if (quiet) return { status: 'not_ready', errors: b.report.errors }
    throw new HttpError(422, `Fix ${b.report.errors} issue(s) before submitting`, { code: 'release_not_ready', report: b.report })
  }

  if (ctx.sandbox) {
    const today = await one(`SELECT count(*)::int AS n FROM audit_log WHERE action = 'release.sandbox_submitted' AND agent_id = $1 AND created_at > now() - interval '1 day'`, [ctx.agent.id])
    if (today.n >= SANDBOX_DAILY_SUBMITS) throw new HttpError(429, `Test mode allows ${SANDBOX_DAILY_SUBMITS} submits a day`, { code: 'rate_limited' })
    await query(`UPDATE releases SET status = 'in_review', submitted_at = now(), updated_at = now(), review_note = NULL WHERE id = $1`, [r.id])
    await query('DELETE FROM platform_deliveries WHERE release_id = $1', [r.id])
    for (const p of r.platforms) if (PLATFORMS.some((x) => x.id === p)) await query('INSERT INTO platform_deliveries (release_id, platform) VALUES ($1, $2)', [r.id, p])
    await query(`INSERT INTO audit_log (user_id, agent_id, action, detail) VALUES ($1, $2, 'release.sandbox_submitted', $3)`, [ctx.user.id, ctx.agent.id, { releaseId: r.id, simulate: simulate ?? 'live' }])
    await emitEvent(ctx.agent.id, 'test', 'release.submitted', { release: { id: r.id, title: r.title, status: 'in_review', sandbox: true } })
    simulateReview(r.id, simulate ?? 'live')
    return { status: 'submitted', sandbox: true, note: 'Test mode: review and delivery are simulated (about 4 seconds per step) and fire the same webhooks as production.' }
  }

  if (!ctx.agent.claimed_at) throw new HttpError(403, 'This agent must be claimed by a person before it can submit to stores', { code: 'claim_required' })
  if (ctx.agent.approval_policy === 'ask') {
    const a = await proposeAgentAction(ctx.user, ctx.agent, {
      kind: 'agent_submit_release',
      input: { releaseId: r.id, mode: 'live' },
      summary: `${ctx.agent.name} wants to submit “${r.title || 'Untitled'}” (${b.tracks.length} track${b.tracks.length === 1 ? '' : 's'}) for review and delivery to ${r.platforms.length} stores.`,
    })
    await emitEvent(ctx.agent.id, 'live', 'release.pending_approval', { release: { id: r.id, title: r.title, status: r.status }, action: publicAction(a) })
    return { status: 'pending_approval', actionId: a.id, note: 'The owner approves this in the CMG app. You will get an action.approved or action.rejected webhook.' }
  }
  const { release } = await submitRelease(ctx.user, r.id)
  const { runComplianceReview } = await import('../agents/compliance.js')
  runComplianceReview(release.id).catch((err) => console.error('compliance review failed', err))
  return { status: 'submitted' }
}

export const SubmitBody = z.object({ simulate: z.enum(['live', 'changes_requested', 'rejected']).optional() }).strict()

export async function submit(ctx, id, body = {}) {
  requireScope(ctx, 'releases:submit')
  const { simulate } = SubmitBody.parse(body ?? {})
  if (simulate && !ctx.sandbox) throw new HttpError(400, '`simulate` only works with a test key', { code: 'invalid_request' })
  const submission = await submitForAgent(ctx, id, { simulate })
  return { ...(await getRelease(ctx, id)), submission }
}

export async function takedown(ctx, id) {
  requireScope(ctx, 'releases:submit')
  const r = await mustAgentRelease(ctx, id)
  if (!['approved', 'delivered', 'live'].includes(r.status)) throw new HttpError(409, 'Only released music can be taken down')
  await query(`UPDATE releases SET status = 'takedown_requested', updated_at = now() WHERE id = $1`, [r.id])
  await audit(ctx.user.id, 'release.takedown_requested', { releaseId: r.id, agentId: ctx.agent.id })
  if (ctx.sandbox) simulateTakedown(r.id)
  return getRelease(ctx, r.id)
}

// ---------- approvals ----------
export async function getAction(ctx, id) {
  requireScope(ctx, 'releases:read')
  if (!isUuid(id)) throw new HttpError(404, 'Action not found')
  const a = await one('SELECT * FROM agent_actions WHERE id = $1 AND agent_id = $2', [id, ctx.agent.id])
  if (!a) throw new HttpError(404, 'Action not found')
  return { action: publicAction(a) }
}

// ---------- boosts ----------
export async function listBoosts(ctx) {
  requireScope(ctx, 'releases:read')
  return { boosts: boostCatalogFor(ctx.user), credits: await balance(ctx.user.id), spend: { usedThisMonth: await agentSpentThisMonth(ctx.agent.id), cap: ctx.agent.monthly_spend_cap } }
}

export const BoostBody = z.object({ boostId: z.string().max(60), releaseId: z.string().uuid().optional() }).strict()

export async function buyBoost(ctx, body) {
  requireScope(ctx, 'boosts:purchase')
  if (ctx.sandbox) throw new HttpError(400, 'Boosts spend real credits, so they are not available with test keys', { code: 'not_in_test_mode' })
  if (!ctx.agent.claimed_at) throw new HttpError(403, 'This agent must be claimed first', { code: 'claim_required' })
  const b = BoostBody.parse(body)
  const boost = BOOSTS.find((x) => x.id === b.boostId)
  if (!boost) throw new HttpError(404, 'Unknown boost', { code: 'boost_not_found' })
  if (b.releaseId) await mustAgentRelease(ctx, b.releaseId)
  const price = boostPrice(boost, ctx.user.plan)
  const spent = await agentSpentThisMonth(ctx.agent.id)
  if (spent + price > ctx.agent.monthly_spend_cap) {
    throw new HttpError(402, `This boost costs ${price} credits and would exceed the agent's monthly spend cap (${spent}/${ctx.agent.monthly_spend_cap} used). The owner can raise the cap under Agents & API.`, { code: 'spend_cap_exceeded' })
  }
  if (ctx.agent.approval_policy === 'ask') {
    const a = await proposeAgentAction(ctx.user, ctx.agent, {
      kind: 'agent_purchase_boost',
      input: { boostId: boost.id, releaseId: b.releaseId ?? null, mode: 'live' },
      summary: `${ctx.agent.name} wants to buy ${boost.name} for ${price} credit${price === 1 ? '' : 's'}.`,
      costCredits: price,
    })
    return { status: 'pending_approval', action: publicAction(a) }
  }
  const order = await purchaseBoost(ctx.user, { boostId: boost.id, releaseId: b.releaseId ?? null })
  await query('UPDATE boost_orders SET agent_id = $2 WHERE id = $1', [order.id, ctx.agent.id])
  return { status: 'purchased', order: { id: order.id, boostId: order.boost_id, credits: order.credits, status: order.status } }
}

// ---------- analytics ----------
export async function analytics(ctx, { releaseId, days } = {}) {
  requireScope(ctx, 'analytics:read')
  if (!releaseId) throw new HttpError(400, 'releaseId is required: agents see analytics for the releases they created', { code: 'invalid_request' })
  const r = await mustAgentRelease(ctx, releaseId)
  return analyticsSummary(ctx.user.id, { releaseId: r.id, days })
}

// ---------- webhooks ----------
export const WebhookBody = z.object({
  url: z.string().url().max(500),
  events: z.array(z.string().max(60)).min(1).max(30).optional(),
  description: z.string().max(200).optional(),
}).strict()

export async function webhooksList(ctx) {
  requireScope(ctx, 'webhooks:manage')
  return { webhooks: await listEndpoints(ctx.agent.id, ctx.mode), events: EVENTS }
}

export async function webhooksCreate(ctx, body) {
  requireScope(ctx, 'webhooks:manage')
  const b = WebhookBody.parse(body)
  const { endpoint, secret } = await createEndpoint(ctx.agent.id, ctx.mode, b)
  return { webhook: endpoint, secret, note: 'Store the secret now; it is only shown once. Verify CMG-Signature on every delivery.' }
}

export async function webhooksDelete(ctx, id) {
  requireScope(ctx, 'webhooks:manage')
  if (!isUuid(id)) throw new HttpError(404, 'Webhook endpoint not found')
  await deleteEndpoint(ctx.agent.id, id)
  return { deleted: true }
}

export async function webhooksTest(ctx, id) {
  requireScope(ctx, 'webhooks:manage')
  if (!isUuid(id)) throw new HttpError(404, 'Webhook endpoint not found')
  const e = await one('SELECT id FROM webhook_endpoints WHERE id = $1 AND agent_id = $2', [id, ctx.agent.id])
  if (!e) throw new HttpError(404, 'Webhook endpoint not found')
  await emitEvent(ctx.agent.id, ctx.mode, 'ping', { message: 'Hello from Claudia Music Group', nonce: crypto.randomUUID() }, { onlyEndpointId: e.id })
  return { queued: true }
}

export async function webhooksDeliveries(ctx) {
  requireScope(ctx, 'webhooks:manage')
  return { deliveries: await recentDeliveries(ctx.agent.id) }
}
