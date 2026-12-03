import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { AlertCircle, ArrowLeft, ArrowRight, Check, ChevronLeft, CloudOff, Lock, Music, Music2 } from 'lucide-react'
import { Button, Callout, Card, EmptyState, Skeleton, Stepper, useToast } from '../../components/index.js'
import { api } from '../../lib/api.js'
import { useReleaseEditor } from './releases/useReleaseEditor.js'
import { fieldDomId, stepForPath, useOptions } from './releases/shared.jsx'
import CoverStep from './releases/steps/CoverStep.jsx'
import InfoStep from './releases/steps/InfoStep.jsx'
import TracksStep from './releases/steps/TracksStep.jsx'
import ScheduleStep from './releases/steps/ScheduleStep.jsx'
import ReviewStep from './releases/steps/ReviewStep.jsx'
import './releases/releases.css'

const STEPS = ['Cover Art', 'Main Info', 'Create Tracks', 'Platform and Schedule', 'Review and Save']

/* ---------- "How many tracks in your release?" ---------- */
function NewReleaseChooser() {
  const nav = useNavigate()
  const toast = useToast()
  const [busy, setBusy] = useState(null)
  const create = async (multi) => {
    setBusy(multi ? 'multi' : 'one')
    try {
      const { release } = await api.post('/api/releases', { multi })
      nav(`/app/releases/${release.id}/edit`, { replace: true })
    } catch (err) {
      toast.error(err)
      setBusy(null)
    }
  }
  const choices = [
    { key: 'one', multi: false, label: 'One', hint: 'A single: 1 track (up to 3 counts as a single).', Icon: Music2 },
    { key: 'multi', multi: true, label: 'More than one', hint: 'An EP or album: add as many tracks as you need.', Icon: Music },
  ]
  return (
    <div className="rel-choose">
      <motion.div className="ui-row" style={{ '--gap': '18px', margin: '28px 0 34px' }} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <button type="button" className="page-head__back" aria-label="Back to releases" onClick={() => nav('/app/releases')}><ChevronLeft aria-hidden="true" /></button>
        <h1 className="ui-h1">How many tracks in your release?</h1>
      </motion.div>
      <Card className="rel-choose__panel" style={{ borderRadius: 'var(--radius-xl)' }}>
        <div className="rel-choose__grid">
          {choices.map(({ key, multi, label, hint, Icon }, i) => (
            <motion.button
              key={key}
              type="button"
              className="rel-choice"
              disabled={Boolean(busy)}
              onClick={() => create(multi)}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 + i * 0.1, type: 'spring', stiffness: 260, damping: 24 }}
              whileHover={{ y: -6 }}
              whileTap={{ scale: 0.97 }}
            >
              <span className="rel-choice__glow" aria-hidden="true" />
              <motion.span className="rel-choice__icon" whileHover={{ rotate: -8, scale: 1.08 }}>
                {multi && <span className="rel-choice__stack" aria-hidden="true" />}
                {busy === key ? <span className="ui-btn__spinner" /> : <Icon aria-hidden="true" />}
              </motion.span>
              {label}
              <span className="rel-choice__hint">{hint}</span>
            </motion.button>
          ))}
        </div>
      </Card>
    </div>
  )
}

function SaveIndicator({ state }) {
  const map = {
    saving: [<span key="s" className="ui-btn__spinner" style={{ width: 12, height: 12 }} />, 'Saving…'],
    saved: [<Check key="c" />, 'All changes saved'],
    error: [<CloudOff key="e" />, 'Not saved. Check the highlighted fields.'],
  }
  const v = map[state]
  return (
    <AnimatePresence mode="wait">
      {v && (
        <motion.span key={state} className={`wiz-save${state === 'error' ? ' wiz-save--error' : ''}`} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} role="status">
          {v[0]}{v[1]}
        </motion.span>
      )}
    </AnimatePresence>
  )
}

