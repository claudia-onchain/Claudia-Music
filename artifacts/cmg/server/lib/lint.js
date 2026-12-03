// Release readiness rules: store style guides (Apple/Spotify), DSP specs and CMG's AI-music policy.
// Every issue has a machine path so the UI and agents can jump to / fix the field.

const EMOJI = /\p{Extended_Pictographic}/u
const FEAT = /\b(feat\.?|ft\.?|featuring)\s/i
const BANNED_TITLE_WORDS = /\b(official|explicit|clean version|exclusive|free download|out now|new single|prod\.? by)\b/i
const TYPE_WORDS = /\s[-–(]\s*(single|ep|album)\s*\)?$/i
const PROFANITY = /\b(fuck\w*|shit\w*|bitch\w*|cunt|motherfuck\w*|nigg\w*|dick|pussy|ass(hole)?)\b/i

const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'nor', 'of', 'on', 'or', 'the', 'to', 'up', 'vs', 'via'])
export function titleCase(s) {
  return String(s).split(/(\s+)/).map((w, i, all) => {
    if (/^\s+$/.test(w) || !w) return w
    const lower = w.toLowerCase()
    const first = i === 0
    const last = i === all.length - 1
    if (!first && !last && SMALL_WORDS.has(lower)) return lower
    if (/[A-Z].*[A-Z]/.test(w.slice(1)) && w !== w.toUpperCase()) return w // keep stylized words like "iPhone", "McCartney"
    return lower.charAt(0).toUpperCase() + lower.slice(1)
  }).join('')
}

function titleIssues(value, path, label) {
  const out = []
  const v = String(value ?? '').trim()
  if (!v) return [{ level: 'error', path, message: `${label} is required.` }]
  if (v.length > 120) out.push({ level: 'error', path, message: `${label} is too long (max 120 characters).` })
  if (EMOJI.test(v)) out.push({ level: 'error', path, message: `${label} can't contain emojis.` })
  if (FEAT.test(v)) out.push({ level: 'error', path, message: `Don't put featured artists in the ${label.toLowerCase()}. Add them as "Featuring" artists instead.` })
  if (BANNED_TITLE_WORDS.test(v)) out.push({ level: 'error', path, message: `${label} contains promotional or descriptive words stores reject (e.g. "Official", "Explicit", "Out now").` })
  if (TYPE_WORDS.test(v)) out.push({ level: 'warning', path, message: `Remove "Single/EP/Album" from the ${label.toLowerCase()}; stores add the format themselves.` })
  if (v.length > 4 && v === v.toUpperCase() && /[A-Z]/.test(v)) out.push({ level: 'warning', path, message: `${label} is in ALL CAPS. Stores only allow that when it's the real stylization.`, fix: titleCase(v) })
  else if (v !== titleCase(v) && v === v.toLowerCase()) out.push({ level: 'tip', path, message: `Stores prefer title case.`, fix: titleCase(v) })
  if (/\s{2,}/.test(v) || v !== String(value)) out.push({ level: 'warning', path, message: `${label} has extra spaces.`, fix: v.replace(/\s{2,}/g, ' ') })
  return out
}

function daysUntil(date) {
  if (!date) return null
  const d = new Date(`${String(date).slice(0, 10)}T00:00:00Z`)
  const today = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z')
  return Math.round((d - today) / 86400_000)
}

export function expectedType(trackCount, totalMs) {
  if (trackCount <= 3 && totalMs < 30 * 60_000) return 'single'
  if (trackCount <= 6 && totalMs < 30 * 60_000) return 'ep'
  return 'album'
}

