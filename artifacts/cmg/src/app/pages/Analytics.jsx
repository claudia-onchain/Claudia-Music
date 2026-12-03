import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { BarChart3, DollarSign, Globe2, Headphones, Store, Table2, TrendingDown, TrendingUp, Upload } from 'lucide-react'
import PageHeader from '../PageHeader.jsx'
import { api } from '../../lib/api.js'
import { Button, Callout, Card, CountUp, EmptyState, Modal, Segmented, Select, Skeleton } from '../../components/index.js'
import { BarList, TimeChart, compact, fillDays } from './analytics/charts.jsx'
import ImportPanel from './analytics/ImportPanel.jsx'
import './analytics/analytics.css'

const RANGES = [{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }, { value: '365', label: '1 year' }]
const usd = (n) => (n ?? 0).toLocaleString(undefined, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: Math.abs(n) < 1 && n !== 0 ? 4 : 2 })
const usdTick = (n) => (n >= 1000 ? `$${compact(n)}` : `$${n % 1 ? n.toFixed(2) : n}`)
const regionName = (() => {
  try {
    const dn = new Intl.DisplayNames(undefined, { type: 'region' })
    return (c) => (/^[A-Z]{2}$/i.test(c) ? dn.of(c.toUpperCase()) ?? c : c)
  } catch {
    return (c) => c
  }
})()

function Kpi({ icon: Icon, label, value, delta, delay = 0 }) {
  const up = delta != null && delta >= 0
  return (
    <motion.div className="an-stat" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}>
      <div className="an-stat__label"><Icon aria-hidden="true" /> {label}</div>
      <div className="an-stat__value">{value}</div>
      {delta != null && (
        <div className={`an-stat__delta ${up ? 'is-up' : 'is-down'}`}>
          {up ? <TrendingUp aria-hidden="true" /> : <TrendingDown aria-hidden="true" />}
          {`${up ? '+' : ''}${delta.toFixed(1)}%`} <span>vs previous period</span>
        </div>
      )}
    </motion.div>
  )
}

function ChartCard({ title, subtitle, table, children, delay = 0 }) {
  const [showTable, setShowTable] = useState(false)
  return (
    <Card
      title={title}
      subtitle={subtitle}
      actions={table && (
        <Button size="sm" variant={showTable ? 'soft' : 'ghost'} icon={<Table2 />} onClick={() => setShowTable((s) => !s)} aria-pressed={showTable}>
          Table
        </Button>
      )}
    >
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay }}>
        {showTable ? table : children}
      </motion.div>
    </Card>
  )
}

function SeriesTable({ rows, valueLabel, format }) {
  return (
    <div className="ui-table-wrap an-scroll">
      <table className="ui-table an-table">
        <thead><tr><th>Date</th><th className="num">{valueLabel}</th></tr></thead>
        <tbody>
          {[...rows].reverse().map((r) => <tr key={r.x}><td>{new Date(`${r.x}T00:00:00`).toLocaleDateString()}</td><td className="num">{format(r.y)}</td></tr>)}
        </tbody>
      </table>
    </div>
  )
}

