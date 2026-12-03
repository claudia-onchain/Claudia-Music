import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  AlertTriangle, AudioWaveform, Barcode, CalendarDays, Check, CheckCircle2, ClipboardCopy, Image as ImageIcon, Lock, Plus, Scale, SpellCheck, Trash2, XCircle,
} from 'lucide-react'
import PageHeader from '../PageHeader.jsx'
import { Badge, Button, Callout, Card, Checkbox, Dropzone, Field, IconButton, Input, Select, Stagger, StaggerItem, useToast } from '../../components/index.js'
import { analyzeLoudness, decodeFile, readHeader } from '../../lib/audioInfo.js'
import { checkIsrc, checkUpc, lintTitle } from '../../lib/identifiers.js'
import './tools.css'

const TOOLS = [
  { value: 'loudness', label: 'Loudness meter', icon: AudioWaveform, blurb: 'Integrated LUFS, true peak and streaming readiness.' },
  { value: 'cover', label: 'Cover art check', icon: ImageIcon, blurb: 'Size, shape and store artwork rules.' },
  { value: 'splits', label: 'Split calculator', icon: Scale, blurb: 'Share royalties fairly with collaborators.' },
  { value: 'planner', label: 'Release planner', icon: CalendarDays, blurb: 'A timeline that works back from release day.' },
  { value: 'codes', label: 'ISRC / UPC check', icon: Barcode, blurb: 'Validate and format identifiers.' },
  { value: 'lint', label: 'Title linter', icon: SpellCheck, blurb: 'Store style-guide check for titles.' },
]

const fmtDb = (v, unit = 'dB') => (Number.isFinite(v) ? `${v.toFixed(1)} ${unit}` : `−∞ ${unit}`)
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
const mb = (b) => `${(b / 1048576).toFixed(1)} MB`

function PrivacyNote() {
  return (
    <div className="tool-privacy"><Lock size={14} aria-hidden="true" /> Runs entirely in your browser. Files never leave your device.</div>
  )
}

/* ---------------- Loudness ---------------- */
function LoudnessGauge({ lufs }) {
  // Scale −30 … −4 LUFS; target −14.
  const min = -30
  const max = -4
  const pos = (v) => `${Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100))}%`
  return (
    <div className="lufs-gauge" aria-hidden="true">
      <div className="lufs-gauge__bar">
        <span className="lufs-gauge__zone" style={{ left: pos(-16), width: `calc(${pos(-12)} - ${pos(-16)})` }} />
        <span className="lufs-gauge__target" style={{ left: pos(-14) }}><i>−14</i></span>
        {Number.isFinite(lufs) && (
          <motion.span className="lufs-gauge__needle" initial={{ left: '0%' }} animate={{ left: pos(lufs) }} transition={{ type: 'spring', stiffness: 60, damping: 14 }} />
        )}
      </div>
      <div className="lufs-gauge__scale"><span>−30</span><span>−20</span><span>−10</span><span>−4</span></div>
    </div>
  )
}

