import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, ArrowRight, Bot, Lightbulb, RefreshCw, Rocket, ShieldCheck, Sparkles, Wand2, XCircle, Zap } from 'lucide-react'
import { Badge, Button, Callout, Card, Explicit, Segmented, useToast } from '../../../../components/index.js'
import { api } from '../../../../lib/api.js'
import { useSession } from '../../../../lib/session.jsx'
import { CoverArt, ScoreRing, TYPE_LABEL, artistLine, fmtClock, fmtDate, fmtDuration } from '../shared.jsx'

const toCamel = (s) => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase())
const ICON = { error: XCircle, warning: AlertTriangle, tip: Lightbulb }
const LEVEL_LABEL = { fully_generated: 'Fully AI', ai_assisted: 'AI-assisted', human_with_ai_tools: 'Human + AI tools' }

// Resolve a lint path with a scalar fix into a patch the editor can apply.
function fixTarget(issue) {
  if (issue.fix === undefined || issue.fix === null) return null
  const m = /^release\.([a-z_]+)$/.exec(issue.path)
  if (m) return { kind: 'release', patch: { [toCamel(m[1])]: issue.fix } }
  const t = /^track:([0-9a-f-]{36})\.([a-z_]+)$/.exec(issue.path)
  if (t) return { kind: 'track', id: t[1], patch: { [toCamel(t[2])]: issue.fix } }
  return null
}

