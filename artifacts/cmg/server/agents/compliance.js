import { one, query } from '../db/index.js'
import { lintRelease } from '../lib/lint.js'
import { readPreviewBytes } from '../uploads/pipeline.js'
import { anthropic, createMessage } from './client.js'

const FINDING = {
  type: 'object',
  additionalProperties: false,
  required: ['severity', 'message'],
  properties: { severity: { type: 'string', enum: ['info', 'warning', 'blocker'] }, message: { type: 'string' } },
}
const REVIEW_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['verdict', 'risk', 'summary', 'artwork', 'metadata', 'disclosure'],
  properties: {
    verdict: { type: 'string', enum: ['approve', 'changes_requested', 'reject'] },
    risk: { type: 'string', enum: ['low', 'medium', 'high'] },
    summary: { type: 'string' },
    artwork: { type: 'array', items: FINDING },
    metadata: { type: 'array', items: FINDING },
    disclosure: { type: 'array', items: FINDING },
  },
}

const REVIEWER_SYSTEM = `You are the compliance reviewer for CMG, a distributor of AI-made music. You pre-screen releases before a human moderator decides.
Check, and report only real problems:
- Artwork: text other than artist name/title, URLs, social handles, QR codes, logos/trademarks, sexually explicit or violent imagery, pixelation/blur, likeness of a real celebrity, misleading "official"/label branding.
- Metadata: store style rules, artist names that impersonate or closely imitate well-known artists, titles that reference famous songs/artists to game search, spam patterns (generic keyword titles, "relaxing sleep music 47").
- AI disclosure: consistency between the disclosure, the artwork and the metadata (e.g. claims of human vocals but "AI voice of <famous singer>"), voice clones of real people, free-tier generator use, missing human contribution on claims of authorship.
Verdict: "approve" when nothing blocks delivery, "changes_requested" when the artist can fix it, "reject" for impersonation, infringement or clear spam. Write the summary for the moderator in two sentences.`

export async function runComplianceReview(releaseId) {
  const release = await one('SELECT * FROM releases WHERE id = $1', [releaseId])
  if (!release) return
  const tracks = await query('SELECT * FROM tracks WHERE release_id = $1 ORDER BY position', [releaseId])
  const ids = [release.cover_file_id, ...tracks.map((t) => t.audio_file_id)].filter(Boolean)
  const fileRows = ids.length ? await query('SELECT * FROM files WHERE id = ANY($1::uuid[])', [ids]) : []
  const files = Object.fromEntries(fileRows.map((f) => [f.id, f]))
  const lint = lintRelease(release, tracks, files)
  const flags = fileRows.flatMap((f) => f.flags || [])

  let ai = null
  let aiError = null
  if (anthropic()) {
    try {
      const content = []
      const cover = files[release.cover_file_id]
      if (cover?.status === 'ready') {
        const bytes = await readPreviewBytes(cover)
        content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: bytes.toString('base64') } })
      }
      const payload = {
        release: {
          title: release.title, titleVersion: release.title_version, type: release.type, genre: release.primary_genre,
          artists: release.artists, label: release.independent ? '(independent)' : release.label_name,
          cLine: release.c_line, pLine: release.p_line, aiArtwork: release.ai_artwork, platforms: release.platforms,
        },
        tracks: tracks.map((t) => ({
          title: t.title, version: t.title_version, artists: t.artists, writers: t.writers, explicit: t.explicit,
          language: t.instrumental ? 'instrumental' : t.language, lyricsExcerpt: (t.lyrics || '').slice(0, 1500),
          aiDisclosure: t.ai_disclosure, durationMs: t.duration_ms,
        })),
        automatedChecks: lint.issues.filter((i) => i.level !== 'tip').map((i) => `${i.level}: ${i.message}`),
        fileFlags: flags,
      }
      content.push({ type: 'text', text: `Review this release.\n\n${JSON.stringify(payload, null, 2)}` })
      const msg = await createMessage({
        max_tokens: 4000,
        system: REVIEWER_SYSTEM,
        messages: [{ role: 'user', content }],
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: REVIEW_SCHEMA } },
      })
      if (msg.stop_reason === 'refusal') aiError = 'Reviewer declined; needs manual review.'
      else {
        const text = msg.content.find((b) => b.type === 'text')?.text
        ai = text ? JSON.parse(text) : null
      }
    } catch (err) {
      aiError = err.message
    }
  } else {
    aiError = 'AI reviewer not configured; manual review only.'
  }
  const report = { lint: { errors: lint.errors, warnings: lint.warnings, issues: lint.issues }, ai, aiError, fileFlags: flags, generatedAt: new Date().toISOString() }
  await query('UPDATE releases SET review_report = $2 WHERE id = $1', [releaseId, report])
  return report
}