function Loudness() {
  const [file, setFile] = useState(null)
  const [stage, setStage] = useState(null)
  const [progress, setProgress] = useState(0)
  const [info, setInfo] = useState(null)
  const [res, setRes] = useState(null)
  const [err, setErr] = useState(null)

  const run = async (f) => {
    setFile(f)
    setErr(null)
    setRes(null)
    setInfo(null)
    setProgress(0)
    try {
      setStage('Reading header')
      const header = await readHeader(f)
      setInfo(header)
      setStage('Decoding audio')
      const buf = await decodeFile(f, header.sampleRate)
      setInfo({ ...header, duration: buf.duration, decodedRate: buf.sampleRate, channels: header.channels ?? buf.numberOfChannels })
      setStage('Measuring loudness')
      const r = await analyzeLoudness(buf, setProgress)
      setRes(r)
    } catch (e) {
      setErr(e.message?.includes('decode') ? 'This file couldn’t be decoded by your browser. Try a WAV or FLAC export.' : e.message || 'Analysis failed.')
    } finally {
      setStage(null)
    }
  }

  const advice = useMemo(() => {
    if (!res) return []
    const out = []
    const l = res.integratedLufs
    if (l > -9) out.push({ tone: 'warning', text: `Very loud. Spotify and YouTube will turn this down by about ${Math.round(l + 14)} dB, so heavy limiting buys nothing and costs punch.` })
    else if (l > -12) out.push({ tone: 'info', text: 'Loud but common for club and hip-hop masters. Stores will turn it down a little.' })
    else if (l >= -16) out.push({ tone: 'success', text: 'Right in the streaming sweet spot around −14 LUFS.' })
    else out.push({ tone: 'warning', text: 'On the quiet side. Some stores turn quiet tracks up only to the true-peak limit, so it may sound softer than other songs.' })
    if (res.truePeakDb > -1) out.push({ tone: 'warning', text: `True peak is ${fmtDb(res.truePeakDb, 'dBTP')}. Aim for −1 dBTP or lower to avoid clipping after lossy encoding.` })
    else out.push({ tone: 'success', text: 'True peak has headroom for lossy encoding.' })
    if (info?.container === 'MP3') out.push({ tone: 'danger', text: 'MP3 is lossy. Stores need a WAV or FLAC master — export from your generator or DAW in lossless format.' })
    if (info?.sampleRate && info.sampleRate < 44100) out.push({ tone: 'danger', text: `Sample rate ${info.sampleRate} Hz is below the 44.1 kHz minimum.` })
    if (info?.bitDepth && ![16, 24].includes(info.bitDepth)) out.push({ tone: 'warning', text: `${info.bitDepth}-bit audio — stores expect 16 or 24-bit PCM.` })
    if (info?.channels === 1) out.push({ tone: 'danger', text: 'Mono file. CMG requires stereo masters.' })
    if (info?.duration && info.duration < 60) out.push({ tone: 'danger', text: 'Under 60 seconds. Very short tracks are treated as spam by stores.' })
    return out
  }, [res, info])

  return (
    <div className="tool-grid">
      <div className="ui-stack" style={{ '--gap': '14px' }}>
        <Dropzone
          accept=".wav,.flac,.mp3,audio/*"
          onFile={run}
          disabled={Boolean(stage)}
          title={<>Drop a master or <b>browse</b></>}
          hint="WAV, FLAC (or MP3 for a quick look)"
          icon={<AudioWaveform />}
          progress={stage ? Math.round(progress * 100) : null}
          status={stage ? `${stage}…` : null}
        />
        <PrivacyNote />
      </div>
      <div>
        <AnimatePresence mode="wait">
          {err ? (
            <motion.div key="err" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><Callout tone="danger">{err}</Callout></motion.div>
          ) : res ? (
            <motion.div key="res" className="ui-stack" style={{ '--gap': '18px' }} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <div>
                <div className="ui-eyebrow">{file?.name}</div>
                <div className="lufs-big"><b>{Number.isFinite(res.integratedLufs) ? res.integratedLufs.toFixed(1) : '−∞'}</b> <span>LUFS integrated</span></div>
                <LoudnessGauge lufs={res.integratedLufs} />
              </div>
              <Stagger className="tool-stats">
                {[
                  ['True peak', fmtDb(res.truePeakDb, 'dBTP')],
                  ['Sample peak', fmtDb(res.samplePeakDb, 'dBFS')],
                  ['Loudest moment', fmtDb(res.momentaryMaxLufs, 'LUFS')],
                  ['Duration', info?.duration ? mmss(info.duration) : '—'],
                  ['Format', [info?.container, info?.format].filter(Boolean).join(' · ') || '—'],
                  ['Sample rate / depth', info?.sampleRate ? `${(info.sampleRate / 1000).toFixed(1)} kHz${info.bitDepth ? ` · ${info.bitDepth}-bit` : ''}` : '—'],
                ].map(([k, v]) => <StaggerItem key={k} className="tool-stat"><span>{k}</span><b>{v}</b></StaggerItem>)}
              </Stagger>
              <div className="ui-stack" style={{ '--gap': '8px' }}>
                {advice.map((a) => <Callout key={a.text} tone={a.tone}>{a.text}</Callout>)}
              </div>
            </motion.div>
          ) : (
            <motion.div key="empty" className="tool-explainer" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <h3>What this measures</h3>
              <p><b>Integrated loudness</b> (ITU-R BS.1770) is how loud the whole track feels. Spotify, YouTube and Apple normalize to roughly −14 to −16 LUFS, so mastering louder mostly just loses dynamics.</p>
              <p><b>True peak</b> estimates the peaks between samples that appear after MP3/AAC encoding. Keep it under −1 dBTP.</p>
              <p>We also check the format rules CMG enforces on upload: WAV/FLAC, 44.1 kHz+, 16/24-bit, stereo, 60 seconds or longer.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

/* ---------------- Cover art ---------------- */
const ART_RULES = [
  'Only the release title and/or artist name as text',
  'No web URLs, social handles, QR codes or contact info',
  'No sexually explicit or graphic violent imagery',
  'No third-party logos or trademarks (including store logos)',
  'Not blurry, pixelated, stretched or upscaled',
  'If AI made the artwork, I’ll disclose it in the release',
]
function Cover() {
  const [img, setImg] = useState(null)
  const [checks, setChecks] = useState({})
  const urlRef = useRef(null)
  useEffect(() => () => urlRef.current && URL.revokeObjectURL(urlRef.current), [])
  const load = (f) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    const url = URL.createObjectURL(f)
    urlRef.current = url
    const im = new Image()
    im.onload = () => setImg({ url, w: im.naturalWidth, h: im.naturalHeight, size: f.size, type: f.type, name: f.name })
    im.onerror = () => setImg({ url: null, error: true, name: f.name })
    im.src = url
  }
  const auto = img && !img.error ? [
    { ok: ['image/jpeg', 'image/png'].includes(img.type), text: `JPG or PNG (${img.type || 'unknown'})` },
    { ok: img.w === img.h, text: `Square (${img.w}×${img.h})` },
    { ok: img.w >= 3000, text: `At least 3000×3000 px${img.w < 3000 ? ` — ${3000 - img.w}px short` : ''}` },
    { ok: img.w <= 10000, text: 'At most 10000 px wide' },
    { ok: img.size <= 20 * 1048576, text: `Under 20 MB (${mb(img.size)})` },
  ] : []
  const allAuto = auto.length && auto.every((a) => a.ok)
  const allManual = ART_RULES.every((r) => checks[r])
  return (
    <div className="tool-grid">
      <div className="ui-stack" style={{ '--gap': '14px' }}>
        <Dropzone accept="image/jpeg,image/png" onFile={load} title={<>Drop cover art or <b>browse</b></>} hint="JPG or PNG · 3000×3000 recommended" icon={<ImageIcon />}>
          {img?.url ? (
            <motion.img key={img.url} src={img.url} alt="Cover art preview" className="cover-preview" initial={{ opacity: 0, scale: 0.94, rotate: -2 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} />
          ) : undefined}
        </Dropzone>
        <PrivacyNote />
      </div>
      <div className="ui-stack" style={{ '--gap': '18px' }}>
        {img?.error && <Callout tone="danger">That file couldn’t be read as an image.</Callout>}
        {auto.length > 0 && (
          <Card pad className="tool-subcard" title="Technical checks">
            <ul className="check-list">
              {auto.map((a) => (
                <motion.li key={a.text} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} className={a.ok ? 'is-ok' : 'is-bad'}>
                  {a.ok ? <CheckCircle2 size={18} /> : <XCircle size={18} />} {a.text}
                </motion.li>
              ))}
            </ul>
          </Card>
        )}
        <Card pad className="tool-subcard" title="Content rules" subtitle="Stores reject artwork that breaks these. Tick each one honestly.">
          <div className="ui-stack" style={{ '--gap': '12px' }}>
            {ART_RULES.map((r) => <Checkbox key={r} checked={checks[r]} onChange={(v) => setChecks((c) => ({ ...c, [r]: v }))}>{r}</Checkbox>)}
          </div>
        </Card>
        {allAuto && allManual ? (
          <Callout tone="success" title="Store-ready.">This artwork meets CMG’s and the major stores’ rules.</Callout>
        ) : auto.length > 0 && !allAuto ? (
          <Callout tone="warning">Fix the technical issues above before uploading — CMG rejects art under 3000×3000 or not square.</Callout>
        ) : null}
      </div>
    </div>
  )
}

/* ---------------- Splits ---------------- */
const ROLES = ['Artist', 'Producer', 'Songwriter', 'Composer', 'Featured artist', 'Prompt engineer', 'Mix/master engineer', 'Label', 'Other']
function Splits() {
  const toast = useToast()
  const [rows, setRows] = useState([{ id: 1, name: 'You', role: 'Artist', share: 100 }])
  const seq = useRef(2)
  const total = rows.reduce((a, r) => a + (Number(r.share) || 0), 0)
  const valid = Math.abs(total - 100) < 0.001 && rows.every((r) => r.name.trim() && r.share > 0)
  const update = (id, patch) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  const even = () => {
    const n = rows.length
    const base = Math.floor((100 / n) * 100) / 100
    const rem = +(100 - base * n).toFixed(2)
    setRows((rs) => rs.map((r, i) => ({ ...r, share: i === 0 ? +(base + rem).toFixed(2) : base })))
  }
  const copy = () => {
    const text = rows.map((r) => `${r.name} (${r.role}): ${Number(r.share).toFixed(2)}%`).join('\n')
    navigator.clipboard?.writeText(`Split sheet\n${text}\nTotal: ${total.toFixed(2)}%`)
    toast.success('Split summary copied')
  }
  return (
    <div className="ui-stack" style={{ '--gap': '18px' }}>
      <div className="split-rows">
        <AnimatePresence initial={false}>
          {rows.map((r) => (
            <motion.div key={r.id} className="split-row" layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }}>
              <Field label="Name"><Input value={r.name} onChange={(e) => update(r.id, { name: e.target.value })} placeholder="Collaborator name" /></Field>
              <Field label="Role"><Select value={r.role} onChange={(e) => update(r.id, { role: e.target.value })} options={ROLES} /></Field>
              <Field label="Share %">
                <Input type="number" inputMode="decimal" min="0" max="100" step="0.01" value={r.share} onChange={(e) => update(r.id, { share: e.target.value === '' ? '' : Number(e.target.value) })} />
              </Field>
              <IconButton label="Remove collaborator" variant="ghost" disabled={rows.length === 1} onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}><Trash2 /></IconButton>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <div className="ui-row">
        <Button variant="secondary" icon={<Plus />} onClick={() => setRows((rs) => [...rs, { id: seq.current++, name: '', role: 'Producer', share: 0 }])} disabled={rows.length >= 20}>Add collaborator</Button>
        <Button variant="ghost" onClick={even}>Split evenly</Button>
        <div className="ui-spacer" />
        <Button variant="soft" icon={<ClipboardCopy />} disabled={!valid} onClick={copy}>Copy summary</Button>
      </div>
      <div className="split-total">
        <div className="ui-row"><b>Total</b><div className="ui-spacer" /><b style={{ color: valid ? 'var(--success)' : 'var(--danger)' }}>{total.toFixed(2)}%</b></div>
        <div className="split-bar" aria-hidden="true">
          {rows.map((r, i) => (
            <motion.span key={r.id} layout style={{ background: `hsl(${(i * 67 + 225) % 360} 65% 58%)` }} animate={{ width: `${Math.max(0, Math.min(100, Number(r.share) || 0))}%` }} title={`${r.name}: ${r.share}%`} />
          ))}
        </div>
        {!valid && <p className="ui-hint" style={{ marginTop: 8 }}>{Math.abs(total - 100) >= 0.001 ? `Shares must add up to 100% (${total > 100 ? 'over' : 'under'} by ${Math.abs(100 - total).toFixed(2)}%).` : 'Every collaborator needs a name and a share above 0.'}</p>}
      </div>
      <Callout tone="info">Splits set on a track in CMG pay each collaborator automatically once royalties arrive. AI generators and prompt tools are not collaborators — only people and companies get a share.</Callout>
    </div>
  )
}

/* ---------------- Planner ---------------- */
const STEPS = [
  [-35, 'Lock the master and artwork', 'Finish mastering, check loudness, finalize 3000×3000 cover art.'],
  [-28, 'Submit your release on CMG', 'Four weeks out leaves room for review and editorial pitching. Use Fast-track if you’re late.'],
  [-21, 'Pitch to Spotify editorial', 'Pitch one unreleased song in Spotify for Artists once the release is delivered.'],
  [-14, 'Launch pre-save & smart link', 'Share your CMG smart link everywhere; pin it in bio.'],
  [-7, 'Tease the hook', 'Post 3–5 short clips (Reels, TikTok, Shorts) using the preview start time.'],
  [-1, 'Release eve', 'Line up posts, message your community, prep a thank-you.'],
  [0, 'Release day', 'Share the link, go live, thank early listeners, add it to your own playlists.'],
  [3, 'Ride the first week', 'Repost listener content, pitch independent curators, check early analytics.'],
  [14, 'Second push', 'Release a visualizer, alternate version or behind-the-scenes clip.'],
  [28, 'Review & plan the next one', 'Check what worked in Analytics; start the next release cycle.'],
]
function Planner() {
  const defaultDate = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() + 35)
    while (d.getDay() !== 5) d.setDate(d.getDate() + 1)
    return d.toISOString().slice(0, 10)
  }, [])
  const [date, setDate] = useState(defaultDate)
  const rel = new Date(`${date}T12:00:00`)
  const today = new Date()
  today.setHours(12, 0, 0, 0)
  const daysOut = Math.round((rel - today) / 86400000)
  const items = STEPS.map(([off, title, detail]) => {
    const d = new Date(rel)
    d.setDate(d.getDate() + off)
    return { off, title, detail, date: d, past: d < today }
  })
  return (
    <div className="ui-stack" style={{ '--gap': '18px' }}>
      <div className="ui-row" style={{ alignItems: 'flex-end' }}>
        <Field label="Release date"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ maxWidth: 240 }} /></Field>
        <div className="ui-row" style={{ paddingBottom: 12 }}>
          <Badge tone={daysOut >= 28 ? 'success' : daysOut >= 7 ? 'warning' : 'danger'}>{daysOut >= 0 ? `${daysOut} days away` : 'In the past'}</Badge>
          {rel.getDay() !== 5 && <Badge>Tip: most releases drop on Fridays</Badge>}
        </div>
      </div>
      {daysOut < 28 && daysOut >= 0 && <Callout tone="warning">Less than 4 weeks out — you’ll miss the editorial pitch window. Consider a later date or a Fast-track review boost.</Callout>}
      <ol className="timeline">
        {items.map((it, i) => (
          <motion.li key={it.off} className={`timeline__item ${it.off === 0 ? 'is-release' : ''} ${it.past ? 'is-past' : ''}`} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
            <span className="timeline__dot">{it.past ? <Check size={12} strokeWidth={3} /> : null}</span>
            <div className="timeline__date mono">{it.date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}<span>{it.off === 0 ? 'Release' : it.off < 0 ? `${-it.off}d before` : `+${it.off}d`}</span></div>
            <div className="timeline__body"><b>{it.title}</b><p>{it.detail}</p></div>
          </motion.li>
        ))}
      </ol>
    </div>
  )
}

