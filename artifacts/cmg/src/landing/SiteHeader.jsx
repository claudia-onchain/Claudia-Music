import React, { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { useSession } from '../lib/session.jsx'
import { LogoMark } from '../components/Logo.jsx'

export function Brand({ footer = false }) {
  return (
    <Link className={`lp-brand ${footer ? 'lp-brand--footer' : ''}`} to="/" aria-label="Claudia Music Group home">
      <LogoMark size={34} />
      <span className="lp-brand__word"><b>CMG</b><small>Claudia Music Group</small></span>
    </Link>
  )
}

export default function SiteHeader() {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const { user } = useSession()
  const loc = useLocation()
  const home = loc.pathname === '/'
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 20)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])
  const anchor = (id) => (home ? `#${id}` : `/#${id}`)
  const close = () => setOpen(false)
  const keyHref = user ? '/app/developer' : '/login?next=/app/developer'
  return (
    <header className={`lp-header ${scrolled ? 'is-scrolled' : ''} ${open ? 'is-open' : ''}`}>
      <Brand />
      <button className="lp-menu" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="lp-nav" aria-label={open ? 'Close menu' : 'Open menu'}><span /><span /></button>
      <nav id="lp-nav" className="lp-nav" aria-label="Main navigation">
        <a className="lp-nav__link" href={anchor('artists')} onClick={close}>Artists</a>
        <a className="lp-nav__link" href={anchor('agents')} onClick={close}>Agents</a>
        <Link className="lp-nav__link" to="/developers" onClick={close}>Developers</Link>
        <Link className="lp-nav__link" to="/pricing" onClick={close}>Pricing</Link>
        <span className="lp-nav__spacer" />
        {user
          ? <Link className="lp-nav__link" to="/app" onClick={close}>Open studio</Link>
          : <Link className="lp-nav__link" to="/login" onClick={close}>Sign in</Link>}
        <motion.span whileTap={{ scale: 0.96 }} className="lp-nav__cta-wrap">
          <Link className="lp-btn lp-btn--holo lp-btn--sm" to={keyHref} onClick={close}>Get an API key <span className="arrow-shift" aria-hidden="true">↗</span></Link>
        </motion.span>
      </nav>
    </header>
  )
}
