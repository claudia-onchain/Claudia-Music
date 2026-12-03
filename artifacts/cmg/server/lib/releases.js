import crypto from 'node:crypto'
import { one, query, tx, audit } from '../db/index.js'
import { HttpError } from '../auth/middleware.js'
import { lintRelease } from './lint.js'
import { nextIsrc, nextUpc } from './identifiers.js'
import { bumpUsage, usage } from './credits.js'
import { PLANS } from './pricing.js'
import { PLATFORMS } from './catalog-data.js'
import { releaseEvent } from './webhooks.js'

export const EDITABLE = new Set(['draft', 'changes_requested'])

// Loads a release owned by the user (admins may load any). Returns null instead of leaking existence.
export async function loadRelease(user, id, { forAdmin = false } = {}) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) return null
  const r = await one('SELECT * FROM releases WHERE id = $1', [id])
  if (!r) return null
  if (r.user_id !== user.id && !(forAdmin && user.role === 'admin')) return null
  return r
}

export async function loadReleaseBundle(user, id, opts) {
  const release = await loadRelease(user, id, opts)
  if (!release) return null
  const tracks = await query('SELECT * FROM tracks WHERE release_id = $1 ORDER BY position, created_at', [release.id])
  const fileIds = [release.cover_file_id, ...tracks.map((t) => t.audio_file_id)].filter(Boolean)
  const fileRows = fileIds.length ? await query('SELECT * FROM files WHERE id = ANY($1::uuid[])', [fileIds]) : []
  const files = Object.fromEntries(fileRows.map((f) => [f.id, f]))
  const deliveries = await query('SELECT * FROM platform_deliveries WHERE release_id = $1 ORDER BY platform', [release.id])
  return { release, tracks, files, deliveries }
}

export async function validateRelease(user, id) {
  const b = await loadReleaseBundle(user, id, { forAdmin: true })
  if (!b) throw new HttpError(404, 'Release not found')
  return { ...b, report: lintRelease(b.release, b.tracks, b.files) }
}

export async function assertOwnFile(user, fileId, kind) {
  if (fileId === null) return
  const f = await one('SELECT id, kind, status FROM files WHERE id = $1 AND user_id = $2', [fileId, user.id])
  if (!f || f.kind !== kind) throw new HttpError(400, `That ${kind} file isn't yours or doesn't exist`)
  if (f.status === 'rejected') throw new HttpError(400, 'That file was rejected; upload a new one')
}

export async function submitRelease(user, id) {
  const { release, tracks, report } = await validateRelease(user, id)
  if (release.user_id !== user.id) throw new HttpError(404, 'Release not found')
  if (release.sandbox) throw new HttpError(409, 'This is a test-mode release. Submit it with a cmg_test_ key; it never goes to stores.')
  if (!EDITABLE.has(release.status)) throw new HttpError(409, `Release is ${release.status.replace('_', ' ')} and can't be submitted`)
  if (!report.ready) throw new HttpError(422, `Fix ${report.errors} issue(s) before submitting`, { report })
  const plan = PLANS[user.plan]
  const firstSubmission = !release.submitted_at
  if (firstSubmission) {
    const used = await usage(user.id, 'tracks')
    if (used + tracks.length > plan.tracksPerMonth) {
      throw new HttpError(429, `Your ${plan.name} plan allows ${plan.tracksPerMonth} new tracks per month (anti-spam limit). Upgrade or wait until next month.`)
    }
  }
  for (const t of tracks) {
    if (!t.isrc) {
      const isrc = await nextIsrc()
      if (isrc) await query('UPDATE tracks SET isrc = $2 WHERE id = $1', [t.id, isrc])
    }
  }
  const upc = release.upc || (await nextUpc())
  const slug = release.smartlink_slug || crypto.randomBytes(5).toString('base64url').toLowerCase()
  const updated = await tx(async (t) => {
    const r = await t.one(
      `UPDATE releases SET status = 'in_review', submitted_at = now(), updated_at = now(), upc = $2, smartlink_slug = $3, review_note = NULL
       WHERE id = $1 RETURNING *`,
      [release.id, upc, slug],
    )
    await t.query('DELETE FROM platform_deliveries WHERE release_id = $1', [release.id])
    for (const p of release.platforms) {
      if (PLATFORMS.some((x) => x.id === p)) await t.query(`INSERT INTO platform_deliveries (release_id, platform) VALUES ($1, $2)`, [release.id, p])
    }
    return r
  })
  if (firstSubmission) await bumpUsage(user.id, 'tracks', tracks.length)
  await audit(user.id, 'release.submitted', { releaseId: release.id, tracks: tracks.length })
  await releaseEvent(release.id, 'release.submitted')
  return { release: updated, report }
}
