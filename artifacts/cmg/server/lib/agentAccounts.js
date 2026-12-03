import crypto from 'node:crypto'
import { z } from 'zod'
import { config } from '../config.js'
import { one, query, tx, audit } from '../db/index.js'
import { HttpError } from '../auth/middleware.js'
import { DEFAULT_SCOPES, SCOPES, issueApiKey, publicKey } from '../auth/apikeys.js'
import { period } from './credits.js'

const AGENT_LIMIT = { free: 3, pro: 10, label: 50 }
const KEYS_PER_AGENT = 10
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex')

export const AgentProfile = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().max(500).optional(),
  homepage: z.string().url().max(200).or(z.literal('')).optional(),
}).strict()

export const AgentSettings = AgentProfile.partial().extend({
  approvalPolicy: z.enum(['ask', 'auto']).optional(),
  monthlySpendCap: z.number().int().min(0).max(10_000).optional(),
}).strict()

export const KeyRequest = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  mode: z.enum(['live', 'test']),
  scopes: z.array(z.enum(Object.keys(SCOPES))).min(1).optional(),
}).strict()

export function claimUrl(token) {
  return `${config.publicOrigin}/claim/${token}`
}

export async function agentSpentThisMonth(agentId) {
  const r = await one(
    `SELECT COALESCE(sum(credits), 0)::int AS n FROM boost_orders
     WHERE agent_id = $1 AND status <> 'refunded' AND to_char(created_at, 'YYYY-MM') = $2`, [agentId, period()])
  return r.n
}

export async function publicAgent(a, { withStats = false } = {}) {
  const out = {
    id: a.id,
    name: a.name,
    description: a.description,
    homepage: a.homepage,
    walletAddress: a.wallet_address,
    createdVia: a.created_via,
    claimed: Boolean(a.claimed_at),
    claimedAt: a.claimed_at,
    approvalPolicy: a.approval_policy,
    monthlySpendCap: a.monthly_spend_cap,
    createdAt: a.created_at,
  }
  if (withStats) {
    const [rel, spent, pending] = await Promise.all([
      one(`SELECT count(*) FILTER (WHERE NOT sandbox)::int AS live, count(*) FILTER (WHERE sandbox)::int AS test FROM releases WHERE agent_id = $1`, [a.id]),
      agentSpentThisMonth(a.id),
      one(`SELECT count(*)::int AS n FROM agent_actions WHERE agent_id = $1 AND status = 'pending'`, [a.id]),
    ])
    out.stats = { releases: rel.live, testReleases: rel.test, spentThisMonth: spent, pendingApprovals: pending.n }
  }
  return out
}

async function assertAgentQuota(user) {
  const n = await one('SELECT count(*)::int AS n FROM agent_accounts WHERE owner_user_id = $1', [user.id])
  const max = AGENT_LIMIT[user.plan] ?? 3
  if (n.n >= max) throw new HttpError(403, `Your ${user.plan} plan allows ${max} agents`)
}

// ---------- owner (dashboard) side ----------
export async function createAgent(user, body) {
  const p = AgentProfile.parse(body)
  await assertAgentQuota(user)
  const a = await one(
    `INSERT INTO agent_accounts (owner_user_id, name, description, homepage, created_via, claimed_at) VALUES ($1, $2, $3, $4, 'dashboard', now()) RETURNING *`,
    [user.id, p.name, p.description ?? '', p.homepage ?? ''],
  )
  await audit(user.id, 'agent.created', { agentId: a.id })
  return a
}

export async function ownAgent(user, id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) return null
  return one('SELECT * FROM agent_accounts WHERE id = $1 AND owner_user_id = $2', [id, user.id])
}

export async function mustOwnAgent(user, id) {
  const a = await ownAgent(user, id)
  if (!a) throw new HttpError(404, 'Agent not found')
  return a
}

export async function listAgents(user) {
  const rows = await query('SELECT * FROM agent_accounts WHERE owner_user_id = $1 ORDER BY created_at', [user.id])
  return Promise.all(rows.map((a) => publicAgent(a, { withStats: true })))
}

