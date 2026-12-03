import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { BarChart3, Table2, TrendingDown, TrendingUp } from 'lucide-react'
import { Button, Card, EmptyState, Select, Skeleton } from '../../../components/index.js'
import { api } from '../../../lib/api.js'

const RANGES = [
  { value: '7', label: 'Last 7 Days' },
  { value: '30', label: 'Last 30 Days' },
  { value: '90', label: 'Last 90 Days' },
  { value: '365', label: 'Last 12 Months' },
]
const compact = (n) => (Math.abs(n) >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M` : Math.abs(n) >= 1e3 ? `${(n / 1e3).toFixed(1).replace(/\.0$/, '')}K` : String(Math.round(n)))
const money = (n) => n.toLocaleString(undefined, { style: 'currency', currency: 'USD', minimumFractionDigits: n < 10 ? 2 : 0, maximumFractionDigits: 2 })
const dayLabel = (iso, long) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, long ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' })

// Clean axis: a 1/2/5×10ⁿ step and as many ticks as needed to cover the max.
function niceTicks(v) {
  const raw = Math.max(v, 4) / 4
  const p = 10 ** Math.floor(Math.log10(raw))
  const n = raw / p
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p
  const count = Math.max(1, Math.ceil(v / step))
  return Array.from({ length: count + 1 }, (_, i) => i * step)
}

// Fill the range with zero days so the line is continuous and honest about quiet days. Reports lag,
// so the range ends on the latest reported day instead of plunging to zero for days not reported yet.
function fillDays(series, days) {
  const map = new Map(series.map((s) => [s.day.slice(0, 10), s]))
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const last = series.length ? series[series.length - 1].day.slice(0, 10) : null
  const end = last ? new Date(`${last}T12:00:00`) : new Date()
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  d.setDate(d.getDate() - (days - 1)) // same window the API uses
  const out = []
  for (; iso(d) <= iso(end); d.setDate(d.getDate() + 1)) {
    const hit = map.get(iso(d))
    out.push({ day: iso(d), streams: hit?.streams ?? 0, revenue: hit?.revenue ?? 0 })
  }
  return out
}

// Single-series area chart: 2px line, ~10% wash, hairline grid, crosshair + tooltip, keyboard stepping.
export function AreaChart({ data, height = 280, loading }) {
  const wrap = useRef(null)
  const [w, setW] = useState(720)
  const [hover, setHover] = useState(null)
  useEffect(() => {
    const el = wrap.current
    if (!el) return undefined
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const pad = { l: 40, r: 12, t: 12, b: 28 }
  const iw = w - pad.l - pad.r
  const ih = height - pad.t - pad.b
  const ticks = niceTicks(Math.max(0, ...data.map((d) => d.streams)))
  const max = ticks[ticks.length - 1]
  const x = (i) => pad.l + (data.length <= 1 ? iw / 2 : (i / (data.length - 1)) * iw)
  const y = (v) => pad.t + ih - (v / max) * ih
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.streams).toFixed(1)}`).join('')
  const area = `${line}L${x(data.length - 1).toFixed(1)},${pad.t + ih}L${x(0).toFixed(1)},${pad.t + ih}Z`
  const xEvery = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor(iw / 80))))
  const pick = (clientX) => {
    const r = wrap.current.getBoundingClientRect()
    const rel = (clientX - r.left - pad.l) / iw
    setHover(Math.max(0, Math.min(data.length - 1, Math.round(rel * (data.length - 1)))))
  }
  const h = hover != null ? data[hover] : null
  return (
    <div className={`chart${loading ? ' chart--loading' : ''}`} ref={wrap}>
      <svg
        viewBox={`0 0 ${w} ${height}`}
        style={{ height }}
        role="img"
        aria-label={`Daily streams, ${data.length} days`}
        tabIndex={0}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerLeave={() => setHover(null)}
        onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') setHover((v) => Math.min(data.length - 1, (v ?? -1) + 1))
          if (e.key === 'ArrowLeft') setHover((v) => Math.max(0, (v ?? data.length) - 1))
        }}
      >
        <g className="chart__grid">
          {ticks.map((t) => <line key={t} x1={pad.l} x2={w - pad.r} y1={Math.round(y(t)) + 0.5} y2={Math.round(y(t)) + 0.5} />)}
        </g>
        <g className="chart__axis">
          {ticks.map((t) => <text key={t} x={pad.l - 8} y={y(t) + 4} textAnchor="end">{compact(t)}</text>)}
          {data.map((d, i) => (i % xEvery === 0 || i === data.length - 1) && (i === data.length - 1 || data.length - 1 - i >= xEvery * 0.6) ? (
            <text key={d.day} x={x(i)} y={height - 6} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}>{dayLabel(d.day)}</text>
          ) : null)}
        </g>
        <motion.path className="chart__area" d={area} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.3 }} />
        <motion.path className="chart__line" d={line} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }} />
        {h && (
          <g>
            <line className="chart__cross" x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} />
            <circle className="chart__dot" cx={x(hover)} cy={y(h.streams)} r={5} />
          </g>
        )}
      </svg>
      {h && (
        <div className="chart__tip" style={{ left: Math.min(Math.max(x(hover), 80), w - 80), top: y(h.streams) }}>
          <b>{h.streams.toLocaleString()}</b>
          <span className="ui-muted"><span className="chart__tip-key" />Streams · {dayLabel(h.day, true)}</span>
          {h.revenue > 0 && <div className="ui-faint" style={{ marginTop: 2 }}>{money(h.revenue)} revenue</div>}
        </div>
      )}
    </div>
  )
}

