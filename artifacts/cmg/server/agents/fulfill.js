import { one, query } from '../db/index.js'
import { lintRelease } from '../lib/lint.js'
import { refundBoost } from '../lib/boosts.js'
import { summary as analyticsSummary } from '../lib/analytics.js'
import { anthropic, createMessage } from './client.js'
import { AGENTS } from './definitions.js'

// Boosts fulfilled by agents. Output is a structured document stored on the order; failures refund.
const DOC_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'sections', 'tasks'],
  properties: {
    title: { type: 'string' },
    sections: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['heading', 'body'], properties: { heading: { type: 'string' }, body: { type: 'string' } } },
    },
    tasks: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['title', 'detail', 'dueInDays'],
        properties: { title: { type: 'string' }, detail: { type: 'string' }, dueInDays: { type: 'integer' } },
      },
    },
  },
}

const BRIEFS = {
  'promo-pack': `Create a Promo Pack for this release. Sections (Markdown bodies): "Press release" (≈250 words, factual, honest about AI being part of the process in a confident way), "Short bio" (≈80 words), "Social captions" (10 numbered captions for TikTok/Instagram/X with hooks, varied lengths, a few hashtags, no fake claims), "Curator pitch email" (subject line + ≈120-word body), "Release-week posting plan" (day by day). tasks: 5–8 promo steps relative to the release date.`,
  'clearance-scan': `Run a Clearance Scan: a deep pre-submission review. Sections: "Verdict" (ready / fix first, with the top 3 risks), "Generator licence" (for each AI tool and plan: can this be released commercially? what proof to keep), "Impersonation & likeness" (artist name, vocals, artwork), "Metadata & store rules" (explain each automated finding in plain words with the fix), "AI disclosure mapping" (how this track will appear under Spotify DDEX AI credits and Apple Music Transparency Tags), "Reach expectations" (e.g. Deezer recommendation exclusion for fully AI tracks). tasks: concrete fixes.`,
  'cover-concepts': `Create four cover art concepts. For each section: heading = concept name; body = art direction (subject, palette, typography for artist + title only, composition) and a ready-to-use image-generation prompt. Every concept must follow store rules: square 3000×3000, no URLs/handles/logos, no text except artist and title, nothing explicit, no real people's likeness. tasks: 2–3 steps (pick, generate at 3000px, run the Cover art checker in Tools).`,
  'career-plan': `Build a 90-day career plan for this artist. Sections: "Where you are" (honest snapshot from catalog and analytics; say if there is no data), "Your 90-day goal", "Month 1", "Month 2", "Month 3", "Weekly rhythm", "Skills to build" (link Academy topics by name). tasks: 10–14 dated steps across the 90 days.`,
}

async function context(order) {
  const user = await one('SELECT * FROM users WHERE id = $1', [order.user_id])
  let release = null
  let lint = null
  if (order.release_id) {
    release = await one('SELECT * FROM releases WHERE id = $1 AND user_id = $2', [order.release_id, order.user_id])
    const tracks = await query('SELECT * FROM tracks WHERE release_id = $1 ORDER BY position', [order.release_id])
    const ids = [release?.cover_file_id, ...tracks.map((t) => t.audio_file_id)].filter(Boolean)
    const files = Object.fromEntries((ids.length ? await query('SELECT * FROM files WHERE id = ANY($1::uuid[])', [ids]) : []).map((f) => [f.id, f]))
    lint = release ? lintRelease(release, tracks, files) : null
    release = release && {
      title: release.title, version: release.title_version, type: release.type, genre: release.primary_genre,
      artists: release.artists, releaseDate: release.release_date, aiArtwork: release.ai_artwork, platforms: release.platforms,
      tracks: tracks.map((t) => ({ title: t.title, explicit: t.explicit, durationMs: t.duration_ms, aiDisclosure: t.ai_disclosure, lyricsExcerpt: (t.lyrics || '').slice(0, 800), writers: t.writers })),
    }
  }
  const releases = await query('SELECT title, type, status, release_date::text AS date, primary_genre AS genre FROM releases WHERE user_id = $1 AND NOT sandbox ORDER BY created_at DESC LIMIT 20', [order.user_id])
  const stats = await analyticsSummary(order.user_id, { days: 90 })
  return {
    today: new Date().toISOString().slice(0, 10),
    artist: { name: user.display_name, x: user.x_username, bio: user.bio, plan: user.plan, goals: user.onboarding?.goals ?? null },
    release, automatedChecks: lint?.issues?.map((i) => `${i.level}: ${i.message}`) ?? null,
    catalog: releases, analytics90d: { hasData: stats.hasData, totals: stats.totals, platforms: stats.platforms.slice(0, 5) },
  }
}

export async function fulfillAgentBoost(orderId) {
  const order = await one(`UPDATE boost_orders SET status = 'in_progress' WHERE id = $1 AND status = 'queued' RETURNING *`, [orderId])
  if (!order) return
  if (!anthropic()) return refundBoost(order.id, 'AI is not configured')
  const brief = BRIEFS[order.boost_id]
  if (!brief) return refundBoost(order.id, 'Unknown boost')
  try {
    const ctx = await context(order)
    const agent = order.boost_id === 'career-plan' ? AGENTS.coach : order.boost_id === 'clearance-scan' ? AGENTS.release : AGENTS.campaign
    const msg = await createMessage({
      max_tokens: 16000,
      system: agent.system,
      messages: [{ role: 'user', content: `${brief}\n\nArtist context (JSON):\n${JSON.stringify(ctx, null, 2)}` }],
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: DOC_SCHEMA } },
    })
    if (msg.stop_reason === 'refusal') return refundBoost(order.id, 'The agent could not produce this')
    const doc = JSON.parse(msg.content.find((b) => b.type === 'text')?.text ?? '{}')
    const today = Date.now()
    for (const t of (doc.tasks || []).slice(0, 20)) {
      const due = new Date(today + Math.max(0, Math.min(365, t.dueInDays || 0)) * 86400_000).toISOString().slice(0, 10)
      await query(`INSERT INTO tasks (user_id, release_id, source, title, detail, due_date) VALUES ($1, $2, $3, $4, $5, $6)`,
        [order.user_id, order.release_id, `boost:${order.boost_id}`, String(t.title).slice(0, 140), String(t.detail || '').slice(0, 1000), due])
    }
    await query(`UPDATE boost_orders SET status = 'done', output = $2 WHERE id = $1`, [order.id, doc])
  } catch (err) {
    console.error('fulfillAgentBoost', err)
    await refundBoost(order.id, 'Generation failed, credits refunded')
  }
}