export async function updateAgent(user, id, body) {
  const a = await mustOwnAgent(user, id)
  const p = AgentSettings.parse(body)
  const u = await one(
    `UPDATE agent_accounts SET name = COALESCE($2, name), description = COALESCE($3, description), homepage = COALESCE($4, homepage),
       approval_policy = COALESCE($5, approval_policy), monthly_spend_cap = COALESCE($6, monthly_spend_cap), updated_at = now()
     WHERE id = $1 RETURNING *`,
    [a.id, p.name ?? null, p.description ?? null, p.homepage ?? null, p.approvalPolicy ?? null, p.monthlySpendCap ?? null],
  )
  await audit(user.id, 'agent.updated', { agentId: a.id, ...p })
  return u
}

export async function deleteAgent(user, id) {
  const a = await mustOwnAgent(user, id)
  // Releases stay in the owner's catalog (agent_id is set to NULL); keys, webhooks and pending approvals go.
  await query(`DELETE FROM releases WHERE agent_id = $1 AND sandbox`, [a.id])
  await query('DELETE FROM agent_accounts WHERE id = $1', [a.id])
  await audit(user.id, 'agent.deleted', { agentId: a.id })
}

export async function createKey(user, agentId, body) {
  const a = await mustOwnAgent(user, agentId)
  const p = KeyRequest.parse(body)
  const n = await one('SELECT count(*)::int AS n FROM api_keys WHERE agent_id = $1 AND revoked_at IS NULL', [a.id])
  if (n.n >= KEYS_PER_AGENT) throw new HttpError(409, `An agent can have at most ${KEYS_PER_AGENT} active keys. Revoke one first.`)
  const { key, token } = await issueApiKey(a.id, { mode: p.mode, name: p.name, scopes: p.scopes ?? DEFAULT_SCOPES })
  await audit(user.id, 'agent.key_created', { agentId: a.id, keyId: key.id, mode: key.mode })
  return { key: publicKey(key), token }
}

export async function listKeys(user, agentId) {
  const a = await mustOwnAgent(user, agentId)
  return (await query('SELECT * FROM api_keys WHERE agent_id = $1 ORDER BY revoked_at NULLS FIRST, created_at DESC', [a.id])).map(publicKey)
}

export async function revokeKey(user, agentId, keyId) {
  const a = await mustOwnAgent(user, agentId)
  const k = await one('UPDATE api_keys SET revoked_at = now() WHERE id = $1 AND agent_id = $2 AND revoked_at IS NULL RETURNING id', [keyId, a.id])
  if (!k) throw new HttpError(404, 'Key not found or already revoked')
  await audit(user.id, 'agent.key_revoked', { agentId: a.id, keyId })
}

// ---------- headless (keypair) side ----------
// An agent proves control of a Solana keypair, gets a placeholder owner and a test key, and a
// claim link for its human. Until claimed it can only use test mode.
export async function registerKeypairAgent({ address, name, description, homepage }) {
  const existing = await one('SELECT id FROM agent_accounts WHERE wallet_address = $1', [address])
  if (existing) throw new HttpError(409, 'This keypair is already registered. Use POST /v1/agents/token to get a new key.')
  const claimToken = crypto.randomBytes(24).toString('base64url')
  const agent = await tx(async (t) => {
    const shell = await t.one(`INSERT INTO users (display_name, kind) VALUES ($1, 'agent_shell') RETURNING id`, [name])
    return t.one(
      `INSERT INTO agent_accounts (owner_user_id, name, description, homepage, wallet_address, created_via, claim_token_hash)
       VALUES ($1, $2, $3, $4, $5, 'keypair', $6) RETURNING *`,
      [shell.id, name, description ?? '', homepage ?? '', address, sha256(claimToken)],
    )
  })
  const { key, token } = await issueApiKey(agent.id, { mode: 'test', name: 'Bootstrap test key' })
  await audit(null, 'agent.registered', { agentId: agent.id, address })
  return { agent, key: publicKey(key), token, claimToken }
}

