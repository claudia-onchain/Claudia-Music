import { z } from 'zod'
import { one, query } from '../db/index.js'
import { balance, usage } from '../lib/credits.js'
import { PLANS } from '../lib/pricing.js'
import { GENRES, LANGUAGES, PLATFORMS, AI_LEVELS, AI_ELEMENTS, AI_TOOLS } from '../lib/catalog-data.js'
import { loadReleaseBundle, validateRelease, EDITABLE } from '../lib/releases.js'
import { lintRelease } from '../lib/lint.js'
import { patchRelease, patchTrack, ReleasePatch, TrackPatch } from '../routes/catalog.js'
import { boostCatalogFor } from '../lib/boosts.js'
import { summary as analyticsSummary } from '../lib/analytics.js'
import { proposeAction, publicAction } from './actions.js'

// Every tool runs as the signed-in artist (ctx.user). Model input never selects the user,
// and all lookups are ownership-checked, so an agent can't read or touch another account.

const uuid = z.string().uuid()

function compactRelease(b) {
  const { release: r, tracks, files } = b
  return {
    id: r.id, status: r.status, type: r.type, title: r.title, titleVersion: r.title_version,
    language: r.language, primaryGenre: r.primary_genre, secondaryGenre: r.secondary_genre,
    artists: r.artists, labelName: r.label_name, independent: r.independent, upc: r.upc,
    cLine: r.c_line, cLineYear: r.c_line_year, pLine: r.p_line, pLineYear: r.p_line_year,
    releaseDate: r.release_date instanceof Date ? r.release_date.toISOString().slice(0, 10) : r.release_date,
    preorderDate: r.preorder_date instanceof Date ? r.preorder_date.toISOString().slice(0, 10) : r.preorder_date,
    platforms: r.platforms, aiArtwork: r.ai_artwork, fastTrack: r.fast_track, reviewNote: r.review_note,
    cover: r.cover_file_id ? { status: files[r.cover_file_id]?.status, meta: files[r.cover_file_id]?.meta } : null,
    editable: EDITABLE.has(r.status),
    tracks: tracks.map((t) => ({
      id: t.id, position: t.position, title: t.title, titleVersion: t.title_version, language: t.language,
      instrumental: t.instrumental, primaryGenre: t.primary_genre, artists: t.artists, writers: t.writers,
      isrc: t.isrc, explicit: t.explicit, previewStart: t.preview_start, durationMs: t.duration_ms,
      hasLyrics: Boolean(t.lyrics), lyricsExcerpt: t.lyrics ? t.lyrics.slice(0, 600) : '',
      pLine: t.p_line, pLineYear: t.p_line_year, aiDisclosure: t.ai_disclosure, splits: t.splits,
      audio: t.audio_file_id ? { status: files[t.audio_file_id]?.status, meta: files[t.audio_file_id]?.meta } : null,
    })),
  }
}

async function ownedRelease(ctx, id) {
  const b = await loadReleaseBundle(ctx.user, id)
  if (!b) throw new Error('Release not found in this artist\'s catalog')
  return b
}

