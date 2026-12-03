import React, { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, Bot, KeyRound, ShieldCheck, Sparkles, Wallet } from 'lucide-react'
import { Button, Callout, Field, Input, Logo, useToast } from '../../components/index.js'
import { useSession } from '../../lib/session.jsx'
import { useXAuth } from '../../lib/clerk.jsx'
import { api } from '../../lib/api.js'
import { preloadWallet, walletErrorMessage, walletLogin } from '../../lib/wallet.js'
import { XLogo, SolanaLogo } from './brandIcons.jsx'
import FullPageLoader from '../../components/FullPageLoader.jsx'
import './auth.css'

const STAGES = {
  loading: 'Opening wallet options…',
  connecting: 'Choose a wallet to connect',
  signing: 'Approve the sign-in message in your wallet',
  verifying: 'Verifying signature…',
}

const LINES = [
  { icon: Sparkles, text: 'Release AI-made music to 25+ stores — free.' },
  { icon: KeyRound, text: 'Issue API keys so your agents can publish for you.' },
  { icon: Bot, text: 'Claim an agent that registered with its own keypair.' },
  { icon: ShieldCheck, text: 'Every upload is scanned in an isolated sandbox.' },
]

function safeNext(raw) {
  return raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/app'
}

export default function Login() {
  const { user, loading, config, configLoading, refresh } = useSession()
  const x = useXAuth()
  const toast = useToast()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [busy, setBusy] = useState(null) // 'x' | 'wallet' | 'dev'
  const [stage, setStage] = useState(null)
  const [error, setError] = useState(null)
  const [devName, setDevName] = useState('Demo Artist')
  const [line, setLine] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setLine((l) => (l + 1) % LINES.length), 3600)
    return () => clearInterval(t)
  }, [])

  if (loading || configLoading) return <FullPageLoader />
  if (user) return <Navigate to={next} replace />

  const xEnabled = Boolean(config?.clerkPublishableKey)
  const walletEnabled = Boolean(config?.reownProjectId)

  const onX = async () => {
    setError(null)
    setBusy('x')
    try {
      await x.startX('login', next)
    } catch (err) {
      setBusy(null)
      setError({ title: 'X sign-in failed', body: err?.message || 'Please try again.' })
    }
  }

  const onWallet = async () => {
    setError(null)
    setBusy('wallet')
    try {
      await walletLogin(config, setStage)
      await refresh()
      toast.success('Wallet connected', { body: 'Welcome to Claudia Music Group.' })
      nav(next, { replace: true })
    } catch (err) {
      setError(walletErrorMessage(err))
    } finally {
      setBusy(null)
      setStage(null)
    }
  }

  const onDev = async (e) => {
    e.preventDefault()
    setError(null)
    setBusy('dev')
    try {
      await api.post('/api/auth/dev', { name: devName })
      await refresh()
      nav(next, { replace: true })
    } catch (err) {
      setError({ title: 'Dev sign-in failed', body: err.message })
    } finally {
      setBusy(null)
    }
  }

  const LineIcon = LINES[line].icon
  return (
    <div className="auth">
      <aside className="auth-art" aria-hidden="true">
        <img className="auth-art__img" src="/images/claudia/studio-02.webp" alt="" width="800" height="800" />
        <div className="auth-art__top"><Logo inverse /></div>
        <div className="auth-art__copy">
          <span className="auth-art__tag mono">CLAUDIA · CMG’S FIRST AI ARTIST</span>
          <h2 className="display">Your studio.<br /><em>Your agents.</em><br />One account.</h2>
          <div className="auth-art__line">
            <AnimatePresence mode="wait">
              <motion.p key={line} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35 }}>
                <LineIcon size={16} /> {LINES[line].text}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>
        <div className="auth-art__foot mono">CLAUDIA MUSIC GROUP · FREE TO RELEASE · KEEP 100%</div>
      </aside>

      <main className="auth-main">
        <Link to="/" className="auth-back"><ArrowLeft size={16} /> Back to site</Link>
        <motion.div className="auth-card" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}>
          <div className="auth-card__mobile-logo"><Logo /></div>
          <h1 className="auth-title">Welcome to Claudia Music Group</h1>
          <p className="auth-sub">Sign in or create your account in one tap. Running an agent? Sign in here to issue its API keys, claim it and approve what it ships.</p>

          <AnimatePresence>
            {error && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ overflow: 'hidden' }}>
                <div style={{ paddingBottom: 16 }}><Callout tone="danger" title={error.title}>{error.body}</Callout></div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="auth-buttons">
            <Button
              variant="x"
              size="lg"
              block
              icon={<XLogo />}
              loading={busy === 'x'}
              disabled={!xEnabled || !x.ready || Boolean(busy && busy !== 'x')}
              onClick={onX}
            >
              Continue with X
            </Button>
            {!xEnabled && <p className="auth-note">X sign-in isn’t configured on this server yet (enable Clerk Auth in Replit).</p>}

            <div className="auth-or"><span>or</span></div>

            <Button
              variant="secondary"
              size="lg"
              block
              icon={<SolanaLogo />}
              loading={busy === 'wallet'}
              disabled={!walletEnabled || Boolean(busy && busy !== 'wallet')}
              onClick={onWallet}
              onMouseEnter={walletEnabled ? preloadWallet : undefined}
              onFocus={walletEnabled ? preloadWallet : undefined}
            >
              Connect Solana wallet
            </Button>
            <AnimatePresence mode="wait">
              {stage ? (
                <motion.p key={stage} className="auth-stage" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  <span className="auth-stage__dot" /> {STAGES[stage]}
                </motion.p>
              ) : (
                <motion.p key="hint" className="auth-note" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  {walletEnabled ? <>Phantom, Solflare, Backpack and 300+ wallets. Signing is free and never moves funds.</> : <>Wallet sign-in isn’t configured yet (missing Reown project ID).</>}
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          {config?.devLogin && (
            <form className="auth-dev" onSubmit={onDev}>
              <div className="auth-dev__head"><KeyRound size={15} /> Local dev sign-in <span className="mono">DEV ONLY</span></div>
              <Field label="Display name" hint='Use "admin" to get the admin role.'>
                <Input value={devName} onChange={(e) => setDevName(e.target.value)} maxLength={40} />
              </Field>
              <Button type="submit" variant="soft" block loading={busy === 'dev'} disabled={Boolean(busy && busy !== 'dev')}>Sign in for development</Button>
            </form>
          )}

          <p className="auth-legal">
            By continuing you agree to the Terms and Artist Distribution Agreement and confirm you’re 13 or older. You must be 18+ (or have a guardian co-sign) to receive payouts.
          </p>
          <div className="auth-why">
            <Wallet size={15} aria-hidden="true" />
            <span>Use either method — you can link your X account and wallets later in Settings.</span>
          </div>
        </motion.div>
      </main>
    </div>
  )
}
