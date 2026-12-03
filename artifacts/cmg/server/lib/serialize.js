import { publicFile } from '../uploads/pipeline.js'

export const toCamel = (s) => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase())
export const toSnake = (s) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)

export function camelize(row) {
  if (!row) return row
  const out = {}
  for (const [k, v] of Object.entries(row)) out[toCamel(k)] = v
  return out
}

const dateOnly = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ?? null)

export function serializeRelease(r, { tracks, files, deliveries } = {}) {
  const out = camelize(r)
  out.originalReleaseDate = dateOnly(r.original_release_date)
  out.releaseDate = dateOnly(r.release_date)
  out.preorderDate = dateOnly(r.preorder_date)
  delete out.userId
  if (files) out.cover = publicFile(files[r.cover_file_id]) ?? null
  if (tracks) out.tracks = tracks.map((t) => serializeTrack(t, files))
  if (deliveries) out.deliveries = deliveries.map((d) => camelize(d))
  return out
}

export function serializeTrack(t, files) {
  const out = camelize(t)
  delete out.userId
  if (files) out.audio = publicFile(files[t.audio_file_id]) ?? null
  return out
}
