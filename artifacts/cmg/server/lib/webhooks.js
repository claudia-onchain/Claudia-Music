import crypto from 'node:crypto'
import { one, query } from '../db/index.js'
import { HttpError } from '../auth/middleware.js'
import { checkUrl, safeRequest } from './safeFetch.js'

// Outbound events for agents. Each endpoint belongs to one agent and one mode (live/test), so
// sandbox traffic never reaches a production receiver. Payloads are signed like Stripe's:
//   CMG-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, `${t}.${rawBody}`)>
export const EVENTS = {
  'release.submitted': 'A release entered review',
  'release.pending_approval': 'A submit is waiting for the owner to approve it',
  'release.approved': 'CMG review passed; delivery to stores has started',
  'release.changes_requested': 'Review found something to fix; the release is editable again',
  'release.rejected': 'The release was not accepted',
  'release.delivered': 'At least one store has received the release',
  'release.live': 'The release is live on at least one store',
  'release.taken_down': 'The release was removed from stores',
  'action.approved': 'The owner approved an action this agent proposed',
  'action.rejected': 'The owner rejected an action this agent proposed',
  'boost.completed': 'A boost this agent bought finished',
}

const MAX_ATTEMPTS = 8
const MAX_ENDPOINTS = 10
const backoffSeconds = (attempt) => Math.min(6 * 3600, 30 * 2 ** (attempt - 1)) // 30s, 1m, 2m … capped at 6h

export function publicEndpoint(e) {
  return { id: e.id, url: e.url, mode: e.mode, events: e.events, description: e.description, disabled: Boolean(e.disabled_at), failures: e.failures, createdAt: e.created_at }
}

