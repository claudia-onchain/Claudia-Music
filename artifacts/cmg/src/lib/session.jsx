import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { api } from './api.js'
import { clerkSignOut } from './clerk.jsx'
import FullPageLoader from '../components/FullPageLoader.jsx'

const SessionCtx = createContext(null)

// Provides { config, me, user, loading, configLoading, refresh, logout, setMe }
// config = GET /api/config, me = GET /api/me (null when signed out), user = me.user
export function SessionProvider({ children }) {
  const [config, setConfig] = useState(null)
  const [configLoading, setConfigLoading] = useState(true)
  const [me, setMe] = useState(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const data = await api.get('/api/me')
      setMe(data)
      return data
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        setMe(null)
        return null
      }
      throw err
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    api.get('/api/config')
      .then(setConfig)
      .catch(() => setConfig({ clerkPublishableKey: '', reownProjectId: '', solanaCluster: 'devnet', devLogin: false, aiEnabled: false, pricing: null, unavailable: true }))
      .finally(() => setConfigLoading(false))
    refresh().catch(() => setLoading(false))
  }, [refresh])

  const logout = useCallback(async () => {
    try {
      await api.post('/api/auth/logout')
    } catch {}
    await clerkSignOut().catch(() => {})
    setMe(null)
  }, [])

  const value = useMemo(
    () => ({ config, configLoading, me, user: me?.user ?? null, loading, refresh, logout, setMe }),
    [config, configLoading, me, loading, refresh, logout],
  )
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>
}

export function useSession() {
  const ctx = useContext(SessionCtx)
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>')
  return ctx
}

// <RequireAuth><Page/></RequireAuth> — redirects to /login?next=… when signed out.
export function RequireAuth({ children }) {
  const { user, loading } = useSession()
  const loc = useLocation()
  if (loading) return <FullPageLoader label="Loading your studio" />
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  return children
}

export function RequireAdmin({ children }) {
  const { user, loading } = useSession()
  if (loading) return <FullPageLoader />
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'admin') return <Navigate to="/app" replace />
  return children
}