function Wizard({ id }) {
  const nav = useNavigate()
  const toast = useToast()
  const options = useOptions()
  const [params, setParams] = useSearchParams()
  const step = Math.min(4, Math.max(0, Number(params.get('step') || 0)))
  const [selectedTrack, setSelectedTrack] = useState(params.get('track'))
  const ed = useReleaseEditor(id, { onError: (err) => toast.error(err) })
  const { release, report, loadError, save, locked } = ed

  const setStep = useCallback((s, extra = {}) => {
    const next = new URLSearchParams(params)
    next.set('step', String(s))
    for (const [k, v] of Object.entries(extra)) v ? next.set(k, v) : next.delete(k)
    setParams(next, { replace: true })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [params, setParams])

  useEffect(() => {
    if (release && !selectedTrack && release.tracks[0]) setSelectedTrack(release.tracks[0].id)
  }, [release, selectedTrack])

  // Steps only show as complete once the artist has been there (or the release has real content),
  // so a fresh draft doesn't look half-finished just because defaults pass the checks.
  const [visited, setVisited] = useState(() => new Set([step]))
  const started = Boolean(release && (release.submittedAt || release.coverFileId || release.tracks.some((t) => t.audioFileId)))
  useEffect(() => setVisited((v) => (v.has(step) ? v : new Set([...v, step]))), [step])

  const goTo = useCallback((path) => {
    const s = stepForPath(path)
    const tid = /^track:([0-9a-f-]{36})/.exec(path)?.[1]
    if (tid) setSelectedTrack(tid)
    setStep(s, tid ? { track: tid } : {})
    // wait for the step to mount, then scroll to the closest element for this path
    setTimeout(() => {
      let p = path
      let el = null
      while (p && !(el = document.getElementById(fieldDomId(p)))) p = p.includes('.') ? p.slice(0, p.lastIndexOf('.')) : ''
      if (!el) return
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el.classList.remove('fld-flash')
      void el.offsetWidth
      el.classList.add('fld-flash')
      el.querySelector('input,select,textarea,button')?.focus({ preventScroll: true })
    }, 380)
  }, [setStep])

  if (loadError) {
    return (
      <Card><EmptyState icon={<AlertCircle />} title={loadError.status === 404 ? 'Release not found' : 'Could not load this release'} description={loadError.message} action={<Button to="/app/releases">Back to releases</Button>} /></Card>
    )
  }
  if (!release) {
    return (
      <div className="ui-stack" style={{ '--gap': '24px' }}>
        <Card><Skeleton h={34} w="40%" /><div style={{ height: 24 }} /><Skeleton h={56} /></Card>
        <Card><Skeleton h={300} /></Card>
      </div>
    )
  }

  const s = report?.steps ?? {}
  const completed = [s.cover && 0, s.info && 1, s.tracks && 2, s.schedule && 3, report?.ready && 4]
    .filter((x) => typeof x === 'number')
    .filter((i) => visited.has(i) || (started && i <= Math.max(...visited)) || release.submittedAt)
  const isNew = release.status === 'draft' && !release.submittedAt
  const stepProps = { ed, options, locked }

  return (
    <div>
      <Card>
        <div className="wiz-head">
          <div className="wiz-head__title">
            <button type="button" className="page-head__back" aria-label="Back" onClick={() => nav(release.submittedAt ? `/app/releases/${id}` : '/app/releases')}>
              <ChevronLeft aria-hidden="true" />
            </button>
            <div style={{ minWidth: 0 }}>
              <h1 className="ui-h1">{isNew ? 'Create Release' : 'Edit Release'}</h1>
              <p className="page-head__sub" style={{ marginTop: 8 }}>Complete the following to create your release.</p>
              <div style={{ marginTop: 6 }}><SaveIndicator state={save} /></div>
            </div>
          </div>
          <Stepper steps={STEPS} current={step} completed={completed} onStepClick={(i) => setStep(i)} />
        </div>
      </Card>

      {locked && (
        <div className="locked-banner" style={{ marginTop: 20 }}>
          <Callout tone="warning" icon={<Lock aria-hidden="true" />} title="This release is locked.">
            It's {release.status.replace(/_/g, ' ')}, so metadata can't be changed here. <button type="button" className="ui-link" style={{ background: 'none', border: 0, padding: 0 }} onClick={() => nav(`/app/releases/${id}`)}>View release details</button>.
          </Callout>
        </div>
      )}
      {release.status === 'changes_requested' && release.reviewNote && (
        <div style={{ marginTop: 20 }}><Callout tone="warning" title="Changes requested:">{release.reviewNote}</Callout></div>
      )}

      <div className="wiz-body">
        <AnimatePresence mode="wait">
          <motion.div key={step} className="ui-stack" style={{ '--gap': '24px' }} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}>
            {step === 0 && <CoverStep {...stepProps} />}
            {step === 1 && <InfoStep {...stepProps} />}
            {step === 2 && <TracksStep {...stepProps} selected={selectedTrack} onSelect={(tid) => { setSelectedTrack(tid); setStep(2, { track: tid }) }} />}
            {step === 3 && <ScheduleStep {...stepProps} />}
            {step === 4 && <ReviewStep {...stepProps} onGoTo={goTo} />}
          </motion.div>
        </AnimatePresence>
        <div className="wiz-nav wiz-nav--sticky">
          {step > 0 ? <Button variant="secondary" icon={<ArrowLeft size={16} />} onClick={() => setStep(step - 1)}>Previous</Button> : <span />}
          {step < 4 && <Button iconRight={<ArrowRight size={16} />} onClick={() => { ed.flush(); setStep(step + 1) }}>Next</Button>}
        </div>
      </div>
    </div>
  )
}

export default function ReleaseWizard() {
  const { id } = useParams()
  if (!id) return <NewReleaseChooser />
  return <Wizard key={id} id={id} />
}
