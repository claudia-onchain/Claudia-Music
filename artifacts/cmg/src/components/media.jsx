import React, { useCallback, useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Check, Pause, Play, Upload } from 'lucide-react'
import { ProgressBar, cx } from './ui.jsx'

/* ---------------- Stepper ---------------- */
// <Stepper steps={['Cover Art','Main Info',…]} current={0} completed={[0]} onStepClick={(i)=>…} />
export function Stepper({ steps, current, completed = [], onStepClick }) {
  return (
    <ol className="ui-stepper" aria-label="Progress">
      {steps.map((label, i) => {
        const done = completed.includes(i) && i !== current
        const isCurrent = i === current
        const canClick = onStepClick && (done || i <= Math.max(current, ...completed, -1) + 1)
        const Dot = canClick ? 'button' : 'div'
        return (
          <li key={label} className={cx('ui-step', isCurrent && 'ui-step--current', done && 'ui-step--done')} aria-current={isCurrent ? 'step' : undefined}>
            {i < steps.length - 1 && (
              <span className="ui-step__line" aria-hidden="true">
                <motion.i initial={false} animate={{ scaleX: done || completed.includes(i) ? 1 : 0 }} transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }} />
              </span>
            )}
            <Dot
              className="ui-step__dot"
              type={canClick ? 'button' : undefined}
              onClick={canClick ? () => onStepClick(i) : undefined}
              aria-label={canClick ? `Go to step ${i + 1}: ${label}` : undefined}
            >
              <AnimatePresence mode="wait" initial={false}>
                {done ? (
                  <motion.span key="c" initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} style={{ display: 'grid' }}>
                    <Check strokeWidth={3} />
                  </motion.span>
                ) : (
                  <motion.span key="n" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>{i + 1}</motion.span>
                )}
              </AnimatePresence>
            </Dot>
            <span className="ui-step__label">{label}</span>
          </li>
        )
      })}
    </ol>
  )
}

/* ---------------- Dropzone ---------------- */
// <Dropzone accept="audio/wav,.wav,.flac" onFile={(file)=>…} title="Browse or drag and drop" hint="WAV or FLAC"
//   progress={0..100|null} status="Uploading…" disabled icon={<…/>}>{optional preview children}</Dropzone>
export function Dropzone({ accept, onFile, title = 'Browse or drag and drop a file', hint, progress = null, status, disabled, icon, children, className }) {
  const [over, setOver] = useState(false)
  const input = useRef(null)
  const pick = useCallback((files) => {
    const f = files?.[0]
    if (f && !disabled) onFile?.(f)
  }, [onFile, disabled])
  return (
    <div
      className={cx('ui-dropzone', over && 'ui-dropzone--over', disabled && 'ui-dropzone--disabled', className)}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled || undefined}
      onClick={() => !disabled && input.current?.click()}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), !disabled && input.current?.click())}
      onDragOver={(e) => { e.preventDefault(); if (!disabled) setOver(true) }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files) }}
    >
      <input ref={input} type="file" accept={accept} tabIndex={-1} onChange={(e) => { pick(e.target.files); e.target.value = '' }} />
      {children ?? (
        <>
          <motion.div className="ui-dropzone__icon" animate={over ? { y: -4, scale: 1.08 } : { y: 0, scale: 1 }}>{icon ?? <Upload />}</motion.div>
          <div className="ui-dropzone__title">{title}</div>
          {hint && <div className="ui-dropzone__hint">{hint}</div>}
        </>
      )}
      {progress != null && (
        <div className="ui-dropzone__progress" onClick={(e) => e.stopPropagation()}>
          <ProgressBar value={progress} indeterminate={progress >= 100 && Boolean(status)} label="Upload progress" />
          {status && <div className="ui-hint" style={{ marginTop: 8 }}>{status}</div>}
        </div>
      )}
    </div>
  )
}

/* ---------------- Audio player ---------------- */
const fmt = (s) => {
  if (!Number.isFinite(s) || s < 0) return '00:00'
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}
export const formatTime = fmt

// Only one player plays at a time across the app.
let activeAudio = null

// <AudioPlayer src="signed-url" | getSrc={async()=>url} durationMs compact />
export function AudioPlayer({ src, getSrc, durationMs, compact, label = 'Play track' }) {
  const audio = useRef(null)
  const rail = useRef(null)
  const [url, setUrl] = useState(src ?? null)
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [time, setTime] = useState(0)
  const [dur, setDur] = useState(durationMs ? durationMs / 1000 : 0)
  const [drag, setDrag] = useState(false)

  useEffect(() => setUrl(src ?? null), [src])
  useEffect(() => () => audio.current?.pause(), [])

  const ensure = async () => {
    if (url) return url
    if (!getSrc) return null
    setLoading(true)
    try {
      const u = await getSrc()
      setUrl(u)
      return u
    } finally {
      setLoading(false)
    }
  }

  const toggle = async () => {
    const a = audio.current
    if (!a) return
    if (playing) {
      a.pause()
      return
    }
    const u = await ensure()
    if (!u) return
    if (a.src !== new URL(u, location.href).href) a.src = u
    if (activeAudio && activeAudio !== a) activeAudio.pause()
    activeAudio = a
    try {
      await a.play()
    } catch {
      setPlaying(false)
    }
  }

  const seekTo = (clientX) => {
    const r = rail.current?.getBoundingClientRect()
    const a = audio.current
    if (!r || !a || !dur) return
    const pct = Math.max(0, Math.min(1, (clientX - r.left) / r.width))
    a.currentTime = pct * dur
    setTime(pct * dur)
  }

  const pct = dur ? Math.min(100, (time / dur) * 100) : 0
  return (
    <div className={cx('ui-player', compact && 'ui-player--compact')}>
      <audio
        ref={audio}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setTime(0) }}
        onTimeUpdate={(e) => !drag && setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setDur(e.currentTarget.duration)}
        onWaiting={() => setLoading(true)}
        onPlaying={() => setLoading(false)}
      />
      <motion.button type="button" className="ui-player__btn" onClick={toggle} aria-label={playing ? 'Pause' : label} whileTap={{ scale: 0.9 }}>
        {loading ? <span className="ui-btn__spinner" /> : playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" style={{ marginLeft: 2 }} />}
      </motion.button>
      <span className="ui-player__time">{fmt(time)}</span>
      <div
        ref={rail}
        className="ui-player__track"
        role="slider"
        tabIndex={0}
        aria-label="Seek"
        aria-valuemin={0}
        aria-valuemax={Math.round(dur)}
        aria-valuenow={Math.round(time)}
        aria-valuetext={`${fmt(time)} of ${fmt(dur)}`}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDrag(true); seekTo(e.clientX) }}
        onPointerMove={(e) => drag && seekTo(e.clientX)}
        onPointerUp={() => setDrag(false)}
        onKeyDown={(e) => {
          const a = audio.current
          if (!a || !dur) return
          if (e.key === 'ArrowRight') a.currentTime = Math.min(dur, a.currentTime + 5)
          if (e.key === 'ArrowLeft') a.currentTime = Math.max(0, a.currentTime - 5)
        }}
      >
        <div className="ui-player__rail"><div className="ui-player__fill" style={{ width: `${pct}%` }} /></div>
        <motion.div className="ui-player__knob" style={{ left: `${pct}%` }} animate={{ scale: drag ? 1.25 : 1 }} />
      </div>
      <span className="ui-player__time">{fmt(dur)}</span>
    </div>
  )
}
