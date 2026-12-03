import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, Coins, Crown, FileText, Inbox, Sparkles, Wallet } from 'lucide-react'
import PageHeader from '../PageHeader.jsx'
import { api } from '../../lib/api.js'
import { useSession } from '../../lib/session.jsx'
import {
  Badge, Button, Callout, Card, CountUp, EmptyState, Segmented, Skeleton, Stagger, StaggerItem, StatusChip, useToast,
} from '../../components/index.js'
import { FULFILLMENT, iconFor } from './boosts/icons.js'
import PurchaseModal from './boosts/PurchaseModal.jsx'
import CheckoutModal from './boosts/CheckoutModal.jsx'
import OrderOutput from './boosts/OrderOutput.jsx'
import './boosts/boosts.css'

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'agent', label: 'Made by agents' },
  { value: 'team', label: 'Team' },
  { value: 'flag', label: 'Instant' },
]
const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

function PlanCard({ me, memberships, onBuy }) {
  const [period, setPeriod] = useState('month')
  const current = me?.plan?.id ?? 'free'
  const renews = me?.user?.planRenewsAt
  const plans = [
    { id: 'pro', name: 'Pro', icon: Sparkles, perks: ['8 credits every month', '25% off every boost', '400 agent messages / month', 'Priority review'] },
    { id: 'label', name: 'Label', icon: Crown, perks: ['30 credits every month', '30% off every boost', 'Up to 20 artists', '2,000 agent messages / month'] },
  ]
  return (
    <Card className="bst-plans">
      <div className="ui-row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
        <div>
          <div className="ui-eyebrow">Membership</div>
          <h2 className="ui-h3" style={{ marginTop: 4 }}>
            You’re on <b>{me?.plan?.name ?? 'Free'}</b>
            {renews && current !== 'free' && <span className="ui-muted ui-small"> · until {new Date(renews).toLocaleDateString()}</span>}
          </h2>
        </div>
        <Segmented value={period} onChange={setPeriod} aria-label="Billing period" options={[{ value: 'month', label: 'Monthly' }, { value: 'year', label: 'Yearly' }]} />
      </div>
      <div className="bst-plans__grid">
        {plans.map((p) => {
          const product = memberships?.[`${p.id}-${period}`]
          const Icon = p.icon
          const active = current === p.id
          return (
            <motion.div key={p.id} className={`bst-plan ${active ? 'is-active' : ''}`} whileHover={{ y: -2 }}>
              <div className="ui-row" style={{ justifyContent: 'space-between' }}>
                <span className="bst-plan__name"><Icon aria-hidden="true" /> {p.name}</span>
                {active && <Badge tone="success" dot>Current</Badge>}
              </div>
              <div className="bst-plan__price">
                {product ? <>${product.usd}<span>/{period === 'month' ? 'mo' : 'yr'}</span></> : '—'}
              </div>
              <ul>{p.perks.map((x) => <li key={x}>{x}</li>)}</ul>
              <Button
                block
                size="sm"
                variant={active ? 'secondary' : p.id === 'pro' ? 'primary' : 'ink'}
                disabled={!product}
                onClick={() => onBuy({ id: `${p.id}-${period}`, label: product.label, usd: product.usd, kind: 'membership' })}
              >
                {active ? 'Extend' : `Get ${p.name}`}
              </Button>
            </motion.div>
          )
        })}
      </div>
      <p className="ui-hint" style={{ margin: '12px 0 0' }}>Distribution stays free on every plan. You keep 100% of streaming royalties. Memberships are one-time payments for the period; they don’t auto-renew.</p>
    </Card>
  )
}

