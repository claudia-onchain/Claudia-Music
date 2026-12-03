import React, { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Check, Disc3, Music2 } from 'lucide-react'
import { api, fileUrl } from '../../../lib/api.js'
import { cx } from '../../../components/index.js'

/* ---------- catalog options (cached for the session) ---------- */
let optionsPromise = null
export function loadOptions() {
  optionsPromise ||= api.get('/api/catalog/options').catch((err) => {
    optionsPromise = null
    throw err
  })
  return optionsPromise
}
export function useOptions() {
  const [opts, setOpts] = useState(null)
  useEffect(() => {
    let live = true
    loadOptions().then((o) => live && setOpts(o)).catch(() => {})
    return () => { live = false }
  }, [])
  return opts
}

/* ---------- cover thumbnail via short-lived signed URL ---------- */
const urlCache = new Map() // fileId -> { url, at }
export function useFileUrl(fileId, variant) {
  const key = fileId ? `${fileId}:${variant || ''}` : null
  const cached = key ? urlCache.get(key) : null
  const fresh = cached && Date.now() - cached.at < 4 * 60_000
  const [url, setUrl] = useState(fresh ? cached.url : null)
  useEffect(() => {
    if (!key) return setUrl(null)
    const c = urlCache.get(key)
    if (c && Date.now() - c.at < 4 * 60_000) return setUrl(c.url)
    let live = true
    fileUrl(fileId, variant)
      .then((u) => {
        urlCache.set(key, { url: u, at: Date.now() })
        if (live) setUrl(u)
      })
      .catch(() => live && setUrl(null))
    return () => { live = false }
  }, [key, fileId, variant])
  return url
}

export function CoverArt({ fileId, size, className, shine, alt = '', style }) {
  const url = useFileUrl(fileId, 'preview')
  const [loaded, setLoaded] = useState(false)
  return (
    <div className={cx('rel-cover', shine && 'rel-cover--shine', className)} style={{ width: size, height: size, ...style }}>
      {url ? (
        <motion.img
          src={url}
          alt={alt}
          initial={{ opacity: 0, scale: 1.04 }}
          animate={loaded ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.45 }}
          onLoad={() => setLoaded(true)}
          draggable={false}
        />
      ) : (
        <Disc3 aria-hidden="true" />
      )}
    </div>
  )
}

