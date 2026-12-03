import { Router } from 'express'
import { z } from 'zod'
import { one, query, audit } from '../db/index.js'
import { HttpError, asyncRoute } from '../auth/middleware.js'
import { EDITABLE, assertOwnFile, loadRelease, loadReleaseBundle, submitRelease, validateRelease } from '../lib/releases.js'
import { serializeRelease, serializeTrack, toSnake } from '../lib/serialize.js'
import { GENRES, LANGUAGES, PLATFORMS, AI_TOOLS, AI_ELEMENTS, AI_LEVELS } from '../lib/catalog-data.js'
import { normalizeIsrc } from '../lib/identifiers.js'
import { runComplianceReview } from '../agents/compliance.js'

export const catalogRouter = Router()

catalogRouter.get('/catalog/options', (_req, res) => {
  res.json({ genres: GENRES, languages: LANGUAGES, platforms: PLATFORMS, aiTools: AI_TOOLS, aiElements: AI_ELEMENTS, aiLevels: AI_LEVELS })
})

// ---------- artists ----------
catalogRouter.get('/artists', asyncRoute(async (req, res) => {
  res.json({ artists: await query('SELECT id, name, spotify_id AS "spotifyId", apple_id AS "appleId" FROM artists WHERE user_id = $1 ORDER BY name', [req.user.id]) })
}))