// Re-authenticate an existing keypair agent and mint a fresh key (e.g. the old one was lost).
// Live keys need a claimed agent; scopes default to the safe set.
export async function keypairToken(address, mode) {
  const a = await one('SELECT * FROM agent_accounts WHERE wallet_address = $1', [address])
  if (!a) throw new HttpError(404, 'No agent is registered with this keypair')
  if (mode === 'live' && !a.claimed_at) throw new HttpError(403, 'This agent has not been claimed yet. Open the claim link with the owner account first.', { code: 'claim_required' })
  const n = await one('SELECT count(*)::int AS n FROM api_keys WHERE agent_id = $1 AND revoked_at IS NULL', [a.id])
  if (n.n >= KEYS_PER_AGENT) throw new HttpError(409, `An agent can have at most ${KEYS_PER_AGENT} active keys. Ask the owner to revoke some.`)
  const { key, token } = await issueApiKey(a.id, { mode, name: `Keypair ${mode} key` })
  await audit(null, 'agent.key_created', { agentId: a.id, keyId: key.id, mode, via: 'keypair' })
  return { agent: a, key: publicKey(key), token }
}

// Issue a fresh claim link for an unclaimed keypair agent (the old one is invalidated).
export async function rotateClaimToken(agent) {
  if (agent.claimed_at) throw new HttpError(409, 'This agent is already claimed')
  const claimToken = crypto.randomBytes(24).toString('base64url')
  await query('UPDATE agent_accounts SET claim_token_hash = $2 WHERE id = $1', [agent.id, sha256(claimToken)])
  return claimToken
}

export async function previewClaim(token) {
  if (typeof token !== 'string' || token.length > 64) return null
  const a = await one('SELECT * FROM agent_accounts WHERE claim_token_hash = $1 AND claimed_at IS NULL', [sha256(token)])
  if (!a) return null
  const rel = await one('SELECT count(*)::int AS n FROM releases WHERE agent_id = $1', [a.id])
  return { agent: await publicAgent(a), releases: rel.n }
}

// Moves the agent and everything its placeholder owner holds into the claiming person's account.
const OWNED_TABLES = ['artists', 'files', 'releases', 'tracks', 'tasks', 'agent_actions', 'boost_orders', 'stream_stats', 'credit_ledger', 'agent_threads', 'audit_log']

export async function claimAgent(user, token) {
  if (user.kind !== 'person') throw new HttpError(403, 'Sign in with your own account to claim an agent')
  if (typeof token !== 'string' || token.length > 64) throw new HttpError(404, 'This claim link is invalid or was already used')
  await assertAgentQuota(user)
  const result = await tx(async (t) => {
    const a = await t.one('SELECT * FROM agent_accounts WHERE claim_token_hash = $1 AND claimed_at IS NULL FOR UPDATE', [sha256(token)])
    if (!a) throw new HttpError(404, 'This claim link is invalid or was already used')
    const shell = await t.one(`SELECT id FROM users WHERE id = $1 AND kind = 'agent_shell'`, [a.owner_user_id])
    await t.query(`UPDATE agent_accounts SET owner_user_id = $2, claimed_at = now(), claim_token_hash = NULL, updated_at = now() WHERE id = $1`, [a.id, user.id])
    if (shell) {
      for (const table of OWNED_TABLES) await t.query(`UPDATE ${table} SET user_id = $2 WHERE user_id = $1`, [shell.id, user.id])
      await t.query(
        `INSERT INTO usage_counters (user_id, period, metric, count) SELECT $2, period, metric, count FROM usage_counters WHERE user_id = $1
         ON CONFLICT (user_id, period, metric) DO UPDATE SET count = usage_counters.count + EXCLUDED.count`, [shell.id, user.id])
      await t.query('DELETE FROM users WHERE id = $1', [shell.id])
    }
    return t.one('SELECT * FROM agent_accounts WHERE id = $1', [a.id])
  })
  await audit(user.id, 'agent.claimed', { agentId: result.id })
  return result
}