/* ---------- formatting ---------- */
export const TYPE_LABEL = { single: 'Single', ep: 'EP', album: 'Album' }
export function fmtDuration(ms) {
  if (!ms) return '0 sec'
  const s = Math.round(ms / 1000)
  const m = Math.floor(s / 60)
  return m ? `${m} min ${s % 60} sec` : `${s} sec`
}
export function fmtClock(sec) {
  const s = Math.max(0, Math.round(sec || 0))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
export function parseClock(v) {
  const m = /^(\d{1,3}):([0-5]?\d)$/.exec(String(v).trim())
  if (m) return Number(m[1]) * 60 + Number(m[2])
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null
}
export function fmtDate(d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!d) return '–'
  const date = typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T12:00:00`) : new Date(d)
  if (Number.isNaN(date.getTime())) return '–'
  return date.toLocaleDateString(undefined, opts)
}
export function artistLine(artists = []) {
  const main = artists.filter((a) => (a.role || 'main') === 'main').map((a) => a.name)
  const feat = artists.filter((a) => a.role === 'featuring').map((a) => a.name)
  const line = main.length > 3 ? 'Various Artists' : main.join(', ')
  return feat.length ? `${line || 'Unknown'} feat. ${feat.join(', ')}` : line || 'Unknown artist'
}
export const isoToday = () => new Date().toISOString().slice(0, 10)
export function addDays(iso, n) {
  const d = new Date(`${iso || isoToday()}T12:00:00`)
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}
export function daysFromToday(iso) {
  if (!iso) return null
  const a = new Date(`${isoToday()}T12:00:00`)
  const b = new Date(`${iso}T12:00:00`)
  return Math.round((b - a) / 86400_000)
}

export const EDITABLE = new Set(['draft', 'changes_requested'])

/* ---------- lint issues index ---------- */
// Server paths look like "release.title", "track:<uuid>.ai_disclosure.tools".
export function indexIssues(report) {
  const map = new Map()
  for (const i of report?.issues ?? []) {
    if (i.level === 'tip') continue
    const prev = map.get(i.path)
    if (!prev || (prev.level !== 'error' && i.level === 'error')) map.set(i.path, i)
  }
  return {
    get: (path) => map.get(path) ?? null,
    msg: (path) => map.get(path)?.message ?? null,
    error: (path) => (map.get(path)?.level === 'error' ? map.get(path).message : null),
    // first issue whose path starts with prefix
    under: (prefix) => [...map.values()].filter((i) => i.path.startsWith(prefix)),
  }
}

// Which wizard step owns a lint path.
export function stepForPath(path) {
  if (/^release\.(cover_file_id|ai_artwork)/.test(path)) return 0
  if (/^release\.(platforms|release_date|preorder_date)/.test(path)) return 3
  if (path.startsWith('track:') || path === 'release.tracks') return 2
  return 1
}
export const fieldDomId = (path) => `fld-${path.replace(/[^a-zA-Z0-9_-]/g, '-')}`

// Strip the "Track N: " prefix the server adds when the field is shown in context.
export const bare = (msg) => (msg ? msg.replace(/^Track \d+:\s*/, '') : msg)

/* ---------- small pieces ---------- */
export function ScoreRing({ value = 0, size = 132, label = 'ready' }) {
  const r = 52
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, value))
  const tone = v >= 100 ? 'var(--success)' : v >= 70 ? 'var(--primary)' : v >= 40 ? 'var(--warning)' : 'var(--danger)'
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={`Readiness ${v} out of 100`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--surface-3)" strokeWidth="10" />
        <motion.circle
          cx="60" cy="60" r={r} fill="none" stroke={tone} strokeWidth="10" strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - v / 100) }}
          transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }}
        />
      </svg>
      <div className="ring__label">
        <div>
          <div className="ring__value">{Math.round(v)}</div>
          <div className="ring__sub">{label}</div>
        </div>
      </div>
    </div>
  )
}

export function TypeIcon({ type }) {
  return type === 'single' ? <Music2 aria-hidden="true" /> : <Disc3 aria-hidden="true" />
}

const TL = [
  ['draft', 'Draft'],
  ['in_review', 'In review'],
  ['approved', 'Approved'],
  ['delivered', 'Delivered'],
  ['live', 'Live'],
]
const TL_INDEX = { draft: 0, changes_requested: 1, rejected: 1, in_review: 1, approved: 2, delivered: 3, live: 4, takedown_requested: 4, taken_down: 4 }
export function StatusTimeline({ status }) {
  const at = TL_INDEX[status] ?? 0
  return (
    <ol className="timeline" aria-label="Release progress">
      {TL.map(([key, label], i) => {
        const done = i < at || (i === at && status === 'live')
        const current = i === at && !done
        return (
          <li key={key} className={cx(done && 'done', current && 'current')} aria-current={current ? 'step' : undefined}>
            <motion.span
              className="timeline__dot"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: i * 0.08, type: 'spring', stiffness: 400, damping: 22 }}
            >
              {done && <Check strokeWidth={3} />}
            </motion.span>
            {i === 1 && status === 'changes_requested' ? 'Changes requested' : i === 1 && status === 'rejected' ? 'Rejected' : label}
          </li>
        )
      })}
    </ol>
  )
}

// Platform monogram badge with a stable brand-ish color.
const PLAT_COLORS = {
  spotify: '#1db954', apple: '#fa243c', amazon: '#25d1da', youtube_music: '#ff0000', deezer: '#a238ff', tidal: '#111111',
  pandora: '#224099', soundcloud: '#ff5500', audiomack: '#ffa200', anghami: '#9b51e0', boomplay: '#0b6cff', jiosaavn: '#2bc5b4',
  netease: '#c20c0c', tencent: '#31c27c', kkbox: '#09cef6', awa: '#1a1a1a', line_music: '#06c755', qobuz: '#000000',
  '7digital': '#00b2a9', tiktok: '#111111', meta: '#0866ff', snapchat: '#d9c600', shazam: '#0088ff', peloton: '#181a1d', beatport: '#01ff95',
}
export function PlatformLogo({ id, name, size = 34 }) {
  const label = (name || id).replace(/[^A-Za-z0-9]/g, '').slice(0, id === 'youtube_music' ? 2 : 2).toUpperCase()
  const bg = PLAT_COLORS[id] ?? '#6b635a'
  const dark = ['snapchat', 'beatport', 'amazon', 'kkbox', 'audiomack'].includes(id)
  return (
    <span className="plat__logo" style={{ width: size, height: size, background: bg, color: dark ? '#111' : '#fff', fontSize: size * 0.34 }} aria-hidden="true">
      {label}
    </span>
  )
}
