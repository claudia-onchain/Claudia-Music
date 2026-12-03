import { one, query, audit } from '../db/index.js'
import { HttpError } from '../auth/middleware.js'
import { purchaseBoost } from '../lib/boosts.js'
import { submitRelease } from '../lib/releases.js'
import { emitEvent } from '../lib/webhooks.js'

// Human-in-the-loop gate. Agents can only *propose* actions that spend credits or submit music;
// the artist approves or rejects them in the UI, and only then does the server execute them.
const EXECUTORS = {
  async purchase_boost(user, input) {
    const order = await purchaseBoost(user, input)
    return { orderId: order.id, status: order.status, credits: order.credits }
  },
  async submit_release(user, input) {
    const { release } = await submitRelease(user, input.releaseId)
    const { runComplianceReview } = await import('./compliance.js')
    runComplianceReview(release.id).catch((err) => console.error('compliance review failed', err))
    return { status: release.status }
  },
  // Proposed by external agents through the API when their owner wants to approve each move.
  async agent_submit_release(user, input) {
    return EXECUTORS.submit_release(user, input)
  },
  async agent_purchase_boost(user, input, action) {
    const order = await purchaseBoost(user, input)
    await query('UPDATE boost_orders SET agent_id = $2 WHERE id = $1', [order.id, action.agent_id])
    return { orderId: order.id, status: order.status, credits: order.credits }
  },
}

// Same gate for API agents. One pending request per (agent, kind, release) so retries don't pile up.
export async function proposeAgentAction(user, agent, { kind, input, summary, costCredits = 0 }) {
  if (!EXECUTORS[kind]) throw new Error(`Unknown action kind ${kind}`)
  const existing = await one(
    `SELECT * FROM agent_actions WHERE agent_id = $1 AND kind = $2 AND status = 'pending' AND input->>'releaseId' IS NOT DISTINCT FROM $3`,
    [agent.id, kind, input.releaseId ?? null])
  if (existing) return existing
  const open = await one(`SELECT count(*)::int AS n FROM agent_actions WHERE agent_id = $1 AND status = 'pending'`, [agent.id])
  if (open.n >= 25) throw new HttpError(429, 'This agent already has 25 requests waiting for the owner. Wait for them to be decided.', { code: 'too_many_pending_approvals' })
  return one(
    `INSERT INTO agent_actions (user_id, agent_id, kind, input, summary, cost_credits) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [user.id, agent.id, kind, input, summary, costCredits],
  )
}

export async function proposeAction(user, threadId, { kind, input, summary, costCredits = 0 }) {
  if (!EXECUTORS[kind]) throw new Error(`Unknown action kind ${kind}`)
  const open = await one(`SELECT count(*)::int AS n FROM agent_actions WHERE user_id = $1 AND status = 'pending'`, [user.id])
  if (open.n >= 10) throw new Error('There are already 10 actions waiting for approval. Ask the artist to review them first.')
  return one(
    `INSERT INTO agent_actions (user_id, thread_id, kind, input, summary, cost_credits) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [user.id, threadId, kind, input, summary, costCredits],
  )
}

export async function decideAction(user, actionId, decision) {
  const a = await one(
    `UPDATE agent_actions SET status = $3, decided_at = now()
     WHERE id = $1 AND user_id = $2 AND status = 'pending' RETURNING *`,
    [actionId, user.id, decision === 'approve' ? 'approved' : 'rejected'],
  )
  if (!a) throw new HttpError(404, 'Action not found or already decided')
  await audit(user.id, `action.${a.status}`, { actionId: a.id, kind: a.kind })
  const notify = async (row) => {
    if (!row.agent_id) return
    const mode = row.input?.mode === 'test' ? 'test' : 'live'
    await emitEvent(row.agent_id, mode, row.status === 'rejected' ? 'action.rejected' : 'action.approved', { action: publicAction(row) })
  }
  if (a.status === 'rejected') {
    await notify(a)
    return a
  }
  try {
    const result = await EXECUTORS[a.kind](user, a.input, a)
    const done = await one(`UPDATE agent_actions SET status = 'executed', result = $2 WHERE id = $1 RETURNING *`, [a.id, result])
    await notify(done)
    return done
  } catch (err) {
    const failed = await one(`UPDATE agent_actions SET status = 'failed', result = $2 WHERE id = $1 RETURNING *`, [a.id, { error: err.message }])
    await notify(failed)
    throw new HttpError(err.status || 400, err.message)
  }
}

export function publicAction(a) {
  return {
    id: a.id,
    threadId: a.thread_id,
    agentId: a.agent_id ?? null,
    agentName: a.agent_name ?? null,
    kind: a.kind,
    input: a.input,
    summary: a.summary,
    costCredits: a.cost_credits,
    status: a.status,
    result: a.result,
    createdAt: a.created_at,
    decidedAt: a.decided_at,
  }
}
