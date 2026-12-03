import crypto from 'node:crypto'
import { config } from '../config.js'
import { one, query } from '../db/index.js'

export const SESSION_COOKIE = 'cmg_session'
const SESSION_DAYS = 30

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex')

export async function createSession(res, userId) {
  const token = crypto.randomBytes(32).toString('base64url')
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000)
  await query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [sha256(token), userId, expires])
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    expires,
    path: '/',
  })
}

export async function sessionUser(req) {
  const token = req.cookies?.[SESSION_COOKIE]
  if (!token || typeof token !== 'string' || token.length > 100) return null
  return one(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND u.deleted_at IS NULL`,
    [sha256(token)],
  )
}

export async function destroySession(req, res) {
  const token = req.cookies?.[SESSION_COOKIE]
  if (token) await query('DELETE FROM sessions WHERE token_hash = $1', [sha256(String(token))])
  res.clearCookie(SESSION_COOKIE, { path: '/' })
}

export async function destroyAllSessions(userId) {
  await query('DELETE FROM sessions WHERE user_id = $1', [userId])
}