function aiIssues(t, path) {
  const out = []
  const d = t.ai_disclosure || {}
  const p = `${path}.ai_disclosure`
  if (!d.level) out.push({ level: 'error', path: `${p}.level`, message: 'Choose how AI was used on this track.' })
  if (!Array.isArray(d.tools) || d.tools.length === 0) out.push({ level: 'error', path: `${p}.tools`, message: 'List the AI tool(s) used to make this track.' })
  for (const tool of d.tools || []) {
    if (!tool?.name) out.push({ level: 'error', path: `${p}.tools`, message: 'Each AI tool needs a name.' })
    if (tool?.plan === 'free') out.push({ level: 'error', path: `${p}.tools`, message: `${tool.name || 'This tool'} was used on a free plan. Free-tier output usually can't be released commercially (for example Suno's free plan gives ownership to Suno). Regenerate or export on a paid plan.` })
    if (!tool?.plan) out.push({ level: 'error', path: `${p}.tools`, message: `Tell us which ${tool?.name || 'tool'} plan you were on when you generated this track.` })
    if (/udio/i.test(tool?.name || '')) out.push({ level: 'warning', path: `${p}.tools`, message: 'Udio has restricted downloads and commercial export since its 2025 label settlements. Make sure your licence allows distribution.' })
  }
  if (!Array.isArray(d.elements) || d.elements.length === 0) out.push({ level: 'error', path: `${p}.elements`, message: 'Mark which parts (vocals, instrumentation, composition, lyrics, mixing) involved AI.' })
  if (d.voiceOfRealPerson && !d.voiceAuthorizationFileId) out.push({ level: 'error', path: `${p}.voiceOfRealPerson`, message: 'Vocals imitate a real person. Stores remove voice clones unless you upload written authorization from that person.' })
  const c = d.confirmations || {}
  const need = {
    ownsRights: 'Confirm you own or control all rights to this recording.',
    noUnlicensedSamples: 'Confirm there are no uncleared samples, lyrics or melodies from other people.',
    notElsewhere: 'Confirm this recording is not already distributed by someone else.',
    consentScans: 'Allow CMG to run fingerprint and AI-provenance scans.',
  }
  for (const [k, msg] of Object.entries(need)) if (!c[k]) out.push({ level: 'error', path: `${p}.confirmations.${k}`, message: msg })
  if (!d.aiTraining) out.push({ level: 'error', path: `${p}.aiTraining`, message: 'Choose whether stores may use this recording for AI training.' })
  if (d.level === 'fully_generated') {
    out.push({ level: 'warning', path: `${p}.level`, message: 'Fully AI-generated tracks are excluded from Deezer recommendations and editorial playlists, and some stores limit their reach.' })
  }
  if (d.level && d.level !== 'fully_generated' && !String(d.humanContribution || '').trim()) {
    out.push({ level: 'warning', path: `${p}.humanContribution`, message: 'Describe what you wrote, performed or edited yourself. It strengthens your rights and unlocks Content ID.' })
  }
  return out
}