function Celebrate({ title }) {
  const bits = useMemo(() => Array.from({ length: 36 }, (_, i) => ({
    x: (Math.random() - 0.5) * 900,
    y: (Math.random() - 0.8) * 700,
    r: Math.random() * 540 - 270,
    c: ['var(--red)', 'var(--lime)', 'var(--primary)', 'var(--ink)', '#f5b72f'][i % 5],
    d: Math.random() * 0.25,
  })), [])
  return (
    <motion.div className="celebrate" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      {bits.map((b, i) => (
        <motion.span
          key={i}
          className="confetti"
          style={{ background: b.c }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
          animate={{ x: b.x, y: [0, b.y, b.y + 500], rotate: b.r, opacity: [1, 1, 0] }}
          transition={{ duration: 1.8, delay: b.d, ease: 'easeOut' }}
          aria-hidden="true"
        />
      ))}
      <motion.div className="celebrate__card" role="status" initial={{ scale: 0.7, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 18 }}>
        <motion.div initial={{ rotate: -30, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ delay: 0.15, type: 'spring' }} style={{ display: 'inline-grid', placeItems: 'center', width: 64, height: 64, borderRadius: 20, background: 'var(--lime)', color: 'var(--ink)', marginBottom: 16 }}>
          <Rocket size={30} />
        </motion.div>
        <h2 className="ui-h2">Submitted for review</h2>
        <p className="ui-muted" style={{ margin: '10px 0 0', lineHeight: 1.55 }}>"{title}" is in the queue. Our compliance agent pre-checks it and a person makes the final call, usually within 3–5 days.</p>
      </motion.div>
    </motion.div>
  )
}

export default function ReviewStep({ ed, options, locked, onGoTo }) {
  const { release: r, report, validate, updateRelease, updateTrack, flush, setReport } = ed
  const nav = useNavigate()
  const toast = useToast()
  const { refresh } = useSession()
  const [filter, setFilter] = useState('error')
  const [submitting, setSubmitting] = useState(false)
  const [celebrate, setCelebrate] = useState(false)
  const [boosts, setBoosts] = useState(null)
  const [buying, setBuying] = useState(null)
  const [askBusy, setAskBusy] = useState(false)

  useEffect(() => {
    flush().then(validate)
    api.get('/api/boosts').then(setBoosts).catch(() => {})
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const issues = report?.issues ?? []
  const counts = { error: report?.errors ?? 0, warning: report?.warnings ?? 0, tip: issues.filter((i) => i.level === 'tip').length }
  const shown = issues.filter((i) => i.level === filter)
  const platformNames = (options?.platforms ?? []).filter((p) => r.platforms?.includes(p.id)).map((p) => p.name)
  const totalMs = r.tracks.reduce((n, t) => n + (t.durationMs || 0), 0)

  const applyFix = (issue) => {
    const t = fixTarget(issue)
    if (!t) return
    if (t.kind === 'release') updateRelease(t.patch, { now: true })
    else updateTrack(t.id, t.patch, { now: true })
    toast.success('Fix applied')
  }

  const askAgent = async () => {
    setAskBusy(true)
    try {
      await flush()
      const { thread } = await api.post('/api/agents/threads', { agent: 'release', releaseId: r.id })
      nav(`/app/agents/${thread.id}?prompt=${encodeURIComponent('Check my release and fix what you can')}`)
    } catch (err) {
      toast.error(err)
      setAskBusy(false)
    }
  }

  const buy = async (boostId) => {
    setBuying(boostId)
    try {
      await api.post('/api/boosts/purchase', { boostId, releaseId: r.id })
      const name = boosts?.boosts?.find((b) => b.id === boostId)?.name ?? 'Boost'
      toast.success(`${name} added`, { body: boostId === 'fast-track' ? 'Your release will be reviewed first.' : 'Check Boosts for the result in a minute.' })
      refresh()
      api.get('/api/boosts').then(setBoosts).catch(() => {})
      if (boostId === 'fast-track') ed.setLocal((cur) => ({ ...cur, fastTrack: true }))
    } catch (err) {
      if (err.status === 402) toast.error('Not enough credits', { body: 'Top up credits on the Boosts page.' })
      else toast.error(err)
    } finally {
      setBuying(null)
    }
  }

  const submit = async () => {
    setSubmitting(true)
    try {
      await flush()
      await api.post(`/api/releases/${r.id}/submit`)
      setCelebrate(true)
      refresh()
      setTimeout(() => nav(`/app/releases/${r.id}`), 2400)
    } catch (err) {
      if (err.status === 422 && err.data?.report) {
        setReport(err.data.report)
        setFilter('error')
        toast.error(err.message)
      } else if (err.status === 429) {
        toast.error('Monthly limit reached', { body: err.message })
      } else {
        toast.error(err)
      }
      setSubmitting(false)
    }
  }

  const nudges = (boosts?.boosts ?? []).filter((b) => ['clearance-scan', 'fast-track'].includes(b.id))

  return (
    <div className="ui-stack" style={{ '--gap': '24px' }}>
      <Card>
        <div className="rev-top">
          <ScoreRing value={report?.score ?? 0} label={report?.ready ? 'ready' : 'readiness'} />
          <div className="ui-stack" style={{ '--gap': '12px' }}>
            <h2 className="ui-h2">{!report ? 'Checking your release…' : report.ready ? 'Everything checks out. Ready to submit.' : `${counts.error} thing${counts.error === 1 ? '' : 's'} to fix before you can submit`}</h2>
            <p className="ui-muted" style={{ margin: 0, lineHeight: 1.55 }}>
              We check store style rules, file specs, your AI disclosure and rights confirmations. After you submit, an AI compliance reviewer pre-screens it and a person approves it.
            </p>
            <div className="ui-row">
              <Button size="lg" icon={<Rocket size={18} />} disabled={!report?.ready || locked} loading={submitting} onClick={submit}>Submit release</Button>
              <Button variant="ghost" icon={<RefreshCw size={16} />} onClick={() => flush().then(validate)}>Re-check</Button>
              {r.fastTrack && <Badge tone="lime" icon={<Zap size={12} />}>Fast-track on</Badge>}
            </div>
          </div>
        </div>
      </Card>

      {issues.length > 0 && (
        <Card
          title="What to fix"
          actions={
            <Segmented
              aria-label="Issue type"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'error', label: `Errors ${counts.error}` },
                { value: 'warning', label: `Warnings ${counts.warning}` },
                { value: 'tip', label: `Tips ${counts.tip}` },
              ]}
            />
          }
        >
          {shown.length === 0 ? (
            <p className="ui-muted" style={{ margin: 0 }}>{filter === 'error' ? 'No errors. Nice.' : 'Nothing here.'}</p>
          ) : (
            <ul className="issue-list">
              <AnimatePresence initial={false}>
                {shown.map((i, n) => {
                  const Icon = ICON[i.level]
                  const fix = fixTarget(i)
                  return (
                    <motion.li key={`${i.path}-${i.message}`} layout className={`issue issue--${i.level}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: n * 0.03 } }} exit={{ opacity: 0, x: 20 }}>
                      <Icon aria-hidden="true" />
                      <div className="issue__msg">{i.message}{fix && <div className="ui-tiny ui-faint" style={{ marginTop: 4 }}>Suggested: "{String(i.fix)}"</div>}</div>
                      <div className="issue__actions">
                        {fix && !locked && <Button size="sm" variant="soft" icon={<Wand2 size={14} />} onClick={() => applyFix(i)}>Apply fix</Button>}
                        <Button size="sm" variant="ghost" iconRight={<ArrowRight size={14} />} onClick={() => onGoTo(i.path)}>Go to field</Button>
                      </div>
                    </motion.li>
                  )
                })}
              </AnimatePresence>
            </ul>
          )}
        </Card>
      )}

      <div className="rev-cards">
        <Card className="agent-card">
          <div className="ui-stack" style={{ '--gap': '14px' }}>
            <div className="ui-row"><span className="ai-card__badge" style={{ background: 'var(--lime)', color: 'var(--ink)' }}><Bot size={20} /></span><h3 className="ui-h3">Let the Release Agent fix it</h3></div>
            <p className="ui-muted" style={{ margin: 0, lineHeight: 1.55 }}>It reads this release, fixes safe metadata (casing, versions, genres, preview, dates), fills your AI disclosure from what you tell it, and lists what only you can do. It never ticks your rights confirmations or submits without your approval.</p>
            <div><Button variant="lime" icon={<Sparkles size={16} />} loading={askBusy} onClick={askAgent}>Ask the Release Agent</Button></div>
          </div>
        </Card>
        <Card title="Boost this release" subtitle={boosts ? `You have ${boosts.credits} credit${boosts.credits === 1 ? '' : 's'}` : 'Optional extras, paid in credits'}>
          {nudges.map((b) => (
            <div key={b.id} className="boost-row">
              <span className="boost-row__icon">{b.id === 'fast-track' ? <Zap /> : <ShieldCheck />}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{b.name} <Badge tone="primary">{b.price} cr</Badge></div>
                <div className="ui-small ui-muted">{b.blurb}</div>
              </div>
              <Button size="sm" variant="secondary" loading={buying === b.id} disabled={locked || (b.id === 'fast-track' && r.fastTrack)} onClick={() => buy(b.id)}>
                {b.id === 'fast-track' && r.fastTrack ? 'Added' : 'Add'}
              </Button>
            </div>
          ))}
          {!nudges.length && <p className="ui-muted ui-small" style={{ margin: 0 }}>Boosts load here.</p>}
          <div style={{ marginTop: 10 }}><Button variant="ghost" size="sm" to="/app/boosts" iconRight={<ArrowRight size={14} />}>All boosts & credits</Button></div>
        </Card>
      </div>

      <Card title="Summary">
        <div className="rev-summary">
          <CoverArt fileId={r.coverFileId} size={120} />
          <div className="ui-stack" style={{ '--gap': '18px' }}>
            <dl className="ui-kv">
              <div><dt>Release</dt><dd>{r.title || 'Untitled'}{r.titleVersion ? ` (${r.titleVersion})` : ''}</dd></div>
              <div><dt>Artist</dt><dd>{artistLine(r.artists)}</dd></div>
              <div><dt>Type</dt><dd>{TYPE_LABEL[r.type]} · {r.tracks.length} track{r.tracks.length === 1 ? '' : 's'} · {fmtDuration(totalMs)}</dd></div>
              <div><dt>Genre</dt><dd>{[r.primaryGenre, r.secondaryGenre].filter(Boolean).join(' / ') || '–'}</dd></div>
              <div><dt>Release date</dt><dd>{fmtDate(r.releaseDate)}</dd></div>
              <div><dt>Label</dt><dd>{r.independent ? `${r.artists?.[0]?.name ?? '–'} (independent)` : r.labelName || '–'}</dd></div>
              <div><dt>© / ℗</dt><dd>© {r.cLineYear} {r.cLine}<br />℗ {r.pLineYear} {r.pLine}</dd></div>
              <div><dt>Stores</dt><dd>{platformNames.length} selected</dd></div>
            </dl>
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead><tr><th>#</th><th>Track</th><th>Length</th><th>AI</th><th>Preview</th></tr></thead>
                <tbody>
                  {r.tracks.map((t, i) => (
                    <tr key={t.id}>
                      <td className="ui-faint">{i + 1}</td>
                      <td><div style={{ fontWeight: 600, display: 'flex', gap: 6, alignItems: 'center' }}>{t.title || 'Untitled'}{t.explicit && <Explicit />}</div><div className="ui-tiny ui-faint">{artistLine(t.artists)}</div></td>
                      <td>{t.durationMs ? fmtClock(t.durationMs / 1000) : '–'}</td>
                      <td>{t.aiDisclosure?.level ? <Badge tone="primary">{LEVEL_LABEL[t.aiDisclosure.level]}</Badge> : <Badge tone="danger">Missing</Badge>}</td>
                      <td>{fmtClock(t.previewStart)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {r.reviewNote && <Callout tone="warning" title="Note from review:">{r.reviewNote}</Callout>}
          </div>
        </div>
      </Card>
      <AnimatePresence>{celebrate && <Celebrate title={r.title} />}</AnimatePresence>
    </div>
  )
}
