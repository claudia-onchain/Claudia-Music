import { Router } from 'express'
import { z } from 'zod'
import { one, query, tx, audit } from '../db/index.js'
import { verifySignedMessage } from '../auth/wallet.js'
import { linkWallet } from '../auth/users.js'
import { destroyAllSessions, destroySession } from '../auth/session.js'
import { HttpError, asyncRoute } from '../auth/middleware.js'
import { balance, grantMonthlyPlanCredits, usage } from '../lib/credits.js'
import { PLANS } from '../lib/pricing.js'
import { deleteUserFiles } from '../uploads/pipeline.js'

export const meRouter = Router()

export function publicUser(u) {
  return {
    id: u.id,
    displayName: u.display_name,
    xUsername: u.x_username,
    avatarUrl: u.avatar_url,
    bio: u.bio,
    role: u.role,
    plan: u.plan,
    planRenewsAt: u.plan_renews_at,
    onboarding: u.onboarding,
    createdAt: u.created_at,
  }
}

meRouter.get('/', asyncRoute(async (req, res) => {
  const u = req.user
  if (u.plan !== 'free' && u.plan_renews_at && new Date(u.plan_renews_at) < new Date()) {
    await query(`UPDATE users SET plan = 'free' WHERE id = $1`, [u.id])
    u.plan = 'free'
  }
  await grantMonthlyPlanCredits(u)
  const [wallets, credits, tracks, agentMessages, pending] = await Promise.all([
    query('SELECT address, linked_at FROM wallets WHERE user_id = $1 ORDER BY linked_at', [u.id]),
    balance(u.id),
    usage(u.id, 'tracks'),
    usage(u.id, 'agent_messages'),
    one(`SELECT count(*)::int AS n FROM agent_actions WHERE user_id = $1 AND status = 'pending'`, [u.id]),
  ])
  const plan = PLANS[u.plan]
  res.json({
    user: publicUser(u),
    hasX: Boolean(u.clerk_user_id),
    wallets: wallets.map((w) => ({ address: w.address, linkedAt: w.linked_at })),
    credits,
    plan,
    usage: {
      tracks: { used: tracks, limit: plan.tracksPerMonth },
      agentMessages: { used: agentMessages, limit: plan.agentMessagesPerMonth },
    },
    pendingActions: pending.n,
  })
}))

const ProfilePatch = z.object({
  displayName: z.string().trim().min(1).max(60).optional(),
  bio: z.string().max(1000).optional(),
  onboarding: z.record(z.string(), z.any()).optional(),
}).strict()

meRouter.patch('/', asyncRoute(async (req, res) => {
  const p = ProfilePatch.parse(req.body)
  const u = await one(
    `UPDATE users SET display_name = COALESCE($2, display_name), bio = COALESCE($3, bio),
       onboarding = CASE WHEN $4::jsonb IS NULL THEN onboarding ELSE onboarding || $4::jsonb END
     WHERE id = $1 RETURNING *`,
    [req.user.id, p.displayName ?? null, p.bio ?? null, p.onboarding ? JSON.stringify(p.onboarding) : null],
  )
  res.json({ user: publicUser(u) })
}))

meRouter.post('/wallets/link', asyncRoute(async (req, res) => {
  const { address, message, signature } = req.body ?? {}
  if (!(await verifySignedMessage({ address, message, signature }, ['link']))) throw new HttpError(401, 'Signature could not be verified')
  await linkWallet(req.user.id, address)
  res.json({ ok: true })
}))

meRouter.delete('/wallets/:address', asyncRoute(async (req, res) => {
  const wallets = await query('SELECT address FROM wallets WHERE user_id = $1', [req.user.id])
  if (!wallets.some((w) => w.address === req.params.address)) throw new HttpError(404, 'Wallet not linked')
  if (wallets.length === 1 && !req.user.clerk_user_id) throw new HttpError(400, 'Link X or another wallet first, or you would be locked out')
  await query('DELETE FROM wallets WHERE address = $1 AND user_id = $2', [req.params.address, req.user.id])
  await audit(req.user.id, 'wallet.unlinked', { address: req.params.address })
  res.json({ ok: true })
}))

// Account deletion (required by Apple 5.1.1(v) and GDPR). Live releases get a takedown request;
// personal data is scrubbed; stored files are deleted.
meRouter.delete('/', asyncRoute(async (req, res) => {
  const id = req.user.id
  if (req.body?.confirm !== 'DELETE') throw new HttpError(400, 'Type DELETE to confirm')
  await tx(async (t) => {
    await t.query(`UPDATE releases SET status = 'takedown_requested', updated_at = now()
                   WHERE user_id = $1 AND status IN ('approved', 'delivered', 'live')`, [id])
    await t.query(`DELETE FROM releases WHERE user_id = $1 AND status IN ('draft', 'changes_requested', 'rejected')`, [id])
    await t.query('DELETE FROM wallets WHERE user_id = $1', [id])
    await t.query('DELETE FROM agent_threads WHERE user_id = $1', [id])
    await t.query(`UPDATE users SET deleted_at = now(), clerk_user_id = NULL, x_username = NULL,
                   display_name = 'Deleted user', avatar_url = NULL, bio = NULL WHERE id = $1`, [id])
  })
  await deleteUserFiles(id).catch(() => {})
  await audit(id, 'user.deleted', {}, req.ip)
  await destroyAllSessions(id)
  await destroySession(req, res)
  res.json({ ok: true })
}))
