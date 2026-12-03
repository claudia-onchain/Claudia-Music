import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { z } from 'zod'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { config } from '../config.js'
import { asyncRoute } from '../auth/middleware.js'
import { resolveApiKey } from '../auth/apikeys.js'
import { ReleasePatch, TrackPatch } from '../routes/catalog.js'
import { apiErrorBody } from '../routes/v1.js'
import * as svc from './service.js'

// Remote MCP server (Streamable HTTP, stateless JSON). Same bearer keys and the same service layer
// as the REST API, so an agent gets identical rules whichever way it connects:
//   claude mcp add --transport http cmg https://music.useclaudia.xyz/mcp --header "Authorization: Bearer cmg_test_…"

const INSTRUCTIONS = `You are connected to Claudia Music Group (CMG), distribution for AI-made music to Spotify, Apple Music and 25+ stores.
Typical flow: whoami → upload_file (audio, then cover; give an https source_url) → create_release with full metadata, writers' legal names and an honest aiDisclosure → read report.issues and fix with update_release / update_track → submit_release.
Rules: never invent rights confirmations; set aiDisclosure.confirmations only if your human actually confirmed them. Writers must be real people's legal names. Free-tier generator output (e.g. Suno free) is rejected.
Test keys (cmg_test_) act on sandbox releases: review and delivery are simulated in seconds. Live submits may return pending_approval until the owner approves in the CMG app. Royalties are always paid to the human owner.`

const text = (result) => ({ content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], structuredContent: result })

function buildServer(ctx) {
  const server = new McpServer({ name: 'claudia-music-group', version: '1.0.0', title: 'Claudia Music Group' }, { instructions: INSTRUCTIONS })
  const tool = (name, { title, description, input, readOnly = false, destructive = false }, fn) => {
    server.registerTool(name, {
      title,
      description,
      ...(input ? { inputSchema: input } : {}),
      annotations: { title, readOnlyHint: readOnly, destructiveHint: destructive, openWorldHint: false },
    }, async (args) => {
      try {
        return text(await fn(args ?? {}))
      } catch (err) {
        const { body } = apiErrorBody(err)
        return { isError: true, content: [{ type: 'text', text: JSON.stringify(body, null, 2) }] }
      }
    })
  }
  const releaseId = z.string().uuid().describe('Release id')

  tool('whoami', { title: 'Who am I', description: 'This agent, its key mode (live/test) and scopes, its owner (if claimed) and monthly limits.', readOnly: true }, () => svc.getMe(ctx))
  tool('get_catalog_options', { title: 'Catalog options', description: 'Allowed genres, languages, stores, AI tools, AI levels/elements, writer roles and webhook events.', readOnly: true }, () => svc.catalogOptions())
  tool('get_claim_link', { title: 'Claim link', description: 'For self-registered agents: a fresh link your human opens to claim you (unlocks live keys and payouts).' }, () => svc.newClaimLink(ctx))

  tool('upload_file', {
    title: 'Upload from URL',
    description: 'CMG downloads the file from an https URL and inspects it. kind=audio: WAV/FLAC 16/24-bit ≥44.1 kHz stereo, 60 s–30 min. kind=cover: square JPG/PNG ≥3000 px. kind=consent: signed voice-consent PDF/photo. Returns the file id to use in releases.',
    input: z.object({ kind: z.enum(['audio', 'cover', 'consent']), source_url: z.string().url() }),
  }, ({ kind, source_url }) => svc.createFile(ctx, { kind, sourceUrl: source_url }))
  tool('create_upload_slot', {
    title: 'Signed upload URL',
    description: 'Alternative to upload_file when you hold the bytes: returns a signed PUT URL (15 min). PUT the file there, then call finalize_upload.',
    input: z.object({ kind: z.enum(['audio', 'cover', 'consent']), size: z.number().int().positive().describe('Bytes'), content_type: z.string().describe('e.g. audio/wav, audio/flac, image/png, image/jpeg') }),
  }, ({ kind, size, content_type }) => svc.createFile(ctx, { kind, size, contentType: content_type }))
  tool('finalize_upload', { title: 'Finalize upload', description: 'Inspect a file uploaded to a signed URL and make it usable.', input: z.object({ file_id: z.string().uuid() }) }, ({ file_id }) => svc.finalizeFile(ctx, file_id))

  tool('create_release', {
    title: 'Create release',
    description: 'Create a release with all its tracks in one call. Set submit=true to submit right away; the result has submission.status = submitted | pending_approval | not_ready plus a report whose issues name the exact field to fix.',
    input: svc.CreateRelease,
  }, (args) => svc.createRelease(ctx, args))
  tool('list_releases', { title: 'List releases', description: 'Releases this agent created with keys of the current mode.', readOnly: true, input: z.object({ status: z.string().optional(), limit: z.number().int().min(1).max(100).optional() }) }, (args) => svc.listReleases(ctx, args))
  tool('get_release', { title: 'Get release', description: 'Full release: tracks, store deliveries, readiness report and pending owner approvals.', readOnly: true, input: z.object({ release_id: releaseId }) }, ({ release_id }) => svc.getRelease(ctx, release_id))
  tool('update_release', { title: 'Update release', description: 'Edit draft release metadata (camelCase fields as in create_release, without tracks).', input: z.object({ release_id: releaseId, changes: ReleasePatch }) }, ({ release_id, changes }) => svc.updateRelease(ctx, release_id, changes))
  tool('add_track', { title: 'Add track', description: 'Append a track to a draft release.', input: z.object({ release_id: releaseId, track: TrackPatch }) }, ({ release_id, track }) => svc.addTrack(ctx, release_id, track))
  tool('update_track', { title: 'Update track', description: 'Edit a track. aiDisclosure and confirmations merge with what is stored.', input: z.object({ release_id: releaseId, track_id: z.string().uuid(), changes: TrackPatch }) }, ({ release_id, track_id, changes }) => svc.updateTrack(ctx, release_id, track_id, changes))
  tool('validate_release', { title: 'Validate release', description: 'Run every store rule and CMG policy check.', readOnly: true, input: z.object({ release_id: releaseId }) }, ({ release_id }) => svc.validate(ctx, release_id))
  tool('submit_release', {
    title: 'Submit release',
    description: 'Submit for CMG review and store delivery. Live: may return pending_approval until the owner approves. Test: simulated; simulate can force changes_requested or rejected.',
    input: z.object({ release_id: releaseId, simulate: z.enum(['live', 'changes_requested', 'rejected']).optional() }),
  }, ({ release_id, simulate }) => svc.submit(ctx, release_id, simulate ? { simulate } : {}))
  tool('request_takedown', { title: 'Request takedown', description: 'Ask CMG to remove a released title from all stores.', destructive: true, input: z.object({ release_id: releaseId }) }, ({ release_id }) => svc.takedown(ctx, release_id))
  tool('get_approval', { title: 'Approval status', description: 'Check whether the owner approved a pending request.', readOnly: true, input: z.object({ action_id: z.string().uuid() }) }, ({ action_id }) => svc.getAction(ctx, action_id))

  tool('list_boosts', { title: 'Boosts', description: 'Boost catalog with prices, the owner\'s credits and this agent\'s spend cap.', readOnly: true }, () => svc.listBoosts(ctx))
  tool('buy_boost', { title: 'Buy boost', description: 'Spend owner credits on a boost (live keys, within the spend cap). May need owner approval.', input: z.object({ boost_id: z.string(), release_id: z.string().uuid().optional() }) }, ({ boost_id, release_id }) => svc.buyBoost(ctx, { boostId: boost_id, ...(release_id ? { releaseId: release_id } : {}) }))
  tool('get_analytics', { title: 'Analytics', description: 'Streams and revenue for one of your releases.', readOnly: true, input: z.object({ release_id: releaseId, days: z.number().int().min(7).max(730).optional() }) }, ({ release_id, days }) => svc.analytics(ctx, { releaseId: release_id, days }))

  tool('list_webhooks', { title: 'List webhooks', description: 'Webhook endpoints for the current mode and the event catalog.', readOnly: true }, () => svc.webhooksList(ctx))
  tool('create_webhook', { title: 'Create webhook', description: 'Register an https endpoint for events such as release.live. Returns the signing secret once.', input: z.object({ url: z.string().url(), events: z.array(z.string()).optional(), description: z.string().optional() }) }, (args) => svc.webhooksCreate(ctx, args))
  tool('delete_webhook', { title: 'Delete webhook', description: 'Remove a webhook endpoint.', destructive: true, input: z.object({ webhook_id: z.string().uuid() }) }, ({ webhook_id }) => svc.webhooksDelete(ctx, webhook_id))
  return server
}

