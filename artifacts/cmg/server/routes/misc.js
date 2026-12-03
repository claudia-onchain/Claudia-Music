import { Router } from 'express'
import { z } from 'zod'
import { one, query, audit } from '../db/index.js'
import { HttpError, asyncRoute, requireAdmin } from '../auth/middleware.js'
import { importCsv, summary } from '../lib/analytics.js'
import { loadRelease, loadReleaseBundle } from '../lib/releases.js'
import { serializeRelease } from '../lib/serialize.js'
import { refundBoost } from '../lib/boosts.js'
import { PLATFORMS } from '../lib/catalog-data.js'
import { publicUser } from './me.js'
import { signedFileUrl } from '../uploads/pipeline.js'
import { releaseEvent } from '../lib/webhooks.js'

// ---------------- analytics ----------------
export const analyticsRouter = Router()

analyticsRouter.get('/analytics', asyncRoute(async (req, res) => {
  const releaseId = req.query.releaseId ? String(req.query.releaseId) : null
  if (releaseId && !(await loadRelease(req.user, releaseId))) throw new HttpError(404, 'Release not found')
  res.json(await summary(req.user.id, { releaseId, days: Number(req.query.days) || 30 }))
}))

analyticsRouter.post('/analytics/import', asyncRoute(async (req, res) => {
  res.json(await importCsv(req.user.id, req.body?.csv))
}))

analyticsRouter.delete('/analytics/imports/:ref', asyncRoute(async (req, res) => {
  await query('DELETE FROM stream_stats WHERE user_id = $1 AND import_ref = $2', [req.user.id, req.params.ref])
  res.json({ ok: true })
}))

// ---------------- academy ----------------
export const academyRouter = Router()

academyRouter.get('/academy', asyncRoute(async (req, res) => {
  const { ACADEMY } = await import('../lib/academy.js')
  const done = new Set((await query('SELECT lesson_id FROM academy_progress WHERE user_id = $1', [req.user.id])).map((r) => r.lesson_id))
  res.json({
    modules: ACADEMY.modules.map((m) => ({
      ...m,
      lessons: m.lessons.map(({ body, quiz, ...l }) => ({ ...l, completed: done.has(l.id) })),
    })),
    completed: done.size,
  })
}))

academyRouter.get('/academy/lessons/:id', asyncRoute(async (req, res) => {
  const { findLesson, allLessons } = await import('../lib/academy.js')
  const lesson = findLesson(req.params.id)
  if (!lesson) throw new HttpError(404, 'Lesson not found')
  const all = allLessons()
  const i = all.findIndex((l) => l.id === lesson.id)
  const done = await one('SELECT 1 AS d FROM academy_progress WHERE user_id = $1 AND lesson_id = $2', [req.user.id, lesson.id])
  res.json({ lesson: { ...lesson, completed: Boolean(done) }, prev: all[i - 1]?.id ?? null, next: all[i + 1]?.id ?? null })
}))

