import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, CheckCircle2, Circle, Disc3, GraduationCap, ListTodo, Plus, X } from 'lucide-react'
import { Badge, Button, Card, EmptyState, IconButton, Meter, ProgressBar, Skeleton, StatusChip, useToast } from '../../../components/index.js'
import { api, fileUrl } from '../../../lib/api.js'
import { AGENT_FALLBACK, agentIcon, sourceLabel } from '../agents/agentMeta.js'
import { startThread } from '../agents/startThread.js'

/* ---------- cover thumbnail (signed URL, fetched lazily) ---------- */
export function CoverThumb({ fileId, title, size = 56 }) {
  const [url, setUrl] = useState(null)
  useEffect(() => {
    let alive = true
    if (fileId) fileUrl(fileId, 'preview').then((u) => alive && setUrl(u)).catch(() => {})
    return () => { alive = false }
  }, [fileId])
  return (
    <span className="cover" style={{ width: size, height: size }} aria-hidden="true">
      {url ? <motion.img src={url} alt="" initial={{ opacity: 0 }} animate={{ opacity: 1 }} /> : <span className="cover__ph"><Disc3 /></span>}
      <span className="sr-only">{title}</span>
    </span>
  )
}

const fmtDate = (d) => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'No date yet')

/* ---------- pipeline ---------- */
const LANES = [
  { id: 'draft', title: 'Drafts', match: (s) => ['draft', 'changes_requested', 'rejected'].includes(s), hint: 'Finish the details and submit.' },
  { id: 'review', title: 'In review', match: (s) => s === 'in_review', hint: 'CMG checks every release before stores.' },
  { id: 'live', title: 'Out in the world', match: (s) => ['approved', 'delivered', 'live'].includes(s), hint: 'Delivered or live on stores.' },
]

