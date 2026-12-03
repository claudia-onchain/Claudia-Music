import crypto from 'node:crypto'
import { one, query } from '../db/index.js'

// Agent API keys: `cmg_live_<32 chars>` or `cmg_test_<32 chars>`. Only a SHA-256 hash is stored;
// the full key is shown once at creation. Test keys act on sandbox releases only.
export const SCOPES = {
  'releases:read': 'Read releases, tracks, files and delivery status',
  'releases:write': 'Create and edit draft releases and tracks',
  'uploads:write': 'Upload audio, cover art and consent documents',
  'releases:submit': 'Submit releases for review and request takedowns',
  'analytics:read': 'Read streams and revenue analytics',
  'webhooks:manage': 'Create and delete webhook endpoints',
  'boosts:purchase': 'Spend credits on boosts (within the agent spend cap)',
}
export const DEFAULT_SCOPES = Object.keys(SCOPES).filter((s) => s !== 'boosts:purchase')

const KEY_RE = /^cmg_(live|test)_[A-Za-z0-9_-]{32}$/
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex')

export async function issueApiKey(agentId, { mode, name = 'Default key', scopes = DEFAULT_SCOPES }) {
  const token = `cmg_${mode}_${crypto.randomBytes(24).toString('base64url')}`
  const clean = [...new Set(scopes)].filter((s) => s in SCOPES)
  const row = await one(
    `INSERT INTO api_keys (agent_id, name, mode, token_hash, hint, scopes) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [agentId, name, mode, sha256(token), `${token.slice(0, 13)}…${token.slice(-4)}`, JSON.stringify(clean)],
  )
  return { key: row, token }
}

// Resolves a bearer token to { key, agent, user }. The owner is always read fresh through the agent,
// so a claim (which changes the owner) takes effect on the very next request.
export async function resolveApiKey(token) {
  if (typeof token !== 'string' || !KEY_RE.test(token)) return null
  const row = await one(
    `SELECT row_to_json(k) AS key, row_to_json(a) AS agent, row_to_json(u) AS "user"
     FROM api_keys k
     JOIN agent_accounts a ON a.id = k.agent_id
     JOIN users u ON u.id = a.owner_user_id
     WHERE k.token_hash = $1 AND k.revoked_at IS NULL AND u.deleted_at IS NULL`,
    [sha256(token)],
  )
  if (!row) return null
  if (!row.key.last_used_at || Date.now() - new Date(row.key.last_used_at).getTime() > 60_000) {
    query('UPDATE api_keys SET last_used_at = now() WHERE id = $1', [row.key.id]).catch(() => {})
  }
  return row
}

export function publicKey(k) {
  return {
    id: k.id,
    name: k.name,
    mode: k.mode,
    hint: k.hint,
    scopes: k.scopes,
    createdAt: k.created_at,
    lastUsedAt: k.last_used_at,
    revokedAt: k.revoked_at,
  }
}