export default function Boosts() {
  const { config, me, refresh } = useSession()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('all')
  const [buying, setBuying] = useState(null)
  const [checkout, setCheckout] = useState(null)
  const [viewing, setViewing] = useState(null)
  const [flash, setFlash] = useState(false)
  const buyRef = useRef(null)

  const load = useCallback(async () => {
    try {
      setData(await api.get('/api/boosts'))
      setError(null)
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => { load() }, [load])

  // Poll while agents or the team are still working on an order.
  const working = data?.orders?.some((o) => o.status === 'queued' || o.status === 'in_progress')
  useEffect(() => {
    if (!working) return undefined
    const t = setInterval(load, 4000)
    return () => clearInterval(t)
  }, [working, load])

  // Deep links: ?boost=<id>&release=<id>, ?buy=credits, and Stripe's ?paid=1 / ?canceled=1
  const banner = params.get('paid') ? 'paid' : params.get('canceled') ? 'canceled' : null
  useEffect(() => {
    if (banner === 'paid') {
      refresh().catch(() => {})
      load()
    }
  }, [banner, refresh, load])
  useEffect(() => {
    if (!data) return
    const id = params.get('boost')
    if (id) {
      const b = data.boosts.find((x) => x.id === id)
      if (b) setBuying(b)
    }
    if (params.get('buy')) setTimeout(() => scrollToBuy(), 300)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  const scrollToBuy = () => {
    buyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setFlash(true)
    setTimeout(() => setFlash(false), 1600)
  }

  const boosts = useMemo(() => (data?.boosts ?? []).filter((b) => filter === 'all' || b.fulfillment === filter), [data, filter])
  const byId = useMemo(() => Object.fromEntries((data?.boosts ?? []).map((b) => [b.id, b])), [data])
  const credits = data?.credits ?? me?.credits ?? 0
  const packs = config?.pricing?.packs ?? []
  const bonus = Math.round((config?.pricing?.cryptoBonus ?? 0.1) * 100)
  const discount = me?.plan?.boostDiscount ?? 0

  const closeBanner = () => {
    const p = new URLSearchParams(params)
    p.delete('paid')
    p.delete('canceled')
    setParams(p, { replace: true })
  }

  return (
    <>
      <PageHeader
        title="Boosts"
        subtitle="Distribution is free. Boosts are optional extras that help a release travel further. Pay with credits; 1 credit = $1."
        actions={<Button icon={<Coins />} onClick={scrollToBuy}>Buy credits</Button>}
      />

      {banner === 'paid' && (
        <div style={{ marginBottom: 18 }}>
          <Callout tone="success" title="Payment received.">Your credits or membership will show up in a moment. <button type="button" className="ui-link bst-linkbtn" onClick={closeBanner}>Dismiss</button></Callout>
        </div>
      )}
      {banner === 'canceled' && (
        <div style={{ marginBottom: 18 }}>
          <Callout tone="info" title="Checkout cancelled.">Nothing was charged. <button type="button" className="ui-link bst-linkbtn" onClick={closeBanner}>Dismiss</button></Callout>
        </div>
      )}

      <div className="bst-top">
        <motion.div className="bst-hero" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
          <div className="bst-hero__coin" aria-hidden="true"><Coins /></div>
          <div className="ui-eyebrow" style={{ color: 'inherit', opacity: 0.7 }}>Your balance</div>
          <div className="bst-hero__value">{data ? <CountUp value={credits} /> : '—'}<span>credits</span></div>
          <p>{discount ? `${Math.round(discount * 100)}% off every boost on ${me.plan.name}.` : 'Pro members get 25% off every boost and 8 credits a month.'}</p>
          <div className="ui-row">
            <Button variant="lime" size="sm" icon={<Coins />} onClick={scrollToBuy}>Top up</Button>
            <Button variant="ghost" size="sm" to="/app/earnings" className="bst-hero__ghost" iconRight={<ArrowRight />}>Credit history</Button>
          </div>
        </motion.div>
        <PlanCard me={me} memberships={config?.pricing?.memberships} onBuy={setCheckout} />
      </div>

      <section className="bst-section">
        <div className="bst-section__head">
          <h2 className="ui-h2">Boost catalog</h2>
          <Segmented value={filter} onChange={setFilter} aria-label="Filter boosts" options={FILTERS} />
        </div>
        {error && <Callout tone="danger">{error}</Callout>}
        {!data && !error ? (
          <div className="bst-grid">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} h={210} r={24} />)}</div>
        ) : (
          <Stagger className="bst-grid" gap={0.04} key={filter}>
            {boosts.map((b) => {
              const Icon = iconFor(b.icon)
              const f = FULFILLMENT[b.fulfillment] ?? FULFILLMENT.team
              return (
                <StaggerItem key={b.id}>
                  <motion.button
                    type="button"
                    className={`bst-card bst-card--${b.fulfillment}`}
                    onClick={() => setBuying(b)}
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.985 }}
                    aria-label={`${b.name}, ${b.price} credits`}
                  >
                    <div className="bst-card__top">
                      <span className="bst-card__icon"><Icon aria-hidden="true" /></span>
                      <span className="bst-card__price">
                        {b.price < b.credits && <s>{b.credits}</s>}
                        <b>{b.price}</b> cr
                      </span>
                    </div>
                    <h3>{b.name}</h3>
                    <p>{b.blurb}</p>
                    <div className="bst-card__foot">
                      <Badge tone={f.tone}>{f.label}</Badge>
                      <span className="ui-faint ui-tiny">{b.scope === 'release' ? 'Per release' : 'For your account'}</span>
                    </div>
                  </motion.button>
                </StaggerItem>
              )
            })}
          </Stagger>
        )}
      </section>

      <motion.section ref={buyRef} id="buy-credits" className={`bst-section bst-buy ${flash ? 'is-flash' : ''}`}>
        <div className="bst-section__head">
          <div>
            <h2 className="ui-h2">Buy credits</h2>
            <p className="ui-muted ui-small" style={{ margin: '6px 0 0' }}>Credits never expire. Pay by card, or with SOL / USDC from your wallet and get <b>+{bonus}% credits</b>.</p>
          </div>
        </div>
        <div className="bst-packs">
          {packs.map((p, i) => (
            <motion.div key={p.id} className={`bst-pack ${i === 1 ? 'is-featured' : ''}`} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }}>
              {p.tag && <Badge tone={i === packs.length - 1 ? 'lime' : 'primary'}>{p.tag}</Badge>}
              <div className="bst-pack__credits"><b>{p.credits}</b> credits</div>
              <div className="bst-pack__price">${p.usd}</div>
              <div className="bst-pack__bonus"><Wallet size={14} aria-hidden="true" /> {Math.round(p.credits * (1 + bonus / 100))} with crypto</div>
              <Button block variant={i === 1 ? 'primary' : 'secondary'} onClick={() => setCheckout({ id: p.id, label: `${p.credits} credits`, usd: p.usd, credits: p.credits, kind: 'credits' })}>
                Buy
              </Button>
            </motion.div>
          ))}
        </div>
      </motion.section>

      <section className="bst-section">
        <div className="bst-section__head"><h2 className="ui-h2">Your boosts</h2></div>
        <Card pad={false}>
          {!data ? (
            <div style={{ padding: 24 }}><Skeleton h={60} /></div>
          ) : data.orders.length === 0 ? (
            <EmptyState icon={<Inbox />} title="No boosts yet" description="When you buy a boost, its progress and results show up here." />
          ) : (
            <ul className="bst-orders">
              {data.orders.map((o) => {
                const b = byId[o.boostId]
                const Icon = iconFor(b?.icon)
                const viewable = o.output && (o.output.sections?.length || o.output.note || o.output.error)
                return (
                  <motion.li key={o.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <span className="bst-card__icon bst-card__icon--sm"><Icon aria-hidden="true" /></span>
                    <div className="bst-orders__main">
                      <b>{b?.name ?? o.boostId}</b>
                      <span className="ui-faint ui-tiny">{fmtDate(o.createdAt)} · {o.credits} credit{o.credits === 1 ? '' : 's'}</span>
                    </div>
                    <StatusChip status={o.status} label={o.status === 'queued' && b?.fulfillment === 'agent' ? 'Starting' : undefined} />
                    {viewable ? (
                      <Button size="sm" variant={o.output.sections ? 'soft' : 'ghost'} icon={<FileText />} onClick={() => setViewing(o)}>
                        {o.output.sections ? 'Open' : 'Details'}
                      </Button>
                    ) : <span className="bst-orders__spacer" />}
                  </motion.li>
                )
              })}
            </ul>
          )}
        </Card>
      </section>

      <PurchaseModal
        boost={buying}
        credits={credits}
        defaultReleaseId={params.get('release') ?? undefined}
        onClose={() => setBuying(null)}
        onBought={() => {
          load()
          refresh().catch(() => {})
        }}
        onNeedCredits={() => {
          setBuying(null)
          toast.info('Not enough credits', { body: 'Top up below, then try again.' })
          setTimeout(scrollToBuy, 200)
        }}
      />
      <CheckoutModal open={Boolean(checkout)} product={checkout} onClose={() => setCheckout(null)} onPaid={load} />
      <OrderOutput order={viewing} boostName={viewing ? byId[viewing.boostId]?.name : ''} onClose={() => setViewing(null)} />
    </>
  )
}
