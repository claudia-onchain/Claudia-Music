import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react'
import { ClerkProvider, HandleSSOCallback, useAuth, useClerk, useSignIn } from '@clerk/react'
import { useSession } from './session.jsx'

// X (Twitter) sign-in through Replit's built-in Clerk Auth. Clerk is only mounted when the server
// reports a publishable key; everything else in the app talks to the CMG session cookie.

const ClerkCtx = createContext({ enabled: false, ready: true, isSignedIn: false, startX: null })
let signOutFn = null
export const clerkSignOut = async () => {
  if (signOutFn) await signOutFn()
}

export const SSO_INTENT_KEY = 'sa_sso_intent'

function Bridge({ children }) {
  const clerk = useClerk()
  const { signIn } = useSignIn()
  const { isLoaded, isSignedIn } = useAuth()
  useEffect(() => {
    signOutFn = () => clerk.signOut()
    return () => {
      signOutFn = null
    }
  }, [clerk])

  // intent: 'login' | 'link'
  const startX = useCallback(async (intent = 'login', next = '/app') => {
    try {
      sessionStorage.setItem(SSO_INTENT_KEY, JSON.stringify({ intent, next }))
    } catch {}
    const origin = window.location.origin
    if (isSignedIn) {
      if (intent === 'link') {
        await clerk.signOut()
      } else {
        // A Clerk session already exists (e.g. the CMG cookie expired) — just exchange it.
        window.location.assign('/sso-callback?complete=1')
        return
      }
    }
    const res = await signIn.sso({
      strategy: 'oauth_x',
      redirectUrl: `${origin}/sso-callback?complete=1`,
      redirectCallbackUrl: `${origin}/sso-callback`,
    })
    if (res?.error) throw res.error
  }, [clerk, signIn, isSignedIn])

  const value = useMemo(() => ({ enabled: true, ready: isLoaded, isSignedIn: Boolean(isSignedIn), startX }), [isLoaded, isSignedIn, startX])
  return <ClerkCtx.Provider value={value}>{children}</ClerkCtx.Provider>
}

export function ClerkRoot({ children }) {
  const { config } = useSession()
  const key = config?.clerkPublishableKey
  if (!key) return <ClerkCtx.Provider value={{ enabled: false, ready: true, isSignedIn: false, startX: null }}>{children}</ClerkCtx.Provider>
  return (
    <ClerkProvider publishableKey={key} proxyUrl={`${window.location.origin}/__clerk`} afterSignOutUrl="/">
      <Bridge>{children}</Bridge>
    </ClerkProvider>
  )
}

// { enabled, ready, isSignedIn, startX(intent, next) }
export const useXAuth = () => useContext(ClerkCtx)

export function readSSOIntent() {
  try {
    const raw = sessionStorage.getItem(SSO_INTENT_KEY)
    sessionStorage.removeItem(SSO_INTENT_KEY)
    return raw ? JSON.parse(raw) : { intent: 'login', next: '/app' }
  } catch {
    return { intent: 'login', next: '/app' }
  }
}

function CompleteWatcher({ onSignedIn, onFail }) {
  const { isLoaded, isSignedIn } = useAuth()
  const fired = useRef(false)
  useEffect(() => {
    if (!isLoaded || fired.current) return
    fired.current = true
    if (isSignedIn) onSignedIn()
    else onFail('X sign-in did not complete. Please try again.')
  }, [isLoaded, isSignedIn, onSignedIn, onFail])
  return null
}

// Renders Clerk's SSO completion and calls onSignedIn once a Clerk session exists.
export function SSOCallbackHandler({ onSignedIn, onFail }) {
  const ctx = useXAuth()
  const fired = useRef(false)
  const once = useCallback(() => {
    if (fired.current) return
    fired.current = true
    onSignedIn()
  }, [onSignedIn])
  useEffect(() => {
    if (!ctx.enabled) onFail('X sign-in is not configured on this server.')
  }, [ctx.enabled, onFail])
  if (!ctx.enabled) return null
  const complete = new URLSearchParams(window.location.search).has('complete')
  if (complete) return <CompleteWatcher onSignedIn={once} onFail={onFail} />
  return (
    <HandleSSOCallback
      navigateToApp={once}
      navigateToSignIn={() => onFail('X needs more verification. Please try again.')}
      navigateToSignUp={() => onFail('X sign-up needs more information. Please try again.')}
    />
  )
}