export function Pipeline({ releases }) {
  if (!releases) return <Card title="Release pipeline"><div className="pipe">{LANES.map((l) => <div key={l.id} className="pipe__lane"><Skeleton h={18} w={90} /><Skeleton h={72} r={16} /><Skeleton h={72} r={16} /></div>)}</div></Card>
  if (releases.length === 0) {
    return (
      <Card title="Release pipeline">
        <EmptyState
          icon={<Disc3 />}
          title="Your first release starts here"
          description="Upload a WAV, add cover art and tell us how AI was used. The Release Agent can check everything before you submit."
          action={<Button icon={<Plus />} to="/app/releases/new">Create a release</Button>}
        />
      </Card>
    )
  }
  return (
    <Card title="Release pipeline" actions={<Link to="/app/releases" className="ui-link ui-small">All releases</Link>}>
      <div className="pipe">
        {LANES.map((lane) => {
          const rows = releases.filter((r) => lane.match(r.status))
          return (
            <section key={lane.id} className={`pipe__lane pipe__lane--${lane.id}`} aria-label={lane.title}>
              <header className="pipe__head"><span>{lane.title}</span><Badge>{rows.length}</Badge></header>
              {rows.length === 0 && <p className="pipe__hint">{lane.hint}</p>}
              <AnimatePresence initial={false}>
                {rows.slice(0, 4).map((r, i) => (
                  <motion.div key={r.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                    <Link to={['draft', 'changes_requested'].includes(r.status) ? `/app/releases/${r.id}/edit` : `/app/releases/${r.id}`} className="pipe__card">
                      <CoverThumb fileId={r.coverFileId} title={r.title} size={48} />
                      <span className="pipe__text">
                        <strong>{r.title || 'Untitled release'}</strong>
                        <span>{r.type?.toUpperCase()} · {fmtDate(r.releaseDate)}</span>
                      </span>
                      <StatusChip status={r.status} />
                    </Link>
                  </motion.div>
                ))}
              </AnimatePresence>
              {rows.length > 4 && <Link className="ui-link ui-small" to="/app/releases">+{rows.length - 4} more</Link>}
            </section>
          )
        })}
      </div>
    </Card>
  )
}

/* ---------- tasks ---------- */
export function Tasks({ tasks, setTasks }) {
  const toast = useToast()
  const [showDone, setShowDone] = useState(false)
  const toggle = async (t) => {
    const status = t.status === 'done' ? 'todo' : 'done'
    setTasks((xs) => xs.map((x) => (x.id === t.id ? { ...x, status } : x)))
    try {
      await api.patch(`/api/tasks/${t.id}`, { status })
    } catch (err) {
      setTasks((xs) => xs.map((x) => (x.id === t.id ? t : x)))
      toast.error(err)
    }
  }
  const today = new Date().toISOString().slice(0, 10)
  const open = tasks?.filter((t) => t.status === 'todo') ?? []
  const done = tasks?.filter((t) => t.status === 'done') ?? []
  const list = showDone ? [...open, ...done] : open
  return (
    <Card
      title="Your plan"
      subtitle={tasks ? `${open.length} open${done.length ? ` · ${done.length} done` : ''}` : undefined}
      actions={done.length > 0 ? <button type="button" className="ui-link ui-small home-linkbtn" onClick={() => setShowDone((v) => !v)}>{showDone ? 'Hide done' : 'Show done'}</button> : null}
    >
      {!tasks && <div className="ui-stack" style={{ '--gap': '10px' }}>{[0, 1, 2].map((i) => <Skeleton key={i} h={44} r={12} />)}</div>}
      {tasks && list.length === 0 && (
        <EmptyState
          icon={<ListTodo />}
          title={done.length ? 'All caught up' : 'No tasks yet'}
          description="Ask the Campaign Agent to plan your release, or the Career Coach for a 90-day plan. Their steps land here."
        />
      )}
      <ul className="tasks">
        <AnimatePresence initial={false}>
          {list.slice(0, 10).map((t) => {
            const label = sourceLabel(t.source)
            const overdue = t.status === 'todo' && t.dueDate && t.dueDate < today
            return (
              <motion.li key={t.id} layout initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }} className={`task ${t.status === 'done' ? 'is-done' : ''}`}>
                <button type="button" className="task__check" aria-pressed={t.status === 'done'} aria-label={t.status === 'done' ? `Mark “${t.title}” not done` : `Mark “${t.title}” done`} onClick={() => toggle(t)}>
                  <AnimatePresence mode="wait" initial={false}>
                    {t.status === 'done'
                      ? <motion.span key="d" initial={{ scale: 0.4, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0.4 }}><CheckCircle2 /></motion.span>
                      : <motion.span key="o" initial={{ scale: 0.6 }} animate={{ scale: 1 }} exit={{ scale: 0.6 }}><Circle /></motion.span>}
                  </AnimatePresence>
                </button>
                <div className="task__text">
                  <span className="task__title">{t.title}</span>
                  {t.detail && <span className="task__detail">{t.detail}</span>}
                </div>
                <div className="task__meta">
                  {label && <Badge tone="primary">{label}</Badge>}
                  {t.dueDate && <span className={`task__due ${overdue ? 'is-late' : ''}`}>{fmtDate(t.dueDate).replace(/, \d{4}$/, '')}</span>}
                </div>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>
    </Card>
  )
}

/* ---------- talk to an agent ---------- */
export function AgentQuickStart({ agents, aiEnabled }) {
  const nav = useNavigate()
  const toast = useToast()
  const [busy, setBusy] = useState(null)
  const list = agents ?? Object.values(AGENT_FALLBACK)
  const go = async (a) => {
    setBusy(a.id)
    try {
      await startThread(nav, a.id, { prompt: aiEnabled ? a.starters?.[0] : undefined })
    } catch (err) {
      toast.error(err)
      setBusy(null)
    }
  }
  return (
    <Card title="Talk to an agent" subtitle={aiEnabled ? 'They work on your catalog, with your approval.' : 'AI isn’t configured on this server yet.'} actions={<Link to="/app/agents" className="ui-link ui-small">All agents</Link>}>
      <div className="ui-stack" style={{ '--gap': '8px' }}>
        {list.map((a) => {
          const Icon = agentIcon(a.icon)
          return (
            <motion.button key={a.id} type="button" className="quick" whileHover={{ x: 3 }} whileTap={{ scale: 0.99 }} onClick={() => go(a)} disabled={Boolean(busy)}>
              <span className={`agent-dot agent-dot--${a.color}`} aria-hidden="true"><Icon /></span>
              <span className="quick__text">
                <strong>{a.name}</strong>
                <span>{a.starters?.[0] ? `“${a.starters[0]}”` : a.tagline}</span>
              </span>
              {busy === a.id ? <span className="ui-btn__spinner" aria-hidden="true" /> : <ArrowRight aria-hidden="true" className="quick__arrow" />}
            </motion.button>
          )
        })}
      </div>
    </Card>
  )
}

/* ---------- academy ---------- */
export function AcademyCard({ academy }) {
  if (!academy) return <Card title="Academy"><Skeleton h={90} r={14} /></Card>
  const lessons = academy.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleTitle: m.title })))
  const total = lessons.length
  const done = lessons.filter((l) => l.completed).length
  const next = lessons.find((l) => !l.completed)
  const pct = total ? (done / total) * 100 : 0
  return (
    <Card className="academy-card" title="How to become an artist" subtitle={`${done} of ${total} lessons done`} actions={<GraduationCap className="academy-card__icon" aria-hidden="true" />}>
      <ProgressBar value={pct} tone={pct === 100 ? 'success' : 'primary'} label="Academy progress" />
      {next ? (
        <Link to={`/app/academy/${next.id}`} className="academy-next">
          <span className="ui-eyebrow">{done === 0 ? 'Start here' : 'Up next'} · {next.moduleTitle}</span>
          <strong>{next.title}</strong>
          <span className="academy-next__meta">{next.minutes} min read <ArrowRight aria-hidden="true" /></span>
        </Link>
      ) : (
        <p className="ui-small ui-muted" style={{ margin: '14px 0 0' }}>You finished the whole course. Keep releasing.</p>
      )}
    </Card>
  )
}

