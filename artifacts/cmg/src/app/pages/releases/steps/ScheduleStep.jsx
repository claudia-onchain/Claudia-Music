import React, { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { AlertTriangle, CalendarCheck2, CalendarClock, Check, ChevronDown, Globe2, XCircle } from 'lucide-react'
import { Badge, Button, Field, Input, Section } from '../../../../components/index.js'
import { PlatformLogo, addDays, daysFromToday, fieldDomId, fmtDate, isoToday } from '../shared.jsx'

const LIMITED = /exclude|excluded|limit/i

function DateHint({ days }) {
  if (days == null) return null
  if (days < 7) return <div className="date-hint date-hint--bad"><XCircle aria-hidden="true" />Too soon. Stores need at least 7 days to process a release.</div>
  if (days < 21) return <div className="date-hint date-hint--warn"><AlertTriangle aria-hidden="true" />{days} days away: stores will take it, but it's too late to pitch Spotify editorial. 4 weeks is ideal.</div>
  return <div className="date-hint date-hint--ok"><CalendarCheck2 aria-hidden="true" />{days} days away: enough time for editorial pitching, a pre-save campaign and content prep.</div>
}

export default function ScheduleStep({ ed, options, locked }) {
  const { release: r, issues, updateRelease } = ed
  const [open, setOpen] = useState(null)
  const platforms = options?.platforms ?? []
  const groups = useMemo(() => {
    const g = new Map()
    for (const p of platforms) g.set(p.group, [...(g.get(p.group) ?? []), p])
    return [...g.entries()]
  }, [platforms])
  const selected = new Set(r.platforms || [])
  const setSel = (next) => updateRelease({ platforms: [...next] })
  const toggle = (id) => {
    if (locked) return
    const next = new Set(selected)
    next.has(id) ? next.delete(id) : next.add(id)
    setSel(next)
  }
  const days = daysFromToday(r.releaseDate)
  const minDate = addDays(isoToday(), 7)

  return (
    <>
      <Section title="Platforms">
        <div className="ui-row" id={fieldDomId('release.platforms')}>
          <div>
            <div style={{ fontWeight: 600 }}>{selected.size} of {platforms.length} stores selected</div>
            <div className="ui-hint">Defaults skip stores known to exclude AI music. Tap a store to see how it treats AI.</div>
          </div>
          <div className="ui-spacer" />
          {!locked && (
            <>
              <Button size="sm" variant="ghost" onClick={() => setSel(platforms.filter((p) => p.default).map((p) => p.id))}>Recommended</Button>
              <Button size="sm" variant="ghost" onClick={() => setSel(platforms.map((p) => p.id))}>All</Button>
              <Button size="sm" variant="ghost" onClick={() => setSel([])}>None</Button>
            </>
          )}
        </div>
        {issues.msg('release.platforms') && <div className="ui-error">{issues.msg('release.platforms')}</div>}
        {groups.map(([group, list]) => {
          const all = list.every((p) => selected.has(p.id))
          return (
            <div key={group} className="plat-group">
              <div className="plat-group__head">
                <span className="ui-eyebrow">{group}</span>
                {!locked && (
                  <button type="button" className="ui-link ui-small" style={{ background: 'none', border: 0 }} onClick={() => {
                    const next = new Set(selected)
                    list.forEach((p) => (all ? next.delete(p.id) : next.add(p.id)))
                    setSel(next)
                  }}>{all ? 'Deselect group' : 'Select group'}</button>
                )}
              </div>
              <div className="plat-grid">
                {list.map((p) => {
                  const on = selected.has(p.id)
                  const limited = LIMITED.test(p.aiReach)
                  return (
                    <motion.div key={p.id} layout>
                      <motion.button
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        className="plat"
                        style={{ width: '100%' }}
                        disabled={locked}
                        onClick={() => toggle(p.id)}
                        whileTap={{ scale: 0.98 }}
                      >
                        <PlatformLogo id={p.id} name={p.name} />
                        <span style={{ minWidth: 0 }}>
                          <span className="plat__name">{p.name}</span>
                          {limited && <AlertTriangle size={13} className="plat__warn" style={{ display: 'inline', marginLeft: 6, verticalAlign: '-2px' }} aria-label="Limited for AI music" />}
                          {open === p.id && <motion.div className="plat__note" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>{p.aiReach}</motion.div>}
                        </span>
                        <span className="plat__check" aria-hidden="true">{on && <Check strokeWidth={3} />}</span>
                      </motion.button>
                      <button type="button" className="ui-tiny ui-faint" style={{ background: 'none', border: 0, padding: '4px 6px', display: 'inline-flex', alignItems: 'center', gap: 4 }} aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
                        AI policy <ChevronDown size={12} style={{ transform: open === p.id ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
                      </button>
                    </motion.div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </Section>

      <Section title="Schedule">
        <div className="wiz-two">
          <Field label="Release date" required id={fieldDomId('release.release_date')} error={issues.error('release.release_date')}>
            <Input type="date" value={r.releaseDate || ''} min={minDate} disabled={locked} onChange={(e) => updateRelease({ releaseDate: e.target.value || null })} />
          </Field>
          <Field label="Pre-order start date" id={fieldDomId('release.preorder_date')} error={issues.msg('release.preorder_date')} hint="Optional. iTunes and Amazon can sell it before release day.">
            <Input type="date" value={r.preorderDate || ''} min={addDays(isoToday(), 1)} max={r.releaseDate || undefined} disabled={locked} onChange={(e) => updateRelease({ preorderDate: e.target.value || null })} />
          </Field>
        </div>
        {!locked && (
          <div className="date-quick">
            {[[14, '+2 weeks'], [28, '+4 weeks (recommended)'], [42, '+6 weeks']].map(([n, label]) => (
              <Button key={n} size="sm" variant={n === 28 ? 'soft' : 'ghost'} icon={<CalendarClock size={15} />} onClick={() => updateRelease({ releaseDate: addDays(isoToday(), n) })}>{label}</Button>
            ))}
          </div>
        )}
        <DateHint days={days} />
        {r.releaseDate && <p className="wiz-note">Your music goes live on <b>{fmtDate(r.releaseDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</b> at midnight local time in each country (stores that support it).</p>}
        <div className="ui-field">
          <span className="ui-label">Territories</span>
          <div className="ui-row" style={{ '--gap': '10px' }}><Globe2 size={18} aria-hidden="true" /> Worldwide <Badge>All 200+ territories</Badge></div>
          <div className="ui-hint">Territory restrictions are coming soon.</div>
        </div>
      </Section>
    </>
  )
}