/* ---------------- Codes ---------------- */
function Codes() {
  const [isrc, setIsrc] = useState('')
  const [upc, setUpc] = useState('')
  const i = isrc ? checkIsrc(isrc) : null
  const u = upc ? checkUpc(upc) : null
  return (
    <div className="ui-grid" style={{ '--cols': 2 }}>
      <Card pad className="tool-subcard" title="ISRC" subtitle="Identifies a recording. Format CC-XXX-YY-NNNNN.">
        <Field label="ISRC" error={i && !i.ok ? 'Not a valid ISRC: 2 letters, 3 letters/digits, 2-digit year, 5 digits.' : null}>
          <Input value={isrc} onChange={(e) => setIsrc(e.target.value)} placeholder="QZWBE2245739" className="mono" maxLength={20} />
        </Field>
        <AnimatePresence>
          {i?.ok && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="code-parts">
              <div className="code-parts__formatted mono">{i.formatted}</div>
              <dl>
                <div><dt>Country</dt><dd className="mono">{i.parts.country}</dd></div>
                <div><dt>Registrant</dt><dd className="mono">{i.parts.registrant}</dd></div>
                <div><dt>Year</dt><dd className="mono">20{i.parts.year}</dd></div>
                <div><dt>Designation</dt><dd className="mono">{i.parts.designation}</dd></div>
              </dl>
            </motion.div>
          )}
        </AnimatePresence>
        <p className="ui-hint" style={{ marginTop: 12 }}>No ISRC yet? Leave it blank on CMG — one is assigned when your release is delivered. Never reuse an ISRC for a different recording.</p>
      </Card>
      <Card pad className="tool-subcard" title="UPC / EAN" subtitle="Identifies a release (single, EP, album).">
        <Field label="UPC or EAN" error={u && !u.ok ? u.reason : null}>
          <Input value={upc} onChange={(e) => setUpc(e.target.value)} placeholder="7316471386349" inputMode="numeric" className="mono" maxLength={16} />
        </Field>
        <AnimatePresence>
          {u?.ok && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <Callout tone="success" title={`Valid ${u.kind}.`}>Check digit {u.actual} is correct.</Callout>
            </motion.div>
          )}
        </AnimatePresence>
        <p className="ui-hint" style={{ marginTop: 12 }}>The last digit is a GS1 check digit. CMG assigns a free UPC if you don’t have one.</p>
      </Card>
    </div>
  )
}

