import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'

// Hand-built SVG charts following the dataviz method: one series per chart (no dual axes),
// 2px line + ~10% area wash, hairline solid grid, crosshair + tooltip on hover and keyboard,
// text in text tokens (never the series color), and a table view so nothing is hover-gated.

function useWidth() {
  const ref = useRef(null)
  const [w, setW] = useState(640)
  useEffect(() => {
    if (!ref.current) return undefined
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.floor(e.contentRect.width))))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

export function niceTicks(max, count = 4) {
  if (!max || max <= 0) return [0, 1]
  const raw = max / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const top = Math.ceil(max / step) * step
  const ticks = []
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(+v.toFixed(10))
  return ticks
}

export const compact = (v) => {
  const a = Math.abs(v)
  if (a >= 1e6) return `${(v / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, '')}M`
  if (a >= 1e3) return `${(v / 1e3).toFixed(a >= 1e4 ? 0 : 1).replace(/\.0$/, '')}K`
  return String(Math.round(v * 100) / 100)
}
const dayLabel = (d, opts = { month: 'short', day: 'numeric' }) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, opts)

// data: [{ x: 'YYYY-MM-DD', y: number }], dense & sorted.
export function TimeChart({ data, label, format = compact, tickFormat = compact, kind = 'area', height = 260 }) {
  const [wrap, width] = useWidth()
  const reduce = useReducedMotion()
  const gid = useId().replace(/:/g, '')
  const [hover, setHover] = useState(null)
  const pad = { top: 16, right: 16, bottom: 30, left: 44 }
  const w = width
  const h = height
  const iw = w - pad.left - pad.right
  const ih = h - pad.top - pad.bottom
  const max = Math.max(0, ...data.map((d) => d.y))
  const ticks = niceTicks(max)
  const top = ticks[ticks.length - 1] || 1
  const x = (i) => pad.left + (data.length <= 1 ? iw / 2 : (i / (data.length - 1)) * iw)
  const y = (v) => pad.top + ih - (v / top) * ih
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.y).toFixed(1)}`).join('')
  const area = data.length ? `${line}L${x(data.length - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z` : ''
  const xTickCount = Math.max(2, Math.min(7, Math.floor(iw / 90)))
  const xTicks = data.length > 1 ? Array.from({ length: xTickCount }, (_, k) => Math.round((k / (xTickCount - 1)) * (data.length - 1))) : [0]

  const pick = (clientX) => {
    const r = wrap.current?.getBoundingClientRect()
    if (!r || !data.length) return
    const rel = clientX - r.left - pad.left
    setHover(Math.max(0, Math.min(data.length - 1, Math.round((rel / iw) * (data.length - 1)))))
  }
  const onKey = (e) => {
    if (!data.length) return
    if (e.key === 'ArrowRight') setHover((i) => Math.min(data.length - 1, (i ?? -1) + 1))
    else if (e.key === 'ArrowLeft') setHover((i) => Math.max(0, (i ?? data.length) - 1))
    else if (e.key === 'Home') setHover(0)
    else if (e.key === 'End') setHover(data.length - 1)
    else return
    e.preventDefault()
  }
  const hv = hover != null ? data[hover] : null
  const last = data[data.length - 1]

  return (
    <div className="viz-root viz-chart" ref={wrap}>
      <svg
        width={w}
        height={h}
        role="img"
        aria-label={`${label}, ${data.length} days. Use arrow keys to read values.`}
        tabIndex={0}
        onPointerMove={(e) => pick(e.clientX)}
        onPointerLeave={() => setHover(null)}
        onFocus={() => setHover((i) => i ?? data.length - 1)}
        onBlur={() => setHover(null)}
        onKeyDown={onKey}
      >
        <defs>
          <linearGradient id={`g${gid}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--viz-series)" stopOpacity="0.14" />
            <stop offset="1" stopColor="var(--viz-series)" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.left} x2={w - pad.right} y1={y(t)} y2={y(t)} className="viz-grid" />
            <text x={pad.left - 8} y={y(t)} className="viz-tick" textAnchor="end" dominantBaseline="middle">{tickFormat(t)}</text>
          </g>
        ))}
        {xTicks.map((i) => (
          <text key={i} x={x(i)} y={h - 8} className="viz-tick" textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}>{data[i] && dayLabel(data[i].x)}</text>
        ))}
        {kind === 'area' && <motion.path d={area} fill={`url(#g${gid})`} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }} />}
        <motion.path
          d={line}
          className="viz-line"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
        />
        {last && hover == null && <circle cx={x(data.length - 1)} cy={y(last.y)} r={4} className="viz-dot" />}
        {hv && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + ih} className="viz-cross" />
            <circle cx={x(hover)} cy={y(hv.y)} r={5} className="viz-dot" />
          </g>
        )}
      </svg>
      {hv && (
        <div
          className="viz-tip"
          role="status"
          style={{ left: Math.min(Math.max(x(hover), 70), w - 70), top: Math.max(0, y(hv.y) - 64) }}
        >
          <strong>{format(hv.y)}</strong>
          <span><i className="viz-key" /> {label} · {dayLabel(hv.x, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
        </div>
      )}
    </div>
  )
}

// Horizontal bars, one hue (magnitude). rows: [{ label, value }]
export function BarList({ rows, format = compact, label }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  const reduce = useReducedMotion()
  const [hover, setHover] = useState(null)
  return (
    <ul className="viz-root viz-bars" aria-label={label}>
      {rows.map((r, i) => (
        <li
          key={r.label}
          tabIndex={0}
          onPointerEnter={() => setHover(i)}
          onPointerLeave={() => setHover(null)}
          onFocus={() => setHover(i)}
          onBlur={() => setHover(null)}
          className={hover === i ? 'is-hover' : ''}
          aria-label={`${r.label}: ${format(r.value)}`}
        >
          <span className="viz-bars__label">{r.label}</span>
          <span className="viz-bars__track">
            <motion.span
              className="viz-bars__bar"
              initial={reduce ? false : { width: 0 }}
              animate={{ width: `${Math.max(1.5, (r.value / max) * 100)}%` }}
              transition={{ duration: 0.6, delay: reduce ? 0 : i * 0.04, ease: [0.2, 0.8, 0.2, 1] }}
            />
          </span>
          <span className="viz-bars__value">{format(r.value)}</span>
        </li>
      ))}
    </ul>
  )
}

// Dense daily series between (today - days, today], zero-filled for days without rows.
export function fillDays(series, days, key) {
  const map = new Map(series.map((s) => [s.day, Number(s[key]) || 0]))
  const out = []
  const end = new Date()
  end.setHours(0, 0, 0, 0)
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(end)
    d.setDate(end.getDate() - i)
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    out.push({ x: k, y: map.get(k) ?? 0 })
  }
  return out
}

export function useTableToggle() {
  const [table, setTable] = useState(false)
  return useMemo(() => ({ table, toggle: () => setTable((t) => !t) }), [table])
}
