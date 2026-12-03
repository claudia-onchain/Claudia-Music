import crypto from 'node:crypto'
import bs58 from 'bs58'
import { ed25519 } from '@noble/curves/ed25519.js'
import { config } from '../config.js'
import { one, query } from '../db/index.js'

const NONCE_TTL_MS = 5 * 60_000

const STATEMENTS = {
  login: 'Sign in to Claudia Music Group. This does not authorize any transaction or cost anything.',
  link: 'Link this wallet to your Claudia Music Group account. This does not authorize any transaction.',
  agent: 'Register or authenticate this keypair as an agent on Claudia Music Group. This does not authorize any transaction.',
}

export function decodeAddress(address) {
  if (typeof address !== 'string' || address.length < 32 || address.length > 44) return null
  try {
    const bytes = bs58.decode(address)
    return bytes.length === 32 ? bytes : null
  } catch {
    return null
  }
}

function originOf(req) {
  const origin = req.get('origin')
  if (origin && /^https?:\/\/[^/]+$/.test(origin)) return origin
  return config.publicOrigin
}

// Sign-In With Solana (CAIP-122 style). The server builds the exact message and keeps it,
// so verification compares bytes instead of parsing user-supplied text.
export async function issueNonce(req, address, purpose) {
  if (!decodeAddress(address)) throw Object.assign(new Error('Invalid Solana address'), { status: 400 })
  const nonce = crypto.randomBytes(16).toString('hex')
  const origin = originOf(req)
  const now = new Date()
  const expires = new Date(now.getTime() + NONCE_TTL_MS)
  const statement = STATEMENTS[purpose] ?? STATEMENTS.login
  const message = [
    `${new URL(origin).host} wants you to sign in with your Solana account:`,
    address,
    '',
    statement,
    '',
    `URI: ${origin}`,
    'Version: 1',
    `Chain ID: solana:${config.solana.cluster}`,
    `Nonce: ${nonce}`,
    `Issued At: ${now.toISOString()}`,
    `Expiration Time: ${expires.toISOString()}`,
  ].join('\n')
  await query('DELETE FROM wallet_nonces WHERE expires_at < now()')
  await query('INSERT INTO wallet_nonces (nonce, address, message, expires_at, purpose) VALUES ($1, $2, $3, $4, $5)', [nonce, address, message, expires, purpose])
  return { nonce, message }
}

// `purposes` keeps signatures from crossing flows: a sign-in signature can't register an agent and vice versa.
export async function verifySignedMessage({ address, message, signature }, purposes = ['login', 'link']) {
  const pub = decodeAddress(address)
  if (!pub || typeof message !== 'string' || typeof signature !== 'string') return false
  const nonce = /\nNonce: ([0-9a-f]{32})\n/.exec(message)?.[1]
  if (!nonce) return false
  // Single use: consume atomically before verifying so a replay can never win a race.
  const row = await one(
    `UPDATE wallet_nonces SET used_at = now()
     WHERE nonce = $1 AND used_at IS NULL AND expires_at > now() RETURNING address, message, purpose`,
    [nonce],
  )
  if (!row || row.address !== address || row.message !== message || !purposes.includes(row.purpose)) return false
  let sig
  try {
    sig = bs58.decode(signature)
  } catch {
    return false
  }
  if (sig.length !== 64) return false
  try {
    return ed25519.verify(sig, new TextEncoder().encode(message), pub)
  } catch {
    return false
  }
}