/* ---------------- Lint ---------------- */
function Lint() {
  const [title, setTitle] = useState('')
  const [artist, setArtist] = useState('')
  const results = title ? lintTitle(title, { artist }) : []
  const toast = useToast()
  return (
    <div className="tool-grid">
      <div className="ui-stack" style={{ '--gap': '18px' }}>
        <Field label="Track or release title"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="neon psalms (OFFICIAL) feat. Nova 🔥" /></Field>
        <Field label="Main artist (optional)"><Input value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="Big TJT" /></Field>
        <PrivacyNote />
      </div>
      <div className="ui-stack" style={{ '--gap': '10px' }}>
        {!title && <div className="tool-explainer"><h3>Store style rules</h3><p>Apple Music and Spotify reject or rewrite titles with emojis, “feat.” in the title, promo words, links or odd casing. Type a title to check it.</p></div>}
        <AnimatePresence initial={false}>
          {results.map((r) => (
            <motion.div key={r.rule} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`lint-item lint-item--${r.level}`}>
              {r.level === 'error' ? <XCircle size={18} /> : r.level === 'warning' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
              <div>
                <b>{r.rule}</b>
                <p>{r.detail}</p>
                {r.fix && r.fix !== title && (
                  <button type="button" className="lint-fix" onClick={() => { setTitle(r.fix); toast.success('Fix applied') }}>
                    Use “{r.fix}”
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}

const VIEWS = { loudness: Loudness, cover: Cover, splits: Splits, planner: Planner, codes: Codes, lint: Lint }

export default function Tools() {
  const [params, setParams] = useSearchParams()
  const active = VIEWS[params.get('tool')] ? params.get('tool') : 'loudness'
  const tool = TOOLS.find((t) => t.value === active)
  const View = VIEWS[active]
  return (
    <>
      <PageHeader title="Tools" subtitle="Free utilities to get every release store-ready. Everything here runs privately in your browser." />
      <Stagger className="tool-picker" gap={0.04}>
        {TOOLS.map(({ value, label, icon: Icon, blurb }) => (
          <StaggerItem key={value}>
            <motion.button
              type="button"
              className={`tool-pick ${value === active ? 'is-active' : ''}`}
              aria-pressed={value === active}
              onClick={() => setParams({ tool: value }, { replace: true })}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
            >
              <span className="tool-pick__icon"><Icon aria-hidden="true" /></span>
              <b>{label}</b>
              <span>{blurb}</span>
            </motion.button>
          </StaggerItem>
        ))}
      </Stagger>
      <Card pad className="tool-panel">
        <div className="ui-card__head">
          <div style={{ flex: 1 }}>
            <h2 className="ui-card__title">{tool.label}</h2>
            <p className="ui-card__sub">{tool.blurb}</p>
          </div>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={active} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}>
            <View />
          </motion.div>
        </AnimatePresence>
      </Card>
    </>
  )
}