/* ---------- plan usage ---------- */
export function PlanCard({ me }) {
  const plan = me.plan
  return (
    <Card title={`${plan?.name ?? 'Free'} plan`} subtitle="Distribution is free. You keep 100% of royalties." actions={plan?.id === 'free' ? <Button size="sm" variant="lime" to="/app/boosts">Upgrade</Button> : null}>
      <div className="ui-stack" style={{ '--gap': '14px' }}>
        <Meter label="New tracks this month" used={me.usage.tracks.used} limit={me.usage.tracks.limit} />
        <Meter label="Agent messages this month" used={me.usage.agentMessages.used} limit={me.usage.agentMessages.limit} />
      </div>
    </Card>
  )
}

/* ---------- onboarding checklist ---------- */
export function Onboarding({ me, releases, firstDetail, onDismiss }) {
  const user = me.user
  const shortName = /…/.test(user.displayName || '')
  const disclosureDone = (t) => {
    const d = t.aiDisclosure || {}
    const c = d.confirmations || {}
    return Boolean(d.level && d.tools?.length && d.elements?.length && d.aiTraining && c.ownsRights && c.noUnlicensedSamples && c.notElsewhere && c.consentScans)
  }
  const steps = [
    { id: 'name', label: 'Set your display name', done: Boolean(user.displayName) && user.displayName !== 'New artist' && !shortName, to: '/app/settings' },
    { id: 'connect', label: me.hasX && me.wallets.length > 0 ? 'X and Solana wallet connected' : me.hasX ? 'Signed in with X' : 'Signed in with a Solana wallet', done: me.hasX || me.wallets.length > 0, to: '/app/settings' },
    { id: 'release', label: 'Create your first release', done: (releases?.length ?? 0) > 0, to: '/app/releases/new' },
    { id: 'cover', label: 'Upload cover art (3000×3000)', done: releases?.some((r) => r.coverFileId) ?? false, to: firstDetail ? `/app/releases/${firstDetail.id}/edit` : '/app/releases/new' },
    { id: 'ai', label: 'Finish the AI disclosure', done: Boolean(firstDetail?.tracks?.length && firstDetail.tracks.every(disclosureDone)) || (releases?.some((r) => !['draft', 'changes_requested'].includes(r.status)) ?? false), to: firstDetail ? `/app/releases/${firstDetail.id}/edit` : '/app/releases/new' },
    { id: 'submit', label: 'Submit for review', done: releases?.some((r) => !['draft', 'changes_requested'].includes(r.status)) ?? false, to: firstDetail ? `/app/releases/${firstDetail.id}/edit` : '/app/releases/new' },
  ]
  const done = steps.filter((s) => s.done).length
  if (done === steps.length) return null
  return (
    <motion.section className="onboard" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} aria-label="Getting started">
      <div className="onboard__head">
        <div>
          <span className="ui-eyebrow">Getting started · {done}/{steps.length}</span>
          <h2 className="onboard__title">Your first release, step by step</h2>
        </div>
        <div className="onboard__ring" style={{ '--p': done / steps.length }} aria-hidden="true"><span>{Math.round((done / steps.length) * 100)}%</span></div>
        <IconButton label="Hide checklist" variant="ghost" size="sm" onClick={onDismiss}><X /></IconButton>
      </div>
      <ol className="onboard__steps">
        {steps.map((s, i) => (
          <li key={s.id} className={s.done ? 'is-done' : ''}>
            <Link to={s.to}>
              <span className="onboard__num" aria-hidden="true">{s.done ? <Check /> : i + 1}</span>
              <span>{s.label}</span>
              {!s.done && <ArrowRight className="onboard__go" aria-hidden="true" />}
            </Link>
          </li>
        ))}
      </ol>
    </motion.section>
  )
}

