// ISRC / UPC / EAN helpers (client-side mirror of the server rules).

export function normalizeIsrc(v) {
  return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function checkIsrc(v) {
  const s = normalizeIsrc(v)
  const ok = /^[A-Z]{2}[A-Z0-9]{3}\d{2}\d{5}$/.test(s)
  return {
    ok,
    normalized: s,
    formatted: s.length === 12 ? `${s.slice(0, 2)}-${s.slice(2, 5)}-${s.slice(5, 7)}-${s.slice(7)}` : s,
    parts: s.length === 12 ? { country: s.slice(0, 2), registrant: s.slice(2, 5), year: s.slice(5, 7), designation: s.slice(7) } : null,
  }
}

// GS1 mod-10: weights 3,1,3,1… from the rightmost data digit.
export function gs1CheckDigit(data) {
  let sum = 0
  const digits = data.split('').reverse()
  digits.forEach((d, i) => { sum += Number(d) * (i % 2 === 0 ? 3 : 1) })
  return (10 - (sum % 10)) % 10
}

export function checkUpc(v) {
  const s = String(v || '').replace(/\D/g, '')
  if (![12, 13].includes(s.length)) return { ok: false, normalized: s, kind: null, reason: 'UPC has 12 digits, EAN has 13.' }
  const expected = gs1CheckDigit(s.slice(0, -1))
  const actual = Number(s.slice(-1))
  return { ok: expected === actual, normalized: s, kind: s.length === 12 ? 'UPC-A' : 'EAN-13', expected, actual, reason: expected === actual ? null : `Check digit should be ${expected}, not ${actual}.` }
}

const SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'into', 'nor', 'of', 'on', 'or', 'the', 'to', 'vs', 'vs.', 'with'])
export function titleCase(s) {
  return String(s || '')
    .split(/(\s+)/)
    .map((w, i, arr) => {
      if (/^\s+$/.test(w) || !w) return w
      const lower = w.toLowerCase()
      const isFirst = i === 0
      const isLast = i === arr.length - 1
      if (!isFirst && !isLast && SMALL.has(lower)) return lower
      if (/[A-Z].*[A-Z]/.test(w.slice(1)) && w !== w.toUpperCase()) return w // keep stylized casing like "iPhone"
      return lower.charAt(0).toUpperCase() + lower.slice(1)
    })
    .join('')
}

const EMOJI = /\p{Extended_Pictographic}/u
// Returns [{ level: 'error'|'warning'|'ok', rule, detail, fix? }]
export function lintTitle(title, { artist = '' } = {}) {
  const t = String(title || '').trim()
  const out = []
  if (!t) return [{ level: 'error', rule: 'Title required', detail: 'Enter a title to check.' }]
  if (EMOJI.test(t)) out.push({ level: 'error', rule: 'No emojis', detail: 'Stores reject emojis in titles.', fix: t.replace(/\p{Extended_Pictographic}|️/gu, '').replace(/\s{2,}/g, ' ').trim() })
  if (/\b(feat\.?|ft\.?|featuring)\b/i.test(t)) out.push({ level: 'error', rule: 'No "feat." in the title', detail: 'Add featured artists as contributors with the Featuring role; stores format it per platform.', fix: t.replace(/\s*[([]?\s*(feat\.?|ft\.?|featuring)\b[^)\]]*[)\]]?/i, '').trim() })
  if (/\b(official( audio| video)?|explicit|clean version|lyric video|free download)\b/i.test(t)) out.push({ level: 'error', rule: 'No extra descriptors', detail: 'Words like "Official", "Explicit" or "Lyric Video" don’t belong in titles. Use the explicit flag and Title Version field instead.' })
  if (/(https?:\/\/|www\.|\.com\b|@\w+)/i.test(t)) out.push({ level: 'error', rule: 'No URLs or handles', detail: 'Remove links and social handles.' })
  if (/(remix|live|remaster(ed)?|acoustic|instrumental|sped up|slowed)/i.test(t) && /[([]/.test(t)) out.push({ level: 'warning', rule: 'Use the Title Version field', detail: 'Move versions like (Remix) or (Live) into Title Version.' })
  if (t.length > 4 && t === t.toUpperCase() && /[A-Z]/.test(t)) out.push({ level: 'warning', rule: 'ALL CAPS', detail: 'Only use all caps if that is the real, consistent stylization of the title.', fix: titleCase(t) })
  if (t !== t.replace(/\s{2,}/g, ' ')) out.push({ level: 'warning', rule: 'Extra spaces', detail: 'Remove double spaces.', fix: t.replace(/\s{2,}/g, ' ') })
  const tc = titleCase(t)
  if (t !== t.toUpperCase() && tc !== t) out.push({ level: 'warning', rule: 'Title case', detail: `Stores prefer standard title case: "${tc}".`, fix: tc })
  if (artist && t.toLowerCase().includes(artist.toLowerCase())) out.push({ level: 'warning', rule: 'Artist name in title', detail: 'Don’t repeat the artist name in the title unless it’s really part of it.' })
  if (/various artists/i.test(artist)) out.push({ level: 'warning', rule: 'Various Artists', detail: 'Only use "Various Artists" at album level for compilations with many primary artists — never on a track.' })
  if (!out.length) out.push({ level: 'ok', rule: 'Looks store-ready', detail: 'No style issues found.' })
  return out
}