academyRouter.post('/academy/lessons/:id/complete', asyncRoute(async (req, res) => {
  const { findLesson } = await import('../lib/academy.js')
  if (!findLesson(req.params.id)) throw new HttpError(404, 'Lesson not found')
  await query('INSERT INTO academy_progress (user_id, lesson_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [req.user.id, req.params.id])
  res.json({ ok: true })
}))

// ---------------- admin ----------------
export const adminRouter = Router()
adminRouter.use(requireAdmin)

adminRouter.get('/queue', asyncRoute(async (req, res) => {
  const status = ['in_review', 'takedown_requested', 'approved', 'delivered', 'live', 'changes_requested', 'rejected'].includes(req.query.status) ? req.query.status : 'in_review'
  const rows = await query(
    `SELECT r.*, u.display_name AS artist_account, u.x_username, u.plan,
            (SELECT count(*)::int FROM tracks t WHERE t.release_id = r.id) AS track_count
     FROM releases r JOIN users u ON u.id = r.user_id
     WHERE r.status = $1 AND NOT r.sandbox ORDER BY r.fast_track DESC, u.plan <> 'free' DESC, r.submitted_at ASC LIMIT 200`, [status])
  const counts = await query(`SELECT status, count(*)::int AS n FROM releases WHERE status IN ('in_review', 'takedown_requested', 'approved') AND NOT sandbox GROUP BY status`)
  const teamOrders = await query(
    `SELECT o.*, u.display_name AS account, r.title AS release_title FROM boost_orders o JOIN users u ON u.id = o.user_id
     LEFT JOIN releases r ON r.id = o.release_id WHERE o.status IN ('queued', 'in_progress') ORDER BY o.created_at LIMIT 200`)
  res.json({
    releases: rows.map((r) => ({ ...serializeRelease(r), account: { name: r.artist_account, xUsername: r.x_username, plan: r.plan } })),
    counts: Object.fromEntries(counts.map((c) => [c.status, c.n])),
    teamOrders: teamOrders.map((o) => ({ id: o.id, boostId: o.boost_id, account: o.account, releaseId: o.release_id, releaseTitle: o.release_title, credits: o.credits, status: o.status, createdAt: o.created_at })),
  })
}))

adminRouter.get('/releases/:id', asyncRoute(async (req, res) => {
  const b = await loadReleaseBundle(req.user, req.params.id, { forAdmin: true })
  if (!b) throw new HttpError(404, 'Release not found')
  const owner = await one('SELECT * FROM users WHERE id = $1', [b.release.user_id])
  const history = await query(`SELECT id, title, status, submitted_at FROM releases WHERE user_id = $1 AND NOT sandbox ORDER BY created_at DESC LIMIT 20`, [owner.id])
  res.json({ release: serializeRelease(b.release, b), owner: publicUser(owner), history })
}))

adminRouter.get('/files/:id/url', asyncRoute(async (req, res) => {
  res.json(await signedFileUrl(req.user, req.params.id, req.query.variant))
}))

adminRouter.post('/releases/:id/decision', asyncRoute(async (req, res) => {
  const b = z.object({ decision: z.enum(['approve', 'changes_requested', 'reject', 'confirm_takedown']), note: z.string().max(2000).optional() }).parse(req.body)
  const r = await one('SELECT * FROM releases WHERE id = $1', [req.params.id])
  if (!r) throw new HttpError(404, 'Release not found')
  if (b.decision === 'confirm_takedown') {
    if (r.status !== 'takedown_requested') throw new HttpError(409, 'No takedown requested')
    await query(`UPDATE platform_deliveries SET status = 'takedown' WHERE release_id = $1`, [r.id])
    await query(`UPDATE releases SET status = 'taken_down', updated_at = now() WHERE id = $1`, [r.id])
  } else {
    if (r.status !== 'in_review') throw new HttpError(409, 'Release is not in review')
    const next = { approve: 'approved', changes_requested: 'changes_requested', reject: 'rejected' }[b.decision]
    await query(`UPDATE releases SET status = $2, review_note = $3, updated_at = now() WHERE id = $1`, [r.id, next, b.note ?? null])
    if (next === 'approved') await query(`UPDATE platform_deliveries SET status = 'submitted', submitted_at = now() WHERE release_id = $1`, [r.id])
    if (next !== 'approved' && r.fast_track) await query('UPDATE releases SET fast_track = false WHERE id = $1', [r.id])
  }
  await audit(req.user.id, `admin.release.${b.decision}`, { releaseId: r.id, note: b.note })
  const event = { approve: 'release.approved', changes_requested: 'release.changes_requested', reject: 'release.rejected', confirm_takedown: 'release.taken_down' }[b.decision]
  await releaseEvent(r.id, event, b.note && b.decision !== 'approve' ? { note: b.note } : {})
  res.json({ ok: true })
}))

// Delivery is handled by the distribution partner; the team records per-store status here
// (or a partner webhook can call the same logic).
adminRouter.post('/releases/:id/platforms', asyncRoute(async (req, res) => {
  const b = z.object({ platforms: z.array(z.string().max(40)).min(1), status: z.enum(['submitted', 'delivered', 'live', 'error', 'takedown', 'never']), note: z.string().max(500).optional() }).parse(req.body)
  const r = await one('SELECT * FROM releases WHERE id = $1', [req.params.id])
  if (!r) throw new HttpError(404, 'Release not found')
  for (const p of b.platforms) {
    await query(
      `UPDATE platform_deliveries SET status = $3, note = $4, delivered_at = CASE WHEN $3 IN ('delivered', 'live') THEN COALESCE(delivered_at, now()) ELSE delivered_at END
       WHERE release_id = $1 AND platform = $2`, [r.id, p, b.status, b.note ?? null])
  }
  const d = await query('SELECT status FROM platform_deliveries WHERE release_id = $1', [r.id])
  if (['approved', 'delivered', 'live'].includes(r.status)) {
    const next = d.some((x) => x.status === 'live') ? 'live' : d.some((x) => x.status === 'delivered') ? 'delivered' : r.status
    if (next !== r.status) {
      await query('UPDATE releases SET status = $2, updated_at = now() WHERE id = $1', [r.id, next])
      await releaseEvent(r.id, `release.${next}`, { platforms: b.platforms })
    }
  }
  await audit(req.user.id, 'admin.platforms', { releaseId: r.id, ...b })
  res.json({ ok: true })
}))

// Partner-neutral delivery package mirroring the DDEX ERN structure (ResourceList, ReleaseList,
// DealList) with AI disclosure, for upload to the distribution partner's API.
adminRouter.get('/releases/:id/package', asyncRoute(async (req, res) => {
  const b = await loadReleaseBundle(req.user, req.params.id, { forAdmin: true })
  if (!b) throw new HttpError(404, 'Release not found')
  const { release: r, tracks, files } = b
  res.json({
    messageHeader: { sender: 'Claudia Music Group', createdAt: new Date().toISOString(), ernVersion: '4.3' },
    resourceList: {
      soundRecordings: tracks.map((t) => ({
        resourceRef: `A${t.position}`, isrc: t.isrc || null, title: t.title, titleVersion: t.title_version || null,
        displayArtists: t.artists, contributors: t.writers, durationMs: t.duration_ms, explicit: t.explicit,
        language: t.instrumental ? 'zxx' : t.language, previewStartSeconds: t.preview_start, pLine: { year: t.p_line_year, text: t.p_line },
        technical: files[t.audio_file_id] ? { sha256: files[t.audio_file_id].sha256, ...files[t.audio_file_id].meta, fileId: t.audio_file_id } : null,
        aiDisclosure: t.ai_disclosure,
      })),
      images: r.cover_file_id ? [{ resourceRef: 'I1', type: 'FrontCoverImage', fileId: r.cover_file_id, sha256: files[r.cover_file_id]?.sha256, ...files[r.cover_file_id]?.meta, aiGenerated: r.ai_artwork }] : [],
    },
    releaseList: [{
      icpn: r.upc || null, type: r.type, title: r.title, titleVersion: r.title_version || null, displayArtists: r.artists,
      label: r.independent ? (r.artists[0]?.name ?? '') : r.label_name, genre: { primary: r.primary_genre, secondary: r.secondary_genre || null },
      cLine: { year: r.c_line_year, text: r.c_line }, pLine: { year: r.p_line_year, text: r.p_line },
      originalReleaseDate: r.original_release_date, resourceRefs: tracks.map((t) => `A${t.position}`),
      // Provenance: whether an external agent prepared and submitted this release through the API.
      provenance: r.agent_id ? { operatedByAgent: true, agentId: r.agent_id, agentName: (await one('SELECT name FROM agent_accounts WHERE id = $1', [r.agent_id]))?.name ?? null } : { operatedByAgent: false },
    }],
    dealList: [{
      territories: r.territories, startDate: r.release_date, preorderDate: r.preorder_date,
      platforms: r.platforms.map((p) => PLATFORMS.find((x) => x.id === p)?.name ?? p),
      commercialModels: ['SubscriptionModel', 'AdvertisementSupportedModel', 'PayAsYouGoModel'],
    }],
  })
}))

adminRouter.post('/orders/:id', asyncRoute(async (req, res) => {
  const b = z.object({ action: z.enum(['start', 'done', 'refund']), note: z.string().max(4000).optional() }).parse(req.body)
  if (b.action === 'refund') await refundBoost(req.params.id, b.note || 'Refunded by CMG')
  else await query(`UPDATE boost_orders SET status = $2, output = COALESCE($3, output) WHERE id = $1`, [req.params.id, b.action === 'start' ? 'in_progress' : 'done', b.note ? { note: b.note } : null])
  await audit(req.user.id, `admin.order.${b.action}`, { orderId: req.params.id })
  res.json({ ok: true })
}))

// ---------------- public smart link ----------------
export const publicRouter = Router()

publicRouter.get('/public/r/:slug', asyncRoute(async (req, res) => {
  const r = await one(`SELECT * FROM releases WHERE smartlink_slug = $1 AND status IN ('approved', 'delivered', 'live')`, [String(req.params.slug).slice(0, 20)])
  if (!r) throw new HttpError(404, 'Not found')
  const d = await query(`SELECT platform, status FROM platform_deliveries WHERE release_id = $1 AND status IN ('delivered', 'live')`, [r.id])
  res.json({
    title: r.title, version: r.title_version, artists: r.artists.map((a) => a.name), releaseDate: r.release_date, type: r.type,
    coverFileId: r.cover_file_id,
    platforms: d.map((x) => ({ id: x.platform, name: PLATFORMS.find((p) => p.id === x.platform)?.name ?? x.platform, status: x.status })),
  })
}))

publicRouter.get('/public/r/:slug/cover', asyncRoute(async (req, res) => {
  const r = await one(`SELECT cover_file_id FROM releases WHERE smartlink_slug = $1 AND status IN ('approved', 'delivered', 'live')`, [String(req.params.slug).slice(0, 20)])
  const f = r?.cover_file_id ? await one(`SELECT * FROM files WHERE id = $1 AND status = 'ready'`, [r.cover_file_id]) : null
  if (!f) throw new HttpError(404, 'Not found')
  const { storage } = await import('../storage/index.js')
  const { previewKey } = await import('../uploads/pipeline.js')
  const s = await storage()
  res.set('Cache-Control', 'public, max-age=240').redirect(302, await s.signedGetUrl(previewKey(f), 300))
}))
