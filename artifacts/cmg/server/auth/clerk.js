import { config } from '../config.js'

// Clerk is only loaded when Replit's built-in Clerk Auth has provisioned keys.
let mod = null
export async function clerk() {
  if (!config.clerk.enabled) return null
  if (!mod) {
    process.env.CLERK_PUBLISHABLE_KEY ||= config.clerk.publishableKey
    process.env.CLERK_SECRET_KEY ||= config.clerk.secretKey
    mod = await import('@clerk/express')
  }
  return mod
}

// Must be mounted before body parsers: serves the Clerk Frontend API proxy at /__clerk
// and attaches auth state for getAuth(req).
export async function clerkMiddlewareOrNoop() {
  const c = await clerk()
  if (!c) return (_req, _res, next) => next()
  return c.clerkMiddleware({ frontendApiProxy: { enabled: true } })
}

// Resolves the signed-in Clerk user to an X profile. CMG is X-only: a Clerk user
// without a linked X account is rejected even if another strategy was used.
export async function currentXProfile(req) {
  const c = await clerk()
  if (!c) return null
  const { isAuthenticated, userId } = c.getAuth(req)
  if (!isAuthenticated || !userId) return null
  const user = await c.clerkClient.users.getUser(userId)
  const x = (user.externalAccounts || []).find((a) => ['oauth_x', 'x', 'oauth_twitter', 'twitter'].includes(a.provider))
  if (!x) return { clerkUserId: userId, missingX: true }
  return {
    clerkUserId: userId,
    xUsername: x.username || user.username || null,
    displayName: [x.firstName, x.lastName].filter(Boolean).join(' ') || user.firstName || x.username || null,
    avatarUrl: x.imageUrl || user.imageUrl || null,
  }
}