export default function Analytics() {
  const [params, setParams] = useSearchParams()
  const days = RANGES.some((r) => r.value === params.get('days')) ? params.get('days') : '30'
  const releaseId = params.get('release') ?? ''
  const [releases, setReleases] = useState([])
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [importOpen, setImportOpen] = useState(false)

  const setParam = (k, v) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v)
    else p.delete(k)
    setParams(p, { replace: true })
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await api.get(`/api/analytics?days=${days}${releaseId ? `&releaseId=${releaseId}` : ''}`))
      setError(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [days, releaseId])

  useEffect(() => { load() }, [load])
  useEffect(() => { api.get('/api/releases').then((r) => setReleases(r.releases)).catch(() => {}) }, [])

  const streams = useMemo(() => (data ? fillDays(data.series, Number(days), 'streams') : []), [data, days])
  const revenue = useMemo(() => (data ? fillDays(data.series, Number(days), 'revenue') : []), [data, days])

  return (
    <>
      <PageHeader
        title="Analytics"
        subtitle="Streams and royalties from your distributor reports. Nothing here is estimated: import a report and the numbers update."
        actions={<Button icon={<Upload />} onClick={() => setImportOpen(true)}>Import report</Button>}
      />

      <div className="an-filters">
        <Segmented value={days} onChange={(v) => setParam('days', v === '30' ? '' : v)} aria-label="Date range" options={RANGES} />
        <div style={{ minWidth: 220 }}>
          <Select aria-label="Release" value={releaseId} onChange={(e) => setParam('release', e.target.value)} placeholder="All releases" options={releases.map((r) => ({ value: r.id, label: r.title || 'Untitled' }))} />
        </div>
      </div>

      {error && <Callout tone="danger">{error}</Callout>}

      {!data && loading ? (
        <div className="ui-stack">
          <div className="an-kpis">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} h={120} r={20} />)}</div>
          <Skeleton h={320} r={24} />
        </div>
      ) : data && !data.hasData ? (
        <Card>
          <EmptyState
            icon={<BarChart3 />}
            title="No stream data yet"
            description="Stores report streams to your distributor, usually a few weeks after release. When you get a report, import the CSV and your charts appear here."
            action={<Button icon={<Upload />} onClick={() => setImportOpen(true)}>Import your first report</Button>}
          />
        </Card>
      ) : data && (
        <div className={`ui-stack an-body ${loading ? 'is-loading' : ''}`} style={{ '--gap': '20px' }}>
          <div className="an-kpis">
            <Kpi icon={Headphones} label="Streams" value={<CountUp value={data.totals.streams} />} delta={data.totals.changePct} />
            <Kpi icon={DollarSign} label="Royalties" value={<CountUp value={data.totals.revenue} format={usd} />} delay={0.05} />
            <Kpi icon={Store} label="Top store" value={data.platforms[0]?.platform ?? '—'} delay={0.1} />
          </div>

          <ChartCard
            title="Streams"
            subtitle={`Daily streams, last ${RANGES.find((r) => r.value === days).label}`}
            table={<SeriesTable rows={streams} valueLabel="Streams" format={(v) => v.toLocaleString()} />}
          >
            <TimeChart data={streams} label="Streams" format={(v) => `${v.toLocaleString()} streams`} />
          </ChartCard>

          <div className="an-two">
            <ChartCard
              title="Royalties"
              subtitle="Daily, as reported"
              table={<SeriesTable rows={revenue} valueLabel="Royalties" format={usd} />}
            >
              <TimeChart data={revenue} label="Royalties" kind="line" height={220} format={usd} tickFormat={usdTick} />
            </ChartCard>
            <ChartCard
              title="Stores"
              subtitle="Streams by store"
              table={(
                <table className="ui-table an-table"><thead><tr><th>Store</th><th className="num">Streams</th><th className="num">Royalties</th></tr></thead>
                  <tbody>{data.platforms.map((p) => <tr key={p.platform}><td>{p.platform}</td><td className="num">{p.streams.toLocaleString()}</td><td className="num">{usd(p.revenue)}</td></tr>)}</tbody>
                </table>
              )}
            >
              <BarList label="Streams by store" rows={data.platforms.map((p) => ({ label: p.platform, value: p.streams }))} format={(v) => v.toLocaleString()} />
            </ChartCard>
          </div>

          <ChartCard title="Countries" subtitle="Top 10 by streams">
            {data.countries.length ? (
              <BarList label="Streams by country" rows={data.countries.map((c) => ({ label: regionName(c.country), value: c.streams }))} format={(v) => v.toLocaleString()} />
            ) : (
              <p className="ui-muted ui-small" style={{ margin: 0 }}><Globe2 size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> Your reports don’t include a country column.</p>
            )}
          </ChartCard>
        </div>
      )}

      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="Import a streams report" description="Upload the CSV your distributor sends with each statement.">
        <ImportPanel onImported={(r) => { if (r.imported) load() }} />
      </Modal>
    </>
  )
}