export function lintRelease(release, tracks, files = {}) {
  const issues = []
  const R = 'release'
  issues.push(...titleIssues(release.title, `${R}.title`, 'Release title'))
  if (release.title_version && /[()[\]]/.test(release.title_version)) {
    issues.push({ level: 'warning', path: `${R}.title_version`, message: 'Title version should not include brackets; stores add them.', fix: release.title_version.replace(/[()[\]]/g, '').trim() })
  }
  if (!release.language) issues.push({ level: 'error', path: `${R}.language`, message: 'Metadata language is required.' })
  if (!release.primary_genre) issues.push({ level: 'error', path: `${R}.primary_genre`, message: 'Primary genre is required.' })
  const mains = (release.artists || []).filter((a) => (a.role || 'main') === 'main')
  if (mains.length === 0) issues.push({ level: 'error', path: `${R}.artists`, message: 'Add at least one main artist.' })
  if (mains.length >= 4) issues.push({ level: 'warning', path: `${R}.artists`, message: '4 or more main artists: the release will be shown as "Various Artists" on some stores.' })
  for (const a of release.artists || []) {
    if (FEAT.test(a.name || '') || /[,&]| x /i.test(a.name || '')) issues.push({ level: 'error', path: `${R}.artists`, message: `"${a.name}" looks like several artists in one name. Add each artist separately.` })
    if (EMOJI.test(a.name || '')) issues.push({ level: 'error', path: `${R}.artists`, message: `Artist name "${a.name}" can't contain emojis.` })
  }
  if (!release.independent && !String(release.label_name || '').trim()) issues.push({ level: 'error', path: `${R}.label_name`, message: 'Enter a label name, or mark the release as independent.' })
  if (!release.c_line || !release.c_line_year) issues.push({ level: 'error', path: `${R}.c_line`, message: '© copyright line and year are required.' })
  if (!release.p_line || !release.p_line_year) issues.push({ level: 'error', path: `${R}.p_line`, message: '℗ copyright line and year are required.' })
  const cover = files[release.cover_file_id]
  if (!release.cover_file_id || !cover) issues.push({ level: 'error', path: `${R}.cover_file_id`, message: 'Upload cover art (square JPG/PNG, at least 3000×3000).' })
  else if (cover.status !== 'ready') issues.push({ level: 'error', path: `${R}.cover_file_id`, message: 'Cover art is still processing or was rejected.' })
  if (release.ai_artwork?.aiGenerated && !release.ai_artwork?.tool) issues.push({ level: 'warning', path: `${R}.ai_artwork`, message: 'Name the tool used to make the AI artwork (it is disclosed to Apple Music).' })
  if (!Array.isArray(release.platforms) || release.platforms.length === 0) issues.push({ level: 'error', path: `${R}.platforms`, message: 'Pick at least one store.' })
  const days = daysUntil(release.release_date)
  if (days === null) issues.push({ level: 'error', path: `${R}.release_date`, message: 'Choose a release date.' })
  else if (days < 7) issues.push({ level: 'error', path: `${R}.release_date`, message: 'Release date must be at least 7 days from today so stores can process it.' })
  else if (days < 21) issues.push({ level: 'warning', path: `${R}.release_date`, message: 'Less than 3 weeks away: too late for Spotify editorial pitching. 4 weeks is ideal.' })
  if (release.preorder_date && release.release_date && release.preorder_date >= release.release_date) {
    issues.push({ level: 'error', path: `${R}.preorder_date`, message: 'Pre-order must start before the release date.' })
  }

  if (tracks.length === 0) issues.push({ level: 'error', path: `${R}.tracks`, message: 'Add at least one track.' })
  const totalMs = tracks.reduce((n, t) => n + (t.duration_ms || 0), 0)
  const expect = expectedType(tracks.length, totalMs)
  if (tracks.length && release.type !== expect) {
    issues.push({ level: 'warning', path: `${R}.type`, message: `With ${tracks.length} track(s) and ${Math.round(totalMs / 60000)} min, stores will treat this as ${expect === 'ep' ? 'an EP' : `a ${expect}`}.`, fix: expect })
  }
  const isrcs = new Set()
  tracks.forEach((t, i) => {
    const P = `track:${t.id}`
    const label = `Track ${i + 1} title`
    issues.push(...titleIssues(t.title, `${P}.title`, label))
    const audio = files[t.audio_file_id]
    if (!t.audio_file_id || !audio) issues.push({ level: 'error', path: `${P}.audio_file_id`, message: `Track ${i + 1}: upload a WAV or FLAC file.` })
    else if (audio.status !== 'ready') issues.push({ level: 'error', path: `${P}.audio_file_id`, message: `Track ${i + 1}: audio is still processing or was rejected.` })
    if (!t.instrumental && !t.language) issues.push({ level: 'error', path: `${P}.language`, message: `Track ${i + 1}: choose the audio language or mark it instrumental.` })
    if (!t.primary_genre && !release.primary_genre) issues.push({ level: 'error', path: `${P}.primary_genre`, message: `Track ${i + 1}: primary genre is required.` })
    if (!Array.isArray(t.writers) || t.writers.length === 0) issues.push({ level: 'error', path: `${P}.writers`, message: `Track ${i + 1}: add at least one songwriter/composer (use your legal name).` })
    if (!t.p_line || !t.p_line_year) issues.push({ level: 'error', path: `${P}.p_line`, message: `Track ${i + 1}: ℗ copyright line and year are required.` })
    if (t.isrc) {
      const norm = t.isrc.toUpperCase().replace(/[^A-Z0-9]/g, '')
      if (!/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(norm)) issues.push({ level: 'error', path: `${P}.isrc`, message: `Track ${i + 1}: ISRC format should be CC-XXX-YY-NNNNN.` })
      if (isrcs.has(norm)) issues.push({ level: 'error', path: `${P}.isrc`, message: `Track ${i + 1}: duplicate ISRC on this release.` })
      isrcs.add(norm)
    }
    if (t.duration_ms && t.preview_start * 1000 > t.duration_ms - 30_000) {
      issues.push({ level: 'error', path: `${P}.preview_start`, message: `Track ${i + 1}: preview must start at least 30 seconds before the end.`, fix: Math.max(0, Math.floor(t.duration_ms / 1000) - 45) })
    }
    if (!t.explicit && PROFANITY.test(t.lyrics || '') ) issues.push({ level: 'warning', path: `${P}.explicit`, message: `Track ${i + 1}: lyrics contain explicit words but the track is marked clean.` })
    if (!t.lyrics && !t.instrumental) issues.push({ level: 'tip', path: `${P}.lyrics`, message: `Track ${i + 1}: adding lyrics helps with search and lyric displays.` })
    const splits = Array.isArray(t.splits) ? t.splits : []
    if (splits.length) {
      const total = splits.reduce((n, s) => n + Number(s.share || 0), 0)
      if (Math.abs(total - 100) > 0.001) issues.push({ level: 'error', path: `${P}.splits`, message: `Track ${i + 1}: royalty splits add up to ${total}%, they must total 100%.` })
    }
    issues.push(...aiIssues(t, P).map((x) => ({ ...x, message: x.message.startsWith('Track') ? x.message : `Track ${i + 1}: ${x.message}` })))
  })

  const errors = issues.filter((i) => i.level === 'error').length
  const warnings = issues.filter((i) => i.level === 'warning').length
  const steps = {
    cover: !issues.some((i) => i.level === 'error' && i.path.startsWith(`${R}.cover`)),
    info: !issues.some((i) => i.level === 'error' && /^release\.(title|language|primary_genre|artists|label_name|c_line|p_line|title_version)/.test(i.path)),
    tracks: tracks.length > 0 && !issues.some((i) => i.level === 'error' && i.path.startsWith('track:')),
    schedule: !issues.some((i) => i.level === 'error' && /^release\.(platforms|release_date|preorder_date)/.test(i.path)),
  }
  return { ready: errors === 0, errors, warnings, issues, steps, score: Math.max(0, 100 - errors * 8 - warnings * 2) }
}
