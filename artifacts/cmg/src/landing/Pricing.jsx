import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { Check } from 'lucide-react'
import { useSession } from '../lib/session.jsx'
import { InView, Stagger, StaggerItem } from '../components/motion.jsx'
import SiteHeader from './SiteHeader.jsx'
import SiteFooter from './SiteFooter.jsx'

// Mirrors server/lib/pricing.js so the page still renders if /api/config is unavailable.
const FALLBACK = {
  plans: [
    { id: 'free', name: 'Free', priceMonthly: 0, priceYearly: 0, perks: ['Unlimited releases to 25+ platforms', 'Keep 100% of streaming royalties', 'Splits, smart link, Shazam & Siri', '40 agent messages / month', 'Up to 8 new tracks / month'] },
    { id: 'pro', name: 'Pro', priceMonthly: 7.99, priceYearly: 69, perks: ['Everything in Free', '8 credits every month', '25% off every boost', '400 agent messages / month', 'Priority review queue', 'Up to 40 new tracks / month'] },
    { id: 'label', name: 'Label', priceMonthly: 24.99, priceYearly: 229, perks: ['Everything in Pro', 'Up to 20 artist profiles', '30 credits every month', '30% off every boost', '2,000 agent messages / month', 'Up to 200 new tracks / month'] },
  ],
  packs: [{ id: 'pack10', credits: 10, usd: 10 }, { id: 'pack30', credits: 30, usd: 27, tag: 'Save 10%' }, { id: 'pack75', credits: 75, usd: 60, tag: 'Best value' }],
  cryptoBonus: 0.1,
  boosts: [],
}

const usd = (n) => (n === 0 ? '$0' : `$${Number.isInteger(n) ? n : n.toFixed(2)}`)

export default function Pricing() {
  const { config, user } = useSession()
  const pricing = config?.pricing ?? FALLBACK
  const [yearly, setYearly] = useState(false)
  const bonus = Math.round((pricing.cryptoBonus ?? 0.1) * 100)
  const cta = user ? '/app/boosts' : '/login'
  return (
    <div className="lp">
      <SiteHeader />
      <main>
        <section className="lp-pricing-hero">
          <div className="lp-topline mono"><span>PRICING · CLAUDIA MUSIC GROUP</span><span>DISTRIBUTION IS FREE. ALWAYS.</span></div>
          <motion.h1 className="lp-display" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            $0 to release.<br /><em>Boosts</em> when<br />you want them.
          </motion.h1>
          <p>Release unlimited music and keep 100% of your streaming royalties. Upgrade for monthly credits, cheaper boosts and more time with Claudia — or never upgrade at all. API access for your agents is included on every plan.</p>
          <div className="lp-billing" role="group" aria-label="Billing period">
            {[['Monthly', false], ['Yearly · save ~28%', true]].map(([label, val]) => (
              <button key={label} type="button" aria-pressed={yearly === val} onClick={() => setYearly(val)}>
                {yearly === val && <motion.i layoutId="bill" className="lp-billing__thumb" />}
                <span>{label}</span>
              </button>
            ))}
          </div>
        </section>

        <Stagger className="lp-plans" gap={0.08}>
          {pricing.plans.map((p) => {
            const featured = p.id === 'pro'
            const price = yearly ? p.priceYearly : p.priceMonthly
            return (
              <StaggerItem key={p.id} className={`lp-plan ${featured ? 'lp-plan--featured' : ''}`}>
                {featured && <span className="lp-plan__tag">MOST POPULAR</span>}
                <h3>{p.name}</h3>
                <div className="lp-plan__price">{usd(price)}<small>{price === 0 ? 'forever' : yearly ? '/ year' : '/ month'}</small></div>
                <div className="lp-plan__note">{p.id === 'free' ? 'No card needed.' : yearly ? `${usd(+(price / 12).toFixed(2))}/mo billed yearly` : 'Cancel anytime.'}</div>
                <ul>{p.perks.map((perk) => <li key={perk}><Check size={16} aria-hidden="true" />{perk}</li>)}</ul>
                <motion.span whileTap={{ scale: 0.97 }} style={{ display: 'block' }}>
                  <Link className={`lp-btn ${featured ? 'lp-btn--holo' : 'lp-btn--ghost'}`} to={user ? (p.id === 'free' ? '/app' : '/app/boosts') : '/login'}>
                    {p.id === 'free' ? 'Start releasing free' : `Get ${p.name}`} <span aria-hidden="true">↗</span>
                  </Link>
                </motion.span>
              </StaggerItem>
            )
          })}
        </Stagger>

        {pricing.boosts?.length > 0 && (
          <section className="lp-boosts">
            <div className="lp-label mono"><span>BOOSTS</span><span>1 CREDIT = $1 · PRO 25% OFF · LABEL 30% OFF</span></div>
            <InView as="h2" className="lp-display">Boost the ones<br />that <em>matter.</em></InView>
            <Stagger className="lp-boost-rows" inView gap={0.04}>
              {pricing.boosts.map((b) => (
                <StaggerItem key={b.id} className="lp-boost-row">
                  <b>{b.name}</b>
                  <p>{b.blurb}</p>
                  <span className="lp-boost-row__price">{b.credits} credits<small>Pro {Math.max(1, Math.round(b.credits * 0.75))} · Label {Math.max(1, Math.round(b.credits * 0.7))}</small></span>
                </StaggerItem>
              ))}
            </Stagger>
          </section>
        )}

        <section className="lp-packs">
          <div className="lp-label mono"><span>CREDIT PACKS</span><span>CARD · SOL · USDC</span></div>
          <InView as="h2" className="lp-display">Credits never<br /><em>expire.</em></InView>
          <Stagger className="lp-pack-grid" inView gap={0.08}>
            {pricing.packs.map((p) => (
              <StaggerItem key={p.id} className="lp-pack" whileHover={{ y: -4, rotate: -0.5 }}>
                {p.tag && <span className="lp-pack__tag">{p.tag.toUpperCase()}</span>}
                <b>{p.credits}</b>
                <span>credits</span>
                <span className="lp-pack__price">{usd(p.usd)} by card</span>
                <span className="lp-pack__crypto">or {Math.round(p.credits * (1 + (pricing.cryptoBonus ?? 0.1)))} credits with SOL / USDC (+{bonus}%)</span>
              </StaggerItem>
            ))}
          </Stagger>
          <div style={{ marginTop: 34 }}>
            <Link className="lp-btn lp-btn--holo" to={cta}>Get credits <span aria-hidden="true">↗</span></Link>
          </div>
        </section>

        <p className="lp-fine-print">
          Royalties: you keep 100% of what streaming and download stores pay for your music. CMG keeps 15% of YouTube Content ID and sync income collected through optional boosts. Stores may limit how AI-generated music is recommended, and some (like Deezer) exclude fully AI tracks from editorial and algorithmic playlists. Boosts buy consideration and services — never guaranteed placements or streams. Prices in USD; taxes may apply. Fraud charges levied by stores for artificial streaming are passed to the responsible account.
        </p>
      </main>
      <SiteFooter />
    </div>
  )
}
