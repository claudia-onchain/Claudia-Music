import { config } from '../config.js'
import { sessionUser } from './session.js'

export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message)
    this.status = status
    Object.assign(this, extra)
  }
}

export async function attachUser(req, _res, next) {
  try {
    req.user = await sessionUser(req)
    next()
  } catch (err) {
    next(err)
  }
}

export function requireUser(req, _res, next) {
  if (!req.user) return next(new HttpError(401, 'Sign in required'))
  next()
}

export function requireAdmin(req, _res, next) {
  if (!req.user) return next(new HttpError(401, 'Sign in required'))
  if (req.user.role !== 'admin') return next(new HttpError(403, 'Admins only'))
  next()
}

// CSRF defence: session cookies are SameSite=Lax, and every state-changing API call must carry
// a custom header (which cross-site forms cannot set) and, when present, a same-origin Origin.
export function csrfGuard(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
  if (req.path.startsWith('/payments/stripe/webhook') || req.path.startsWith('/uploads/local/')) return next()
  if (req.get('x-cmg') !== '1') return next(new HttpError(403, 'Missing request header'))
  const origin = req.get('origin')
  if (origin) {
    const host = req.get('x-forwarded-host') || req.get('host')
    let ok = false
    try {
      ok = new URL(origin).host === host || origin === config.publicOrigin
    } catch {}
    if (!ok) return next(new HttpError(403, 'Cross-origin request blocked'))
  }
  next()
}

export const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
