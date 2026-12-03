import React, { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { BadgePercent, Banknote, Coins, Receipt, Upload } from 'lucide-react'
import PageHeader from '../PageHeader.jsx'
import { api } from '../../lib/api.js'
import { Button, Callout, Card, CountUp, EmptyState, Skeleton, StatusChip, Tabs } from '../../components/index.js'
import './analytics/analytics.css'

const usd = (n) => (n ?? 0).toLocaleString(undefined, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: n && Math.abs(n) < 1 ? 4 : 2 })
const monthLabel = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
const dt = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const PRODUCT_LABELS = { pack10: '10 credits', pack30: '30 credits', pack75: '75 credits', 'pro-month': 'Pro · monthly', 'pro-year': 'Pro · yearly', 'label-month': 'Label · monthly', 'label-year': 'Label · yearly' }

function Stat({ icon: Icon, label, value, sub, delay = 0 }) {
  return (
    <motion.div className="an-stat" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}>
      <div className="an-stat__label"><Icon aria-hidden="true" /> {label}</div>
      <div className="an-stat__value">{value}</div>
      {sub && <div className="an-stat__sub">{sub}</div>}
    </motion.div>
  )
}

export default function Earnings() {
  const [earn, setEarn] = useState(null)
  const [ledger, setLedger] = useState(null)
  const [error, setError] = useState(null)
  const [tab, setTab] = useState('royalties')

  useEffect(() => {
    Promise.all([api.get('/api/earnings'), api.get('/api/credits/ledger')])
      .then(([e, l]) => { setEarn(e); setLedger(l) })
      .catch((err) => setError(err.message))
  }, [])

  const months = earn?.royalties?.months ?? []
  const total = earn?.royalties?.total ?? 0

  return (
    <>
      <PageHeader title="Earnings" subtitle="Your streaming royalties and credit activity. CMG takes 0% of what stores pay for your music." />
      {error && <Callout tone="danger">{error}</Callout>}

      <div className="an-kpis" style={{ marginBottom: 24 }}>
        {earn ? (
          <>
            <Stat icon={Banknote} label="Royalties reported" value={<CountUp value={total} format={(v) => usd(v)} />} sub="From imported store statements" />
            <Stat icon={BadgePercent} label="Your share" value={`${earn.royaltyShare}%`} sub="Of streaming royalties, on every plan" delay={0.05} />
            <Stat icon={Coins} label="Credit balance" value={<CountUp value={ledger?.credits ?? 0} />} sub="1 credit = $1 for boosts" delay={0.1} />
          </>
        ) : Array.from({ length: 3 }, (_, i) => <Skeleton key={i} h={120} r={20} />)}
      </div>

      <div style={{ marginBottom: 22 }}>
        <Callout tone="info" title="Payouts open once your distributor statements arrive.">
          Stores pay royalties a couple of months after streams happen. When the first statement for your music lands, you’ll connect a payout account here and see a withdrawable balance. Until then this page shows what’s been reported, never an estimate.
        </Callout>
      </div>

      <Tabs value={tab} onChange={setTab} compact layoutId="earn-tabs" items={[
        { value: 'royalties', label: 'Royalties' },
        { value: 'credits', label: 'Credit history', badge: ledger?.entries?.length || undefined },
        { value: 'purchases', label: 'Purchases' },
      ]} />

      <Card pad={false} style={{ marginTop: 12 }}>
        {!earn || !ledger ? (
          <div style={{ padding: 24 }}><Skeleton h={80} /></div>
        ) : tab === 'royalties' ? (
          months.length === 0 ? (
            <EmptyState
              icon={<Receipt />}
              title="No royalties reported yet"
              description="Import a sales report from your distributor statement in Analytics, and monthly royalties appear here."
              action={<Button to="/app/analytics" icon={<Upload />} variant="soft">Import a report</Button>}
            />
          ) : (
            <div className="ui-table-wrap">
              <table className="ui-table an-table">
                <thead><tr><th>Month</th><th className="num">Streams</th><th className="num">Royalties</th></tr></thead>
                <tbody>
                  {months.map((m) => (
                    <tr key={m.month}><td>{monthLabel(m.month)}</td><td className="num">{m.streams.toLocaleString()}</td><td className="num">{usd(m.revenue)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : tab === 'credits' ? (
          ledger.entries.length === 0 ? (
            <EmptyState icon={<Coins />} title="No credit activity" description="Credits you earn, buy or spend on boosts are listed here." />
          ) : (
            <ul className="an-ledger">
              {ledger.entries.map((e) => (
                <li key={e.id}>
                  <span className={`an-ledger__delta ${e.delta > 0 ? 'is-plus' : 'is-minus'}`}>{e.delta > 0 ? '+' : '−'}{Math.abs(e.delta)}</span>
                  <span className="an-ledger__reason">{e.reason}</span>
                  <span className="ui-faint ui-tiny">{dt(e.created_at)}</span>
                </li>
              ))}
            </ul>
          )
        ) : earn.payments.length === 0 ? (
          <EmptyState icon={<Receipt />} title="No purchases" description="Credit packs and memberships you buy will be listed here." action={<Button to="/app/boosts?buy=credits" variant="soft">Buy credits</Button>} />
        ) : (
          <div className="ui-table-wrap">
            <table className="ui-table an-table">
              <thead><tr><th>Date</th><th>Item</th><th>Paid with</th><th className="num">Amount</th><th>Status</th></tr></thead>
              <tbody>
                {earn.payments.map((p) => (
                  <tr key={p.id}>
                    <td>{dt(p.createdAt)}</td>
                    <td>{PRODUCT_LABELS[p.product] ?? p.product}</td>
                    <td>{p.provider === 'stripe' ? 'Card' : p.currency}</td>
                    <td className="num">{p.provider === 'stripe' ? usd(Number(p.amount)) : `${Number(p.amount)} ${p.currency}`}</td>
                    <td><StatusChip status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}
