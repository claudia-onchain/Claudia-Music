import React, { lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import './styles/tokens.css'
import './styles/ui.css'
import './styles/shell.css'
import './landing/landing.css'
import { ToastProvider } from './components/toast.jsx'
import FullPageLoader from './components/FullPageLoader.jsx'
import { SessionProvider, RequireAuth, RequireAdmin } from './lib/session.jsx'
import { ClerkRoot } from './lib/clerk.jsx'
import { applyTheme } from './lib/theme.js'
import Landing from './landing/Landing.jsx'

applyTheme()

const Pricing = lazy(() => import('./landing/Pricing.jsx'))
const Developers = lazy(() => import('./landing/Developers.jsx'))
const Claim = lazy(() => import('./app/Claim.jsx'))
const Login = lazy(() => import('./app/auth/Login.jsx'))
const SSOCallback = lazy(() => import('./app/auth/SSOCallback.jsx'))
const AppShell = lazy(() => import('./app/AppShell.jsx'))
const NotFound = lazy(() => import('./app/NotFound.jsx'))
const SmartLink = lazy(() => import('./app/pages/SmartLink.jsx'))

const Home = lazy(() => import('./app/pages/Home.jsx'))
const Releases = lazy(() => import('./app/pages/Releases.jsx'))
const ReleaseWizard = lazy(() => import('./app/pages/ReleaseWizard.jsx'))
const ReleaseDetails = lazy(() => import('./app/pages/ReleaseDetails.jsx'))
const Agents = lazy(() => import('./app/pages/Agents.jsx'))
const Boosts = lazy(() => import('./app/pages/Boosts.jsx'))
const Tools = lazy(() => import('./app/pages/Tools.jsx'))
const Academy = lazy(() => import('./app/pages/Academy.jsx'))
const AcademyLesson = lazy(() => import('./app/pages/AcademyLesson.jsx'))
const Analytics = lazy(() => import('./app/pages/Analytics.jsx'))
const Earnings = lazy(() => import('./app/pages/Earnings.jsx'))
const Settings = lazy(() => import('./app/pages/Settings.jsx'))
const Admin = lazy(() => import('./app/pages/Admin.jsx'))
const Developer = lazy(() => import('./app/pages/Developer.jsx'))

function AppRoutes() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/pricing" element={<Pricing />} />
        <Route path="/developers" element={<Developers />} />
        <Route path="/claim/:token" element={<Claim />} />
        <Route path="/r/:slug" element={<SmartLink />} />
        <Route path="/login" element={<Login />} />
        <Route path="/sso-callback" element={<SSOCallback />} />
        <Route path="/app" element={<RequireAuth><AppShell /></RequireAuth>}>
          <Route index element={<Home />} />
          <Route path="releases" element={<Releases />} />
          <Route path="releases/new" element={<ReleaseWizard />} />
          <Route path="releases/:id" element={<ReleaseDetails />} />
          <Route path="releases/:id/edit" element={<ReleaseWizard />} />
          <Route path="agents" element={<Agents />} />
          <Route path="agents/:threadId" element={<Agents />} />
          <Route path="developer" element={<Developer />} />
          <Route path="developer/:agentId" element={<Developer />} />
          <Route path="boosts" element={<Boosts />} />
          <Route path="tools" element={<Tools />} />
          <Route path="academy" element={<Academy />} />
          <Route path="academy/:lessonId" element={<AcademyLesson />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="earnings" element={<Earnings />} />
          <Route path="settings" element={<Settings />} />
          <Route path="admin" element={<RequireAdmin><Admin /></RequireAdmin>} />
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <ToastProvider>
          <SessionProvider>
            <ClerkRoot>
              <AppRoutes />
            </ClerkRoot>
          </SessionProvider>
        </ToastProvider>
      </BrowserRouter>
    </MotionConfig>
  </React.StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