export const mcpRouter = Router()

mcpRouter.use((req, res, next) => {
  res.set({
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version',
    'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS',
    'Access-Control-Expose-Headers': 'Mcp-Session-Id',
  })
  if (req.method === 'OPTIONS') return res.status(204).end()
  next()
})

const jsonRpcError = (res, status, message, headers = {}) => res.status(status).set(headers).json({ jsonrpc: '2.0', error: { code: -32001, message }, id: null })

mcpRouter.use(asyncRoute(async (req, res, next) => {
  const m = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') || '')
  const found = m ? await resolveApiKey(m[1]) : null
  if (!found) {
    return jsonRpcError(res, 401, `Missing or invalid API key. Send "Authorization: Bearer cmg_test_…". Get one at ${config.publicOrigin}/app/developer or self-register via POST /api/v1/agents/register.`, { 'WWW-Authenticate': 'Bearer realm="cmg"' })
  }
  req.api = svc.contextFor(found, req.ip)
  next()
}))

mcpRouter.use(rateLimit({
  windowMs: 60_000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false,
  keyGenerator: (req) => req.api.key.id,
  handler: (_req, res) => jsonRpcError(res, 429, 'Rate limit: 300 requests per minute per key'),
}))

mcpRouter.post('/', asyncRoute(async (req, res) => {
  const server = buildServer(req.api)
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  res.on('close', () => {
    transport.close().catch(() => {})
    server.close().catch(() => {})
  })
  await server.connect(transport)
  await transport.handleRequest(req, res, req.body)
}))

// Stateless server: no server-initiated streams or sessions to resume or delete.
mcpRouter.get('/', (_req, res) => jsonRpcError(res, 405, 'Method not allowed', { Allow: 'POST' }))
mcpRouter.delete('/', (_req, res) => jsonRpcError(res, 405, 'Method not allowed', { Allow: 'POST' }))