const ArtistBody = z.object({ name: z.string().trim().min(1).max(100), spotifyId: z.string().max(100).optional(), appleId: z.string().max(100).optional() }).strict()
catalogRouter.post('/artists', asyncRoute(async (req, res) => {
  const b = ArtistBody.parse(req.body)
  const count = await one('SELECT count(*)::int AS n FROM artists WHERE user_id = $1', [req.user.id])
  const max = req.user.plan === 'label' ? 20 : 3
  if (count.n >= max) throw new HttpError(403, `Your plan allows ${max} artist profiles`)
  const a = await one('INSERT INTO artists (user_id, name, spotify_id, apple_id) VALUES ($1, $2, $3, $4) RETURNING id, name, spotify_id AS "spotifyId", apple_id AS "appleId"', [req.user.id, b.name, b.spotifyId ?? null, b.appleId ?? null])
  res.status(201).json({ artist: a })
}))
catalogRouter.patch('/artists/:id', asyncRoute(async (req, res) => {
  const b = ArtistBody.partial().parse(req.body)
  const a = await one(
    `UPDATE artists SET name = COALESCE($3, name), spotify_id = COALESCE($4, spotify_id), apple_id = COALESCE($5, apple_id)
     WHERE id = $1 AND user_id = $2 RETURNING id, name, spotify_id AS "spotifyId", apple_id AS "appleId"`,
    [req.params.id, req.user.id, b.name ?? null, b.spotifyId ?? null, b.appleId ?? null],
  )
  if (!a) throw new HttpError(404, 'Artist not found')
  res.json({ artist: a })
}))
catalogRouter.delete('/artists/:id', asyncRoute(async (req, res) => {
  await query('DELETE FROM artists WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id])
  res.json({ ok: true })
}))

// ---------- releases ----------
catalogRouter.get('/releases', asyncRoute(async (req, res) => {
  const rows = await query(
    `SELECT r.*, (SELECT count(*)::int FROM tracks t WHERE t.release_id = r.id) AS track_count,
            (SELECT COALESCE(sum(t.duration_ms), 0)::int FROM tracks t WHERE t.release_id = r.id) AS total_ms,
            (SELECT count(*)::int FROM platform_deliveries d WHERE d.release_id = r.id AND d.status IN ('delivered', 'live')) AS live_platforms
     FROM releases r WHERE r.user_id = $1 AND NOT r.sandbox ORDER BY r.updated_at DESC`,
    [req.user.id],
  )
  const coverIds = rows.map((r) => r.cover_file_id).filter(Boolean)
  const covers = coverIds.length ? await query('SELECT * FROM files WHERE id = ANY($1::uuid[])', [coverIds]) : []
  const files = Object.fromEntries(covers.map((f) => [f.id, f]))
  res.json({ releases: rows.map((r) => serializeRelease(r, { files })) })
}))

catalogRouter.post('/releases', asyncRoute(async (req, res) => {
  const multi = Boolean(req.body?.multi)
  const drafts = await one(`SELECT count(*)::int AS n FROM releases WHERE user_id = $1 AND status = 'draft' AND NOT sandbox`, [req.user.id])
  if (drafts.n >= 25) throw new HttpError(429, 'You have 25 drafts. Finish or delete some first.')
  const year = new Date().getUTCFullYear()
  const name = req.user.display_name
  const r = await one(
    `INSERT INTO releases (user_id, multi, type, artists, c_line_year, c_line, p_line_year, p_line, platforms, release_date)
     VALUES ($1, $2, $3, $4, $5, $6, $5, $6, $7, (now() + interval '28 days')::date) RETURNING *`,
    [req.user.id, multi, multi ? 'ep' : 'single', JSON.stringify([{ name, role: 'main' }]), year, name, JSON.stringify(PLATFORMS.filter((p) => p.default).map((p) => p.id))],
  )
  await query(
    `INSERT INTO tracks (release_id, user_id, position, artists, writers, p_line_year, p_line) VALUES ($1, $2, 1, $3, '[]', $4, $5)`,
    [r.id, req.user.id, JSON.stringify([{ name, role: 'main' }]), year, name],
  )
  await audit(req.user.id, 'release.created', { releaseId: r.id })
  res.status(201).json({ release: serializeRelease(r) })
}))

catalogRouter.get('/releases/:id', asyncRoute(async (req, res) => {
  const b = await loadReleaseBundle(req.user, req.params.id, { forAdmin: true })
  if (!b) throw new HttpError(404, 'Release not found')
  res.json({ release: serializeRelease(b.release, b) })
}))

const ArtistRef = z.object({ name: z.string().trim().min(1).max(100), role: z.enum(['main', 'featuring', 'remixer', 'producer']).default('main'), artistId: z.string().uuid().optional(), spotifyId: z.string().max(100).optional(), appleId: z.string().max(100).optional() })
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()
export const ReleasePatch = z.object({
  type: z.enum(['single', 'ep', 'album']),
  title: z.string().max(200),
  titleVersion: z.string().max(100),
  language: z.string().max(40),
  primaryGenre: z.string().max(40),
  secondaryGenre: z.string().max(40),
  artists: z.array(ArtistRef).max(20),
  labelName: z.string().max(100),
  independent: z.boolean(),
  upc: z.string().max(14),
  cLineYear: z.number().int().min(1900).max(2100).nullable(),
  cLine: z.string().max(200),
  pLineYear: z.number().int().min(1900).max(2100).nullable(),
  pLine: z.string().max(200),
  originalReleaseDate: dateStr,
  releaseDate: dateStr,
  preorderDate: dateStr,
  coverFileId: z.string().uuid().nullable(),
  platforms: z.array(z.string().max(40)).max(60),
  territories: z.string().max(40),
  aiArtwork: z.object({ aiGenerated: z.boolean(), tool: z.string().max(60).optional() }),
}).partial().strict()

const JSON_COLS = new Set(['artists', 'platforms', 'ai_artwork', 'writers', 'ai_disclosure', 'splits'])

async function applyPatch(table, id, patch) {
  const sets = []
  const vals = [id]
  for (const [k, v] of Object.entries(patch)) {
    const col = toSnake(k)
    vals.push(JSON_COLS.has(col) ? JSON.stringify(v) : v)
    sets.push(`${col} = $${vals.length}`)
  }
  if (!sets.length) return one(`SELECT * FROM ${table} WHERE id = $1`, [id])
  return one(`UPDATE ${table} SET ${sets.join(', ')}, updated_at = now() WHERE id = $1 RETURNING *`, vals)
}

export async function patchRelease(user, id, body) {
  const r = await loadRelease(user, id)
  if (!r) throw new HttpError(404, 'Release not found')
  if (!EDITABLE.has(r.status)) throw new HttpError(409, 'This release is locked while in review or live. Request changes from support.')
  const p = ReleasePatch.parse(body)
  if (p.coverFileId !== undefined) await assertOwnFile(user, p.coverFileId, 'cover')
  if (p.upc) p.upc = p.upc.replace(/\D/g, '')
  return applyPatch('releases', r.id, p)
}

catalogRouter.patch('/releases/:id', asyncRoute(async (req, res) => {
  const r = await patchRelease(req.user, req.params.id, req.body)
  res.json({ release: serializeRelease(r) })
}))

catalogRouter.delete('/releases/:id', asyncRoute(async (req, res) => {
  const r = await loadRelease(req.user, req.params.id)
  if (!r) throw new HttpError(404, 'Release not found')
  if (!['draft', 'rejected', 'changes_requested'].includes(r.status)) throw new HttpError(409, 'Only drafts can be deleted. Request a takedown for released music.')
  await query('DELETE FROM releases WHERE id = $1', [r.id])
  res.json({ ok: true })
}))

catalogRouter.post('/releases/:id/validate', asyncRoute(async (req, res) => {
  const { report } = await validateRelease(req.user, req.params.id)
  res.json({ report })
}))

catalogRouter.post('/releases/:id/submit', asyncRoute(async (req, res) => {
  const { release } = await submitRelease(req.user, req.params.id)
  runComplianceReview(release.id).catch((err) => console.error('compliance review failed', err))
  res.json({ release: serializeRelease(release) })
}))

catalogRouter.post('/releases/:id/takedown', asyncRoute(async (req, res) => {
  const r = await loadRelease(req.user, req.params.id)
  if (!r) throw new HttpError(404, 'Release not found')
  if (!['approved', 'delivered', 'live'].includes(r.status)) throw new HttpError(409, 'Only released music can be taken down')
  const u = await one(`UPDATE releases SET status = 'takedown_requested', updated_at = now() WHERE id = $1 RETURNING *`, [r.id])
  await audit(req.user.id, 'release.takedown_requested', { releaseId: r.id })
  res.json({ release: serializeRelease(u) })
}))

// ---------- tracks ----------
catalogRouter.post('/releases/:id/tracks', asyncRoute(async (req, res) => {
  const r = await loadRelease(req.user, req.params.id)
  if (!r) throw new HttpError(404, 'Release not found')
  if (!EDITABLE.has(r.status)) throw new HttpError(409, 'Release is locked')
  const n = await one('SELECT count(*)::int AS n, COALESCE(max(position), 0)::int AS maxpos FROM tracks WHERE release_id = $1', [r.id])
  if (n.n >= 40) throw new HttpError(400, 'A release can have at most 40 tracks')
  const t = await one(
    `INSERT INTO tracks (release_id, user_id, position, artists, language, primary_genre, p_line_year, p_line)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [r.id, req.user.id, n.maxpos + 1, JSON.stringify(r.artists), r.language, r.primary_genre, r.p_line_year, r.p_line],
  )
  if (!r.multi) await query('UPDATE releases SET multi = true WHERE id = $1', [r.id])
  res.status(201).json({ track: serializeTrack(t) })
}))

const Writer = z.object({ name: z.string().trim().min(1).max(100), role: z.enum(['composer', 'lyricist', 'composer_lyricist', 'arranger', 'producer']).default('composer_lyricist'), publisher: z.string().max(100).optional(), ipi: z.string().max(20).optional() })
const AiTool = z.object({ name: z.string().max(60), plan: z.enum(['free', 'paid', 'enterprise', 'own_model']).optional(), version: z.string().max(40).optional(), songUrl: z.string().max(300).optional() })
const AiDisclosure = z.object({
  level: z.enum(['fully_generated', 'ai_assisted', 'human_with_ai_tools']).optional(),
  tools: z.array(AiTool).max(10).optional(),
  elements: z.array(z.enum(['vocals', 'instrumentation', 'composition', 'lyrics', 'mixing_mastering'])).optional(),
  humanContribution: z.string().max(2000).optional(),
  voiceOfRealPerson: z.boolean().optional(),
  voiceAuthorizationFileId: z.string().uuid().nullable().optional(),
  confirmations: z.object({ ownsRights: z.boolean(), noUnlicensedSamples: z.boolean(), notElsewhere: z.boolean(), consentScans: z.boolean() }).partial().optional(),
  aiTraining: z.enum(['opt_out', 'opt_in']).optional(),
})
const Split = z.object({ name: z.string().trim().min(1).max(100), email: z.string().max(200).optional(), wallet: z.string().max(60).optional(), role: z.string().max(40).optional(), share: z.number().min(0).max(100) })
export const TrackPatch = z.object({
  title: z.string().max(200),
  titleVersion: z.string().max(100),
  language: z.string().max(40),
  instrumental: z.boolean(),
  primaryGenre: z.string().max(40),
  secondaryGenre: z.string().max(40),
  artists: z.array(ArtistRef).max(20),
  writers: z.array(Writer).max(20),
  isrc: z.string().max(20),
  explicit: z.boolean(),
  previewStart: z.number().int().min(0).max(3600),
  audioFileId: z.string().uuid().nullable(),
  lyrics: z.string().max(20000),
  pLineYear: z.number().int().min(1900).max(2100).nullable(),
  pLine: z.string().max(200),
  aiDisclosure: AiDisclosure,
  splits: z.array(Split).max(20),
}).partial().strict()

async function loadTrack(user, id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) return null
  const t = await one('SELECT t.*, r.status AS release_status FROM tracks t JOIN releases r ON r.id = t.release_id WHERE t.id = $1 AND t.user_id = $2', [id, user.id])
  return t
}

export async function patchTrack(user, id, body) {
  const t = await loadTrack(user, id)
  if (!t) throw new HttpError(404, 'Track not found')
  if (!EDITABLE.has(t.release_status)) throw new HttpError(409, 'Release is locked')
  const p = TrackPatch.parse(body)
  if (p.isrc !== undefined) p.isrc = normalizeIsrc(p.isrc)
  if (p.audioFileId !== undefined) {
    await assertOwnFile(user, p.audioFileId, 'audio')
    if (p.audioFileId) {
      const f = await one('SELECT meta FROM files WHERE id = $1', [p.audioFileId])
      p.durationMs = f?.meta?.durationMs ?? null
    }
  }
  if (p.aiDisclosure) p.aiDisclosure = { ...(t.ai_disclosure || {}), ...p.aiDisclosure, confirmations: { ...(t.ai_disclosure?.confirmations || {}), ...(p.aiDisclosure.confirmations || {}) } }
  if (p.aiDisclosure?.voiceAuthorizationFileId) {
    const f = await one(`SELECT id FROM files WHERE id = $1 AND user_id = $2 AND kind = 'consent' AND status = 'ready'`, [p.aiDisclosure.voiceAuthorizationFileId, user.id])
    if (!f) throw new HttpError(400, 'Upload the signed consent document first')
  }
  return applyPatch('tracks', t.id, p)
}

catalogRouter.patch('/tracks/:id', asyncRoute(async (req, res) => {
  const t = await patchTrack(req.user, req.params.id, req.body)
  res.json({ track: serializeTrack(t) })
}))

catalogRouter.delete('/tracks/:id', asyncRoute(async (req, res) => {
  const t = await loadTrack(req.user, req.params.id)
  if (!t) throw new HttpError(404, 'Track not found')
  if (!EDITABLE.has(t.release_status)) throw new HttpError(409, 'Release is locked')
  const n = await one('SELECT count(*)::int AS n FROM tracks WHERE release_id = $1', [t.release_id])
  if (n.n <= 1) throw new HttpError(400, 'A release needs at least one track')
  await query('DELETE FROM tracks WHERE id = $1', [t.id])
  await query(`UPDATE tracks SET position = sub.rn FROM (SELECT id, row_number() OVER (ORDER BY position, created_at) AS rn FROM tracks WHERE release_id = $1) sub WHERE tracks.id = sub.id`, [t.release_id])
  res.json({ ok: true })
}))

catalogRouter.post('/releases/:id/tracks/reorder', asyncRoute(async (req, res) => {
  const r = await loadRelease(req.user, req.params.id)
  if (!r) throw new HttpError(404, 'Release not found')
  if (!EDITABLE.has(r.status)) throw new HttpError(409, 'Release is locked')
  const ids = z.array(z.string().uuid()).max(40).parse(req.body?.order)
  for (const [i, id] of ids.entries()) await query('UPDATE tracks SET position = $3 WHERE id = $1 AND release_id = $2', [id, r.id, i + 1])
  res.json({ ok: true })
}))

// Splits only change how CMG pays collaborators, not store metadata, so they stay editable after release.
catalogRouter.put('/tracks/:id/splits', asyncRoute(async (req, res) => {
  const t = await loadTrack(req.user, req.params.id)
  if (!t) throw new HttpError(404, 'Track not found')
  const splits = z.array(Split).max(20).parse(req.body?.splits)
  const total = splits.reduce((n, s) => n + s.share, 0)
  if (splits.length && Math.abs(total - 100) > 0.001) throw new HttpError(400, `Splits must total 100% (currently ${total}%)`)
  const u = await one('UPDATE tracks SET splits = $2, updated_at = now() WHERE id = $1 RETURNING *', [t.id, JSON.stringify(splits)])
  await audit(req.user.id, 'splits.updated', { trackId: t.id, splits })
  res.json({ track: serializeTrack(u) })
}))

catalogRouter.put('/releases/:id/splits', asyncRoute(async (req, res) => {
  const r = await loadRelease(req.user, req.params.id)
  if (!r) throw new HttpError(404, 'Release not found')
  const splits = z.array(Split).max(20).parse(req.body?.splits)
  const total = splits.reduce((n, s) => n + s.share, 0)
  if (splits.length && Math.abs(total - 100) > 0.001) throw new HttpError(400, `Splits must total 100% (currently ${total}%)`)
  await query('UPDATE tracks SET splits = $2, updated_at = now() WHERE release_id = $1', [r.id, JSON.stringify(splits)])
  await audit(req.user.id, 'splits.updated', { releaseId: r.id, splits })
  res.json({ ok: true })
}))