function StatTile({ label, value, delta, note }) {
  const up = delta != null && delta >= 0
  return (
    <Card>
      <div className="stat-tile__label">{label}</div>
      <div className="stat-tile__value">{value}</div>
      {delta != null ? (
        <div className={`stat-tile__delta ${up ? 'stat-tile__delta--up' : 'stat-tile__delta--down'}`}>
          {up ? <TrendingUp size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> : <TrendingDown size={14} style={{ display: 'inline', verticalAlign: '-2px' }} />}
          {' '}{up ? '+' : ''}{delta.toFixed(1)}% vs previous period
        </div>
      ) : (
        <div className="stat-tile__delta">{note}</div>
      )}
    </Card>
  )
}

export default function AnalyticsTab({ releaseId }) {
  const [days, setDays] = useState('30')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [table, setTable] = useState(false)

  useEffect(() => {
    let live = true
    setLoading(true)
    api.get(`/api/analytics?releaseId=${releaseId}&days=${days}`)
      .then((d) => live && (setData(d), setError(null)))
      .catch((e) => live && setError(e))
      .finally(() => live && setLoading(false))
    return () => { live = false }
  }, [releaseId, days])

  const filled = useMemo(() => (data ? fillDays(data.series, Number(days)) : []), [data, days])

  if (error) return <Card><EmptyState icon={<BarChart3 />} title="Analytics unavailable" description={error.message} /></Card>
  if (!data) return <div className="an-grid"><Card><Skeleton h={320} /></Card><div className="an-tiles"><Card><Skeleton h={90} /></Card><Card><Skeleton h={90} /></Card></div></div>

  const filters = (
    <div className="ui-row" style={{ marginBottom: 20, justifyContent: 'flex-end' }}>
      <div style={{ width: 200 }}><Select aria-label="Date range" value={days} options={RANGES} onChange={(e) => setDays(e.target.value)} /></div>
    </div>
  )

  if (!data.hasData) {
    return (
      <>
        {filters}
        <Card>
          <EmptyState
            icon={<BarChart3 />}
            title="No stream data for this release yet"
            description="Streams arrive in your distributor's monthly reports. Import your distributor report in Analytics and this tab fills in automatically: nothing here is estimated or simulated."
            action={<Button to="/app/analytics">Import a report</Button>}
          />
        </Card>
      </>
    )
  }

  const top = data.platforms[0]
  return (
    <>
      {filters}
      <div className="an-grid">
        <Card
          title="Streams"
          subtitle={`${RANGES.find((r) => r.value === days)?.label}`}
          actions={<Button size="sm" variant="ghost" icon={<Table2 size={15} />} aria-pressed={table} onClick={() => setTable((t) => !t)}>{table ? 'Chart' : 'Table'}</Button>}
        >
          <div className="stat-tile__value" style={{ marginTop: 0, fontSize: 48 }}>{data.totals.streams.toLocaleString()}</div>
          {data.totals.changePct != null && (
            <div className={`stat-tile__delta ${data.totals.changePct >= 0 ? 'stat-tile__delta--up' : 'stat-tile__delta--down'}`} style={{ marginBottom: 18 }}>
              {data.totals.changePct >= 0 ? '+' : ''}{data.totals.changePct.toFixed(1)}% than the previous {days} days
            </div>
          )}
          {table ? (
            <div className="ui-table-wrap" style={{ maxHeight: 320, overflowY: 'auto' }}>
              <table className="ui-table">
                <thead><tr><th>Date</th><th style={{ textAlign: 'right' }}>Streams</th><th style={{ textAlign: 'right' }}>Revenue</th></tr></thead>
                <tbody>
                  {[...filled].reverse().filter((d) => d.streams || d.revenue).map((d) => (
                    <tr key={d.day}><td>{dayLabel(d.day, true)}</td><td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{d.streams.toLocaleString()}</td><td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{money(d.revenue)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <AreaChart data={filled} loading={loading} />
          )}
        </Card>
        <div className="an-tiles">
          <StatTile label="Revenue" value={money(data.totals.revenue)} note="From imported statements" />
          <StatTile label="Top store" value={top ? top.platform : '–'} note={top ? `${top.streams.toLocaleString()} streams` : ''} />
          <Card>
            <div className="stat-tile__label" style={{ marginBottom: 14 }}>Streams by store</div>
            <div className="bar-list">
              {data.platforms.slice(0, 6).map((p) => (
                <div key={p.platform} className="bar-list__row">
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.platform}</span>
                  <div className="bar-list__track"><motion.div className="bar-list__fill" initial={{ width: 0 }} animate={{ width: `${(p.streams / (top?.streams || 1)) * 100}%` }} transition={{ duration: 0.8 }} /></div>
                  <span className="bar-list__val">{compact(p.streams)}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}
