import { config } from '../config.js'
import { one } from '../db/index.js'

export const ISRC_RE = /^[A-Z]{2}[A-Z0-9]{3}\d{2}\d{5}$/

export function normalizeIsrc(v) {
  return String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
}

export function isValidIsrc(v) {
  return ISRC_RE.test(normalizeIsrc(v))
}

// GS1 mod-10 check digit: weights 3,1,3,1… from the rightmost data digit.
export function gs1CheckDigit(data) {
  let sum = 0
  const digits = String(data).split('').reverse()
  digits.forEach((d, i) => { sum += Number(d) * (i % 2 === 0 ? 3 : 1) })
  return (10 - (sum % 10)) % 10
}

export function isValidUpc(v) {
  const s = String(v ?? '').replace(/\D/g, '')
  if (s.length !== 12 && s.length !== 13) return false
  return gs1CheckDigit(s.slice(0, -1)) === Number(s.at(-1))
}

// Assign codes only when CMG owns a registrant/company prefix; otherwise the
// distribution partner assigns them at delivery.
export async function nextIsrc() {
  const prefix = config.identifiers.isrcPrefix
  if (!/^[A-Z]{2}[A-Z0-9]{3}$/.test(prefix)) return ''
  const { n } = await one(`SELECT nextval('isrc_seq')::int AS n`)
  const yy = String(new Date().getUTCFullYear()).slice(-2)
  return `${prefix}${yy}${String(n).padStart(5, '0')}`
}

export async function nextUpc() {
  const prefix = config.identifiers.upcPrefix
  if (!/^\d{6,11}$/.test(prefix)) return ''
  const { n } = await one(`SELECT nextval('upc_seq')::int AS n`)
  const body = prefix + String(n).padStart(11 - prefix.length, '0')
  return body + gs1CheckDigit(body)
}
