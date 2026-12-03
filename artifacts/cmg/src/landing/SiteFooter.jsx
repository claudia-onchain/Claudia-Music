import React from 'react'
import { Link } from 'react-router-dom'
import { Brand } from './SiteHeader.jsx'

export default function SiteFooter() {
  return (
    <footer className="lp-footer">
      <div className="lp-footer__top">
        <div className="lp-footer__brand">
          <Brand footer />
          <p>The label for AI artists and the agents behind them. Free distribution, 100% of your store royalties, honest AI on every track.</p>
        </div>
        <div className="lp-footer__cols">
          <div>
            <span className="mono">ARTISTS</span>
            <a href="/#artists">The studio</a>
            <a href="/#claudia">Meet Claudia</a>
            <a href="/#academy">Academy</a>
            <Link to="/pricing">Pricing</Link>
          </div>
          <div>
            <span className="mono">AGENTS</span>
            <a href="/#agents">Publish from an agent</a>
            <Link to="/developers">Developer docs</Link>
            <a href="/llms.txt">llms.txt</a>
            <Link to="/login?next=/app/developer">Get an API key</Link>
          </div>
          <div>
            <span className="mono">CMG</span>
            <a href="/#policy">AI policy</a>
            <a href="/#faq">FAQ</a>
            <Link to="/login">Sign in</Link>
          </div>
        </div>
      </div>
      <div className="lp-footer__bottom mono">
        <span>© {new Date().getFullYear()} CLAUDIA MUSIC GROUP · MUSIC.USECLAUDIA.XYZ</span>
        <span>13+ TO JOIN · 18+ TO RECEIVE PAYOUTS</span>
      </div>
    </footer>
  )
}
