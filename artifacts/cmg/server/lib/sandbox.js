import { one, query } from '../db/index.js'
import { releaseEvent } from './webhooks.js'

// Test-mode releases never reach the review team or a store. After a sandbox submit the release
// walks the same lifecycle a real one does (in_review → approved → delivered → live), firing the
// same webhooks, so agent builders can exercise their whole integration for free.
// `simulate` lets a test submit end in changes_requested or rejected instead.
const STEP_MS = () => Number(process.env.SANDBOX_STEP_MS || 4000)

const NEXT = {
  live: [['approved', 'release.approved'], ['delivered', 'release.delivered'], ['live', 'release.live']],
  changes_requested: [['changes_requested', 'release.changes_requested']],
  rejected: [['rejected', 'release.rejected']],
}
const NOTES = {
  changes_requested: 'Sandbox: simulated review asking for changes. Edit the release and submit again.',
  rejected: 'Sandbox: simulated rejection.',
}

export function simulateReview(releaseId, outcome = 'live') {
  const steps = NEXT[outcome] ?? NEXT.live
  let i = 0
  const tick = async () => {
    const [status, event] = steps[i]
    const r = await one(`SELECT status FROM releases WHERE id = $1 AND sandbox`, [releaseId])
    if (!r || ['takedown_requested', 'taken_down', 'draft'].includes(r.status)) return
    await query(`UPDATE releases SET status = $2, review_note = $3, updated_at = now() WHERE id = $1`, [releaseId, status, NOTES[status] ?? null])
    if (status === 'approved') await query(`UPDATE platform_deliveries SET status = 'submitted', submitted_at = now() WHERE release_id = $1`, [releaseId])
    if (status === 'delivered') await query(`UPDATE platform_deliveries SET status = 'delivered', delivered_at = now() WHERE release_id = $1`, [releaseId])
    if (status === 'live') await query(`UPDATE platform_deliveries SET status = 'live' WHERE release_id = $1`, [releaseId])
    await releaseEvent(releaseId, event, NOTES[status] ? { note: NOTES[status] } : {})
    if (++i < steps.length) setTimeout(() => tick().catch(console.error), STEP_MS()).unref()
  }
  setTimeout(() => tick().catch(console.error), STEP_MS()).unref()
}

export async function simulateTakedown(releaseId) {
  setTimeout(async () => {
    await query(`UPDATE platform_deliveries SET status = 'takedown' WHERE release_id = $1`, [releaseId])
    await query(`UPDATE releases SET status = 'taken_down', updated_at = now() WHERE id = $1 AND sandbox AND status = 'takedown_requested'`, [releaseId])
    await releaseEvent(releaseId, 'release.taken_down')
  }, STEP_MS()).unref()
}

// After a restart, finish any sandbox releases that were mid-simulation.
export async function resumeSandbox() {
  const rows = await query(`SELECT id, status FROM releases WHERE sandbox AND status IN ('in_review', 'approved', 'delivered', 'takedown_requested')`)
  for (const r of rows) {
    if (r.status === 'takedown_requested') simulateTakedown(r.id)
    else {
      const remaining = { in_review: 'live', approved: 'live', delivered: 'live' }[r.status]
      if (remaining) simulateReview(r.id, remaining)
    }
  }
}