export async function createEndpoint(agentId, mode, { url, events = ['*'], description = '' }) {
  const u = checkUrl(url)
  const list = [...new Set(events)]
  const unknown = list.filter((e) => e !== '*' && !(e in EVENTS))
  if (!list.length || unknown.length) throw new HttpError(400, `Unknown event(s): ${unknown.join(', ') || '(none given)'}`)
  const n = await one('SELECT count(*)::int AS n FROM webhook_endpoints WHERE agent_id = $1', [agentId])
  if (n.n >= MAX_ENDPOINTS) throw new HttpError(409, `An agent can have at most ${MAX_ENDPOINTS} webhook endpoints`)
  const secret = `whsec_${crypto.randomBytes(24).toString('base64url')}`
  const e = await one(
    `INSERT INTO webhook_endpoints (agent_id, mode, url, secret, events, description) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [agentId, mode, u.href, secret, JSON.stringify(list), String(description).slice(0, 200)],
  )
  return { endpoint: publicEndpoint(e), secret }
}

export async function listEndpoints(agentId, mode) {
  const rows = await query('SELECT * FROM webhook_endpoints WHERE agent_id = $1 AND ($2::text IS NULL OR mode = $2) ORDER BY created_at', [agentId, mode ?? null])
  return rows.map(publicEndpoint)
}

export async function deleteEndpoint(agentId, id) {
  const r = await one('DELETE FROM webhook_endpoints WHERE id = $1 AND agent_id = $2 RETURNING id', [id, agentId])
  if (!r) throw new HttpError(404, 'Webhook endpoint not found')
}

export async function recentDeliveries(agentId, limit = 50) {
  return query(
    `SELECT d.id, d.event, d.status, d.attempts, d.last_status AS "lastStatus", d.last_error AS "lastError", d.created_at AS "createdAt", d.delivered_at AS "deliveredAt", e.url
     FROM webhook_deliveries d JOIN webhook_endpoints e ON e.id = d.endpoint_id
     WHERE e.agent_id = $1 ORDER BY d.id DESC LIMIT $2`, [agentId, limit])
}

// Queue an event for every matching endpoint of the agent. Never throws: events are best-effort
// side effects and must not break the request that caused them.
export async function emitEvent(agentId, mode, type, data, { onlyEndpointId } = {}) {
  if (!agentId) return
  try {
    const endpoints = await query(
      `SELECT * FROM webhook_endpoints WHERE agent_id = $1 AND mode = $2 AND disabled_at IS NULL ${onlyEndpointId ? 'AND id = $3' : ''}`,
      onlyEndpointId ? [agentId, mode, onlyEndpointId] : [agentId, mode],
    )
    const targets = endpoints.filter((e) => onlyEndpointId || e.events.includes('*') || e.events.includes(type))
    if (!targets.length) return
    const eventId = crypto.randomUUID()
    const payload = { id: `evt_${eventId.replace(/-/g, '')}`, type, created: new Date().toISOString(), livemode: mode === 'live', agentId, data }
    for (const e of targets) {
      await query('INSERT INTO webhook_deliveries (endpoint_id, event_id, event, payload) VALUES ($1, $2, $3, $4)', [e.id, eventId, type, payload])
    }
    setImmediate(() => pump().catch(() => {}))
  } catch (err) {
    console.error('emitEvent failed', err)
  }
}

// Convenience for release lifecycle changes: looks up which agent (if any) created the release.
export async function releaseEvent(releaseId, type, extra = {}) {
  const r = await one('SELECT id, agent_id, sandbox, title, status, release_date::text AS release_date, smartlink_slug FROM releases WHERE id = $1', [releaseId])
  if (!r?.agent_id) return
  await emitEvent(r.agent_id, r.sandbox ? 'test' : 'live', type, {
    release: { id: r.id, title: r.title, status: r.status, releaseDate: r.release_date, sandbox: r.sandbox },
    ...extra,
  })
}

export function sign(secret, body, t = Math.floor(Date.now() / 1000)) {
  return `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`
}

let pumping = false
async function pump() {
  if (pumping) return
  pumping = true
  try {
    for (;;) {
      const due = await query(
        `SELECT d.*, e.url, e.secret FROM webhook_deliveries d JOIN webhook_endpoints e ON e.id = d.endpoint_id
         WHERE d.status = 'pending' AND d.next_attempt_at <= now() AND e.disabled_at IS NULL ORDER BY d.id LIMIT 20`)
      if (!due.length) break
      await Promise.all(due.map(deliver))
    }
  } finally {
    pumping = false
  }
}

async function deliver(d) {
  const body = JSON.stringify(d.payload)
  const attempt = d.attempts + 1
  let status = null
  let error = null
  try {
    const r = await safeRequest(d.url, {
      method: 'POST',
      body,
      timeoutMs: 10_000,
      maxBytes: 64 * 1024,
      headers: { 'Content-Type': 'application/json', 'CMG-Signature': sign(d.secret, body), 'CMG-Event': d.event, 'CMG-Delivery': String(d.id) },
    })
    status = r.status
    if (status < 200 || status >= 300) error = `HTTP ${status}`
  } catch (err) {
    error = err.message
  }
  if (!error) {
    await query(`UPDATE webhook_deliveries SET status = 'delivered', attempts = $2, last_status = $3, last_error = NULL, delivered_at = now() WHERE id = $1`, [d.id, attempt, status])
    await query('UPDATE webhook_endpoints SET failures = 0 WHERE id = $1', [d.endpoint_id])
    return
  }
  const final = attempt >= MAX_ATTEMPTS
  await query(
    `UPDATE webhook_deliveries SET status = $2, attempts = $3, last_status = $4, last_error = $5, next_attempt_at = now() + ($6 || ' seconds')::interval WHERE id = $1`,
    [d.id, final ? 'failed' : 'pending', attempt, status, String(error).slice(0, 300), String(backoffSeconds(attempt))],
  )
  // An endpoint that keeps failing is switched off; the owner can re-create it.
  const e = await one('UPDATE webhook_endpoints SET failures = failures + 1 WHERE id = $1 RETURNING failures', [d.endpoint_id])
  if (e && e.failures >= 50) await query('UPDATE webhook_endpoints SET disabled_at = now() WHERE id = $1', [d.endpoint_id])
}

let timer
export function startWebhookWorker() {
  if (timer) return
  timer = setInterval(() => pump().catch((err) => console.error('webhook pump', err)), 10_000)
  timer.unref()
}
