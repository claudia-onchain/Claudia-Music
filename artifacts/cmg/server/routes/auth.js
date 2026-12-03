import { Router } from 'express'
import { config } from '../config.js'
import { audit } from '../db/index.js'
import { currentXProfile } from '../auth/clerk.js'
import { createSession, destroySession } from '../auth/session.js'
import { issueNonce, verifySignedMessage } from '../auth/wallet.js'
import { upsertWalletUser, upsertXUser, linkX, devUser } from '../auth/users.js'
import { HttpError, asyncRoute } from '../auth/middleware.js'

export const authRouter = Router()

authRouter.post('/wallet/nonce', asyncRoute(async (req, res) => {
  const { address, purpose } = req.body ?? {}
  res.json(await issueNonce(req, address, purpose === 'link' ? 'link' : 'login'))
}))

authRouter.post('/wallet/verify', asyncRoute(async (req, res) => {
  const { address, message, signature } = req.body ?? {}
  if (!(await verifySignedMessage({ address, message, signature }, ['login']))) throw new HttpError(401, 'Signature could not be verified. Please try again.')
  const user = await upsertWalletUser(address)
  await createSession(res, user.id)
  await audit(user.id, 'login', { via: 'wallet', address }, req.ip)
  res.json({ ok: true })
}))

// Called by the client right after Clerk's X OAuth completes. Converts the Clerk session into
// a CMG session. If the caller is already signed in (e.g. via wallet), X is linked instead.
authRouter.post('/x/exchange', asyncRoute(async (req, res) => {
  if (!config.clerk.enabled) throw new HttpError(503, 'X sign-in is not configured. Enable Clerk Auth in the Replit Auth pane.')
  const profile = await currentXProfile(req)
  if (!profile) throw new HttpError(401, 'X sign-in did not complete')
  if (profile.missingX) throw new HttpError(403, 'CMG only supports signing in with X')
  if (req.user) {
    await linkX(req.user.id, profile)
    return res.json({ ok: true, linked: true })
  }
  const user = await upsertXUser(profile)
  await createSession(res, user.id)
  await audit(user.id, 'login', { via: 'x', xUsername: profile.xUsername }, req.ip)
  res.json({ ok: true })
}))

authRouter.post('/dev', asyncRoute(async (req, res) => {
  if (!config.devLogin) throw new HttpError(404, 'Not found')
  const user = await devUser(String(req.body?.name || 'Demo Artist').slice(0, 40))
  await createSession(res, user.id)
  res.json({ ok: true })
}))

authRouter.post('/logout', asyncRoute(async (req, res) => {
  await destroySession(req, res)
  res.json({ ok: true })
}))
