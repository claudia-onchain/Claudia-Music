import React, { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { Button, Callout, Logo, useToast } from '../../components/index.js'
import { api } from '../../lib/api.js'
import { useSession } from '../../lib/session.jsx'
import { SSOCallbackHandler, readSSOIntent } from '../../lib/clerk.jsx'
import { XLogo } from './brandIcons.jsx'
import './auth.css'

export default function SSOCallback() {
  const nav = useNavigate()
  const toast = useToast()
  const { refresh, configLoading } = useSession()
  const [error, setError] = useState(null)
  const [step, setStep] = useState('Finishing X sign-in')

  const onSignedIn = useCallback(async () => {
    const { intent, next } = readSSOIntent()
    try {
      setStep(intent === 'link' ? 'Linking your X account' : 'Opening your studio')
      const res = await api.post('/api/auth/x/exchange')
      await refresh()
      if (res?.linked) toast.success('X account linked')
      const dest = next && next.startsWith('/') && !next.startsWith('//') ? next : '/app'
      nav(intent === 'link' ? '/app/settings' : dest, { replace: true })
    } catch (err) {
      setError(err.message || 'Could not complete sign-in.')
    }
  }, [nav, refresh, toast])

  const onFail = useCallback((msg) => setError(msg), [])

  return (
    <div className="sso">
      <Logo />
      {!error ? (
        <>
          <div className="sso__orb" aria-hidden="true">
            <motion.span className="sso__ring" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.4, ease: 'linear' }} />
            <span className="sso__x"><XLogo size={26} /></span>
          </div>
          <motion.p key={step} className="sso__step" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} role="status">{step}…</motion.p>
          {!configLoading && <SSOCallbackHandler onSignedIn={onSignedIn} onFail={onFail} />}
          <div id="clerk-captcha" />
        </>
      ) : (
        <motion.div className="sso__error" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Callout tone="danger" title="Sign-in didn’t finish.">{error}</Callout>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18 }}>
            <Button to="/login">Try again</Button>
            <Link to="/" className="ui-btn ui-btn--ghost">Home</Link>
          </div>
        </motion.div>
      )}
    </div>
  )
}
