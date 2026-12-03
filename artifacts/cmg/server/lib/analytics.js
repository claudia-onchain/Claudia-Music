import crypto from 'node:crypto'
import { query, tx } from '../db/index.js'
import { HttpError } from '../auth/middleware.js'

// Stream/revenue data comes from the distribution partner's statements. Artists (or the team)
// import them as CSV: date, platform, isrc, streams, revenue[, country]. Nothing here is simulated.
const HEADER_ALIASES = {
  day: ['date', 'day', 'reporting_date', 'sale_date'],
  platform: ['platform', 'store', 'dsp', 'service'],
  isrc: ['isrc'],
  streams: ['streams', 'quantity', 'units', 'plays'],
  revenue: ['revenue', 'earnings', 'net_revenue', 'amount', 'royalty'],
  country: ['country', 'territory', 'country_code'],
}

function parseCsvLine(line) {
  const out = []
  let cur = ''
  let q = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++ } else if (c === '"') q = false
      else cur += c
    } else if (c === '"') q = true
    else if (c === ',' || c === ';' || c === '\t') { out.push(cur); cur = '' } else cur += c
  }
  out.push(cur)
  return out.map((s) => s.trim())
}

export async function importCsv(userId, text) {
  if (typeof text !== 'string' || text.length > 10_000_000) throw new HttpError(400, 'CSV must be under 10 MB')
  const lines = text.split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) throw new HttpError(400, 'CSV has no data rows')
  const header = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'))
  const idx = {}
  for (const [key, aliases] of Object.entries(HEADER_ALIASES)) idx[key] = header.findIndex((h) => aliases.includes(h))
  for (const req of ['day', 'platform', 'streams']) if (idx[req] < 0) throw new HttpError(400, `CSV needs a "${HEADER_ALIASES[req][0]}" column`)
  const tracks = await query('SELECT t.isrc, t.release_id FROM tracks t WHERE t.user_id = $1 AND t.isrc <> $2', [userId, ''])
  const byIsrc = Object.fromEntries(tracks.map((t) => [t.isrc, t.release_id]))
  const ref = crypto.randomUUID()
  let rows = 0
  let skipped = 0
  await tx(async (t) => {
    for (const line of lines.slice(1, 200_001)) {
      const c = parseCsvLine(line)
      const day = (c[idx.day] || '').slice(0, 10)
      const streams = Number.parseInt(c[idx.streams], 10)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(streams)) { skipped++; continue }
      const isrc = idx.isrc >= 0 ? (c[idx.isrc] || '').toUpperCase().replace(/[^A-Z0-9]/g, '') : ''
      if (isrc && !byIsrc[isrc]) { skipped++; continue } // only the artist's own ISRCs
      const revenue = idx.revenue >= 0 ? Number.parseFloat(String(c[idx.revenue]).replace(/[^0-9.-]/g, '')) || 0 : 0
      await t.query(
        `INSERT INTO stream_stats (user_id, release_id, isrc, day, platform, country, streams, revenue_micros, import_ref)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [userId, byIsrc[isrc] ?? null, isrc, day, String(c[idx.platform]).slice(0, 40), idx.country >= 0 ? String(c[idx.country]).slice(0, 8) : '', streams, Math.round(revenue * 1e6), ref],
      )
      rows++
    }
  })
  return { imported: rows, skipped, importRef: ref }
}

export async function summary(userId, { releaseId = null, days = 30 } = {}) {
  const d = Math.min(Math.max(Number(days) || 30, 7), 730)
  const params = [userId, d]
  let filter = ''
  if (releaseId) { params.push(releaseId); filter = 'AND release_id = $3' }
  const [series, platforms, countries, totals, prev] = await Promise.all([
    query(`SELECT day::text AS day, sum(streams)::int AS streams, (sum(revenue_micros) / 1e6)::float AS revenue
           FROM stream_stats WHERE user_id = $1 AND day > current_date - $2::int ${filter} GROUP BY day ORDER BY day`, params),
    query(`SELECT platform, sum(streams)::int AS streams, (sum(revenue_micros) / 1e6)::float AS revenue
           FROM stream_stats WHERE user_id = $1 AND day > current_date - $2::int ${filter} GROUP BY platform ORDER BY 2 DESC LIMIT 12`, params),
    query(`SELECT country, sum(streams)::int AS streams FROM stream_stats
           WHERE user_id = $1 AND day > current_date - $2::int AND country <> '' ${filter} GROUP BY country ORDER BY 2 DESC LIMIT 10`, params),
    query(`SELECT COALESCE(sum(streams), 0)::int AS streams, COALESCE(sum(revenue_micros) / 1e6, 0)::float AS revenue
           FROM stream_stats WHERE user_id = $1 AND day > current_date - $2::int ${filter}`, params),
    query(`SELECT COALESCE(sum(streams), 0)::int AS streams FROM stream_stats
           WHERE user_id = $1 AND day > current_date - ($2::int * 2) AND day <= current_date - $2::int ${filter}`, params),
  ])
  const t = totals[0]
  const p = prev[0].streams
  return {
    days: d,
    totals: { streams: t.streams, revenue: t.revenue, changePct: p ? ((t.streams - p) / p) * 100 : null },
    series,
    platforms,
    countries,
    hasData: t.streams > 0 || series.length > 0,
  }
}

export async function lifetimeEarnings(userId) {
  const rows = await query(
    `SELECT to_char(day, 'YYYY-MM') AS month, sum(streams)::int AS streams, (sum(revenue_micros) / 1e6)::float AS revenue
     FROM stream_stats WHERE user_id = $1 GROUP BY 1 ORDER BY 1 DESC LIMIT 24`,
    [userId],
  )
  const total = rows.reduce((n, r) => n + r.revenue, 0)
  return { months: rows, total }
}