const TOOLS = {
  get_profile: {
    description: "Get the artist's profile, plan, credit balance and this month's usage limits.",
    input: z.object({}),
    async run(ctx) {
      const u = ctx.user
      const plan = PLANS[u.plan]
      return {
        displayName: u.display_name, xUsername: u.x_username, bio: u.bio, plan: plan.name,
        credits: await balance(u.id), boostDiscount: plan.boostDiscount,
        tracksThisMonth: `${await usage(u.id, 'tracks')} of ${plan.tracksPerMonth}`,
        goals: u.onboarding?.goals ?? null, memberSince: u.created_at,
      }
    },
  },
  list_releases: {
    description: "List the artist's releases with status, release date and track count.",
    input: z.object({}),
    async run(ctx) {
      return query(
        `SELECT r.id, r.title, r.type, r.status, r.release_date::text AS "releaseDate", r.primary_genre AS "primaryGenre",
                (SELECT count(*)::int FROM tracks t WHERE t.release_id = r.id) AS "trackCount"
         FROM releases r WHERE r.user_id = $1 AND NOT r.sandbox ORDER BY r.updated_at DESC LIMIT 50`, [ctx.user.id])
    },
  },
  get_release: {
    description: 'Get full metadata for one release and its tracks, including AI disclosure, splits and file checks.',
    input: z.object({ release_id: uuid }),
    async run(ctx, i) { return compactRelease(await ownedRelease(ctx, i.release_id)) },
  },
  validate_release: {
    description: 'Run the store-readiness checks on a release. Returns errors, warnings and tips with field paths and suggested fixes.',
    input: z.object({ release_id: uuid }),
    async run(ctx, i) {
      const b = await ownedRelease(ctx, i.release_id)
      return lintRelease(b.release, b.tracks, b.files)
    },
  },
  get_catalog_options: {
    description: 'Allowed genres, languages, stores (with notes on how each store treats AI music) and AI disclosure options.',
    input: z.object({}),
    async run() { return { genres: GENRES, languages: LANGUAGES, platforms: PLATFORMS, aiLevels: AI_LEVELS, aiElements: AI_ELEMENTS, aiTools: AI_TOOLS } },
  },
  update_release: {
    description: 'Edit metadata on a DRAFT release (only drafts and releases with requested changes are editable). Only include fields you are changing. Dates are YYYY-MM-DD. Never change artist names or the cover without the artist asking.',
    input: z.object({ release_id: uuid, fields: ReleasePatch }),
    mutates: true,
    async run(ctx, i) {
      const r = await patchRelease(ctx.user, i.release_id, i.fields)
      return { ok: true, updated: Object.keys(i.fields), status: r.status }
    },
  },
  update_track: {
    description: 'Edit metadata on a track of a DRAFT release, including the AI disclosure. Only include fields you are changing. Never tick rights confirmations (aiDisclosure.confirmations) on the artist\'s behalf; ask them to do it in the release editor.',
    input: z.object({ track_id: uuid, fields: TrackPatch.omit({ audioFileId: true, splits: true }) }),
    mutates: true,
    async run(ctx, i) {
      if (i.fields.aiDisclosure?.confirmations) delete i.fields.aiDisclosure.confirmations
      const t = await patchTrack(ctx.user, i.track_id, i.fields)
      return { ok: true, updated: Object.keys(i.fields), trackId: t.id }
    },
  },
  list_tasks: {
    description: "List the artist's open tasks (release checklists, campaign steps, career goals).",
    input: z.object({ include_done: z.boolean().optional() }),
    async run(ctx, i) {
      return query(
        `SELECT id, title, detail, due_date::text AS "dueDate", status, release_id AS "releaseId", source FROM tasks
         WHERE user_id = $1 ${i.include_done ? '' : "AND status = 'todo'"} ORDER BY due_date NULLS LAST, created_at LIMIT 100`, [ctx.user.id])
    },
  },
  create_tasks: {
    description: "Add tasks to the artist's plan (e.g. a release-campaign timeline or a 90-day career plan). Use concrete, dated, doable steps.",
    input: z.object({
      tasks: z.array(z.object({
        title: z.string().min(3).max(140),
        detail: z.string().max(1000).optional(),
        due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        release_id: uuid.optional(),
      })).min(1).max(20),
    }),
    mutates: true,
    async run(ctx, i) {
      const open = await one(`SELECT count(*)::int AS n FROM tasks WHERE user_id = $1 AND status = 'todo'`, [ctx.user.id])
      if (open.n + i.tasks.length > 200) throw new Error('Too many open tasks; complete or skip some first.')
      const ids = []
      for (const t of i.tasks) {
        if (t.release_id) await ownedRelease(ctx, t.release_id)
        const row = await one(
          `INSERT INTO tasks (user_id, release_id, source, title, detail, due_date) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
          [ctx.user.id, t.release_id ?? null, ctx.agentId, t.title, t.detail ?? '', t.due_date ?? null])
        ids.push(row.id)
      }
      return { created: ids.length, ids }
    },
  },
  update_task: {
    description: 'Mark a task done or skipped.',
    input: z.object({ task_id: uuid, status: z.enum(['todo', 'done', 'skipped']) }),
    mutates: true,
    async run(ctx, i) {
      const t = await one('UPDATE tasks SET status = $3 WHERE id = $1 AND user_id = $2 RETURNING id', [i.task_id, ctx.user.id, i.status])
      if (!t) throw new Error('Task not found')
      return { ok: true }
    },
  },
  get_analytics: {
    description: 'Streams and revenue imported from distributor reports, with daily series, top stores and countries. Optional release filter. Returns hasData=false when nothing has been imported yet.',
    input: z.object({ release_id: uuid.optional(), days: z.number().int().min(7).max(730).optional() }),
    async run(ctx, i) {
      if (i.release_id) await ownedRelease(ctx, i.release_id)
      const s = await analyticsSummary(ctx.user.id, { releaseId: i.release_id, days: i.days ?? 30 })
      return { ...s, series: s.series.slice(-60) }
    },
  },
  get_boost_catalog: {
    description: "Boosts the artist can buy with credits, with this artist's discounted price.",
    input: z.object({}),
    async run(ctx) { return { credits: await balance(ctx.user.id), boosts: boostCatalogFor(ctx.user) } },
  },
  academy_lookup: {
    description: 'Search the CMG Academy ("how to become an artist") lessons by topic. Returns lesson ids, titles and summaries, plus which ones the artist completed.',
    input: z.object({ topic: z.string().max(100).optional() }),
    async run(ctx, i) {
      const { allLessons } = await import('../lib/academy.js')
      const done = new Set((await query('SELECT lesson_id FROM academy_progress WHERE user_id = $1', [ctx.user.id])).map((r) => r.lesson_id))
      const q = (i.topic || '').toLowerCase()
      return allLessons()
        .filter((l) => !q || `${l.title} ${l.summary} ${l.body}`.toLowerCase().includes(q))
        .slice(0, 12)
        .map((l) => ({ id: l.id, title: l.title, summary: l.summary, minutes: l.minutes, completed: done.has(l.id) }))
    },
  },
  get_lesson: {
    description: 'Read one Academy lesson in full.',
    input: z.object({ lesson_id: z.string().max(80) }),
    async run(_ctx, i) {
      const { findLesson } = await import('../lib/academy.js')
      const l = findLesson(i.lesson_id)
      if (!l) throw new Error('Lesson not found')
      return { id: l.id, title: l.title, body: l.body, checklist: l.checklist }
    },
  },
  propose_boost: {
    description: 'Propose buying a boost for the artist. This does NOT buy it: it creates an approval card the artist must accept. Explain why in `reason`.',
    input: z.object({ boost_id: z.string().max(40), release_id: uuid.optional(), reason: z.string().min(5).max(400) }),
    approval: true,
    async run(ctx, i) {
      const boost = boostCatalogFor(ctx.user).find((b) => b.id === i.boost_id)
      if (!boost) throw new Error('Unknown boost id; call get_boost_catalog')
      if (boost.scope === 'release') {
        if (!i.release_id) throw new Error('This boost needs a release_id')
        await ownedRelease(ctx, i.release_id)
      }
      const action = await proposeAction(ctx.user, ctx.threadId, {
        kind: 'purchase_boost',
        input: { boostId: boost.id, releaseId: i.release_id ?? null },
        summary: `${boost.name} for ${boost.price} credit${boost.price === 1 ? '' : 's'}: ${i.reason}`,
        costCredits: boost.price,
      })
      ctx.emit('action_pending', { action: publicAction(action) })
      return { status: 'awaiting_artist_approval', actionId: action.id }
    },
  },
  propose_submit_release: {
    description: 'Propose submitting a release for review and delivery to stores. Only after validate_release shows zero errors. Creates an approval card; the artist decides.',
    input: z.object({ release_id: uuid, note: z.string().max(400).optional() }),
    approval: true,
    async run(ctx, i) {
      const { release, report } = await validateRelease(ctx.user, i.release_id)
      if (release.user_id !== ctx.user.id) throw new Error('Release not found')
      if (!report.ready) return { status: 'not_ready', errors: report.issues.filter((x) => x.level === 'error').map((x) => x.message) }
      const action = await proposeAction(ctx.user, ctx.threadId, {
        kind: 'submit_release',
        input: { releaseId: release.id },
        summary: `Submit "${release.title}" for review and delivery to ${release.platforms.length} stores${i.note ? `: ${i.note}` : ''}`,
      })
      ctx.emit('action_pending', { action: publicAction(action) })
      return { status: 'awaiting_artist_approval', actionId: action.id }
    },
  },
}

export function toolDefs(names) {
  return names.map((name) => {
    const t = TOOLS[name]
    const schema = z.toJSONSchema(t.input, { target: 'draft-7', io: 'input' })
    delete schema.$schema
    return { name, description: t.description, input_schema: schema, eager_input_streaming: true }
  })
}

export async function runTool(ctx, name, rawInput) {
  const t = TOOLS[name]
  if (!t || !ctx.allowed.includes(name)) return { isError: true, content: `Unknown tool ${name}` }
  const parsed = t.input.safeParse(rawInput ?? {})
  if (!parsed.success) {
    return { isError: true, content: `INVALID_INPUT: ${parsed.error.issues.map((x) => `${x.path.join('.')}: ${x.message}`).join('; ').slice(0, 800)}` }
  }
  try {
    const out = await t.run(ctx, parsed.data)
    return { isError: false, content: JSON.stringify(out ?? { ok: true }), mutates: Boolean(t.mutates || t.approval) }
  } catch (err) {
    return { isError: true, content: err.message?.slice(0, 800) || 'Tool failed' }
  }
}

export const TOOL_NAMES = Object.keys(TOOLS)
