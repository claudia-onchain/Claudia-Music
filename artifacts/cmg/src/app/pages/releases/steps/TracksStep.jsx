import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowDown, ArrowUp, CheckCircle2, FileAudio, Plus, RefreshCw, Trash2 } from 'lucide-react'
import {
  AudioPlayer, Badge, Button, Callout, Card, Dropzone, Explicit, Field, IconButton, Input, Modal, Radio, Section, Select, Textarea, useToast,
} from '../../../../components/index.js'
import { fileUrl, uploadFile } from '../../../../lib/api.js'
import { checkIsrc } from '../../../../lib/identifiers.js'
import ArtistsEditor from '../ArtistsEditor.jsx'
import AiDisclosure from '../AiDisclosure.jsx'
import { artistLine, bare, fieldDomId, fmtClock, parseClock } from '../shared.jsx'

const WRITER_ROLES = [
  { value: 'composer_lyricist', label: 'Composer & Lyricist' },
  { value: 'composer', label: 'Composer' },
  { value: 'lyricist', label: 'Lyricist' },
  { value: 'arranger', label: 'Arranger' },
  { value: 'producer', label: 'Producer' },
]

function WritersEditor({ track, locked, onChange, error }) {
  const [rows, setRows] = useState(() => (track.writers?.length ? track.writers : []))
  useEffect(() => setRows(track.writers?.length ? track.writers : []), [track.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const push = (next) => {
    setRows(next)
    onChange(next.filter((w) => w.name?.trim()).map((w) => ({ ...w, name: w.name.trim(), publisher: w.publisher?.trim() || undefined })))
  }
  return (
    <div className="ui-stack" style={{ '--gap': '10px' }} id={fieldDomId(`track:${track.id}.writers`)}>
      <AnimatePresence initial={false}>
        {rows.map((w, i) => (
          <motion.div key={i} className="wr-row" layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
            <Field label="Legal name">
              <Input value={w.name || ''} disabled={locked} maxLength={100} placeholder="e.g. Tarin Terry" onChange={(e) => push(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            </Field>
            <Field label="Role">
              <Select value={w.role || 'composer_lyricist'} disabled={locked} options={WRITER_ROLES} onChange={(e) => push(rows.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)))} />
            </Field>
            {!locked ? <IconButton label="Remove writer" variant="ghost" onClick={() => push(rows.filter((_, j) => j !== i))}><Trash2 size={17} /></IconButton> : <span />}
            <Field label="Publisher" className="wr-row__pub">
              <Input value={w.publisher || ''} disabled={locked} maxLength={100} placeholder="Self-published if empty" onChange={(e) => push(rows.map((x, j) => (j === i ? { ...x, publisher: e.target.value } : x)))} />
            </Field>
          </motion.div>
        ))}
      </AnimatePresence>
      {!locked && (
        <div><Button variant="soft" size="sm" icon={<Plus size={16} />} onClick={() => setRows([...rows, { name: '', role: 'composer_lyricist' }])}>Add writer & publisher</Button></div>
      )}
      <div className="ui-hint">Use legal names: they're used for publishing royalties and aren't shown in stores.</div>
      {error && <div className="ui-error">{error}</div>}
    </div>
  )
}

function AudioCard({ track, locked, ed, error }) {
  const [progress, setProgress] = useState(null)
  const [phase, setPhase] = useState(null)
  const [uploadErr, setUploadErr] = useState(null)
  const audio = track.audio
  const meta = audio?.meta || {}
  const onFile = async (file) => {
    setUploadErr(null)
    setProgress(0)
    try {
      const f = await uploadFile('audio', file, (p, ph) => { setProgress(p); setPhase(ph) })
      await ed.updateTrack(track.id, { audioFileId: f.id }, { now: true, local: { audio: f, durationMs: f.meta?.durationMs ?? null } })
    } catch (err) {
      setUploadErr(err.message || 'Upload failed')
    } finally {
      setProgress(null)
      setPhase(null)
    }
  }
  const status = phase === 'checking' ? 'Checking format, sample rate and length in an isolated sandbox…' : progress != null ? `Uploading… ${progress}%` : null
  const replaceInput = (
    <label>
      <input type="file" accept=".wav,.flac,audio/wav,audio/flac" className="sr-only" disabled={locked || progress != null} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f) }} />
      <span className="ui-btn ui-btn--primary ui-btn--sm" role="button" tabIndex={0}><RefreshCw size={15} /> Replace Audio</span>
    </label>
  )
  return (
    <Card id={fieldDomId(`track:${track.id}.audio_file_id`)}>
      <div className="trk-audio">
        <h2>Audio File<span className="ui-label__req" aria-hidden="true">*</span></h2>
        <div>
          {audio && audio.status === 'ready' && progress == null ? (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
              <div className="trk-audio__file">
                <span className="trk-audio__name">{audio.id}.{meta.container || 'wav'}</span>
                {!locked && replaceInput}
              </div>
              <AudioPlayer key={audio.id} getSrc={() => fileUrl(audio.id)} durationMs={meta.durationMs || track.durationMs} />
              <div className="trk-specs">
                {meta.sampleRate && <Badge tone="primary">{(meta.sampleRate / 1000).toFixed(1)} kHz</Badge>}
                {meta.bitDepth && <Badge tone="primary">{meta.bitDepth}-bit</Badge>}
                {meta.channels === 2 && <Badge tone="primary">Stereo</Badge>}
                {meta.container && <Badge>{meta.container.toUpperCase()}</Badge>}
                <Badge tone="success" icon={<CheckCircle2 size={12} />}>Passed checks</Badge>
              </div>
              {meta.warnings?.length > 0 && (
                <div style={{ marginTop: 12 }}><Callout tone="warning">{meta.warnings.join(' ')}</Callout></div>
              )}
            </motion.div>
          ) : (
            <Dropzone
              accept=".wav,.flac,audio/wav,audio/flac"
              onFile={onFile}
              disabled={locked || progress != null}
              icon={<FileAudio />}
              title="Browse or drag and drop your WAV or FLAC"
              hint="Lossless only · 16 or 24-bit · 44.1 kHz or higher · stereo · at least 60 seconds"
              progress={progress}
              status={status}
            />
          )}
          {(uploadErr || error) && (
            <div style={{ marginTop: 12 }}><Callout tone="danger" title={uploadErr ? 'Audio rejected.' : undefined}>{uploadErr || error}</Callout></div>
          )}
        </div>
      </div>
    </Card>
  )
}

function TrackPanel({ track, release, ed, options, locked }) {
  const { issues, updateTrack } = ed
  const P = `track:${track.id}`
  const msg = (f) => bare(issues.msg(`${P}.${f}`))
  const [preview, setPreview] = useState(fmtClock(track.previewStart))
  const [isrc, setIsrc] = useState(track.isrc || '')
  useEffect(() => { setPreview(fmtClock(track.previewStart)); setIsrc(track.isrc || '') }, [track.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const up = (patch) => updateTrack(track.id, patch)
  const isrcCheck = isrc ? checkIsrc(isrc) : null
  const durSec = track.durationMs ? track.durationMs / 1000 : null
  const years = Array.from({ length: 60 }, (_, i) => String(new Date().getFullYear() + 1 - i))

  return (
    <div className="ui-stack" style={{ '--gap': '24px' }}>
      <AudioCard track={track} locked={locked} ed={ed} error={msg('audio_file_id')} />

      <Section title="Basics">
        <div className="ui-field" id={fieldDomId(`${P}.language`)}>
          <span className="ui-label">Audio Language<span className="ui-label__req" aria-hidden="true">*</span></span>
          <Radio name={`lang-${track.id}`} value="lang" checked={!track.instrumental} disabled={locked} onChange={() => up({ instrumental: false })}>Select Language</Radio>
          {!track.instrumental && (
            <Select aria-label="Audio language" value={track.language || ''} disabled={locked} placeholder="Select language" options={options?.languages ?? []} onChange={(e) => up({ language: e.target.value })} />
          )}
          <Radio name={`lang-${track.id}`} value="instr" checked={track.instrumental} disabled={locked} onChange={() => up({ instrumental: true })}>Instrumental</Radio>
          {msg('language') && <div className="ui-error">{msg('language')}</div>}
        </div>
        <div className="wiz-two">
          <Field label="Track Title" required id={fieldDomId(`${P}.title`)} error={msg('title')}>
            <Input value={track.title} disabled={locked} maxLength={200} placeholder="Track title" onChange={(e) => up({ title: e.target.value })} />
          </Field>
          <Field label="Title Version">
            <Input value={track.titleVersion} disabled={locked} maxLength={100} placeholder="e.g. Live, Remix, Remastered" onChange={(e) => up({ titleVersion: e.target.value })} />
          </Field>
          <Field label="Primary Genre" required id={fieldDomId(`${P}.primary_genre`)} error={msg('primary_genre')} hint={!track.primaryGenre && release.primaryGenre ? `Uses the release genre (${release.primaryGenre}) if empty.` : undefined}>
            <Select value={track.primaryGenre} disabled={locked} placeholder="Select genre" options={options?.genres ?? []} onChange={(e) => up({ primaryGenre: e.target.value })} />
          </Field>
          <Field label="Secondary Genre">
            <Select value={track.secondaryGenre} disabled={locked} placeholder="Select genre" options={(options?.genres ?? []).filter((g) => g !== track.primaryGenre)} onChange={(e) => up({ secondaryGenre: e.target.value })} />
          </Field>
        </div>
        <div className="ui-field">
          <span className="ui-label">Artist</span>
          <p className="wiz-note">Apple does not allow changes to Artist Name and Artist ID after initial submission. Make sure these are correct before you save.</p>
          <ArtistsEditor artists={track.artists} disabled={locked} onChange={(list) => up({ artists: list })} />
        </div>
      </Section>

      <Section title="Track details">
        <div className="wiz-two">
          <Field
            label="Preview / Clip Start Time"
            required
            id={fieldDomId(`${P}.preview_start`)}
            error={msg('preview_start')}
            hint={durSec ? `mm:ss · The 30–60 s clip stores and TikTok use. Track is ${fmtClock(durSec)}.` : 'mm:ss · The 30–60 s clip stores and TikTok use.'}
          >
            <Input
              value={preview}
              disabled={locked}
              inputMode="numeric"
              placeholder="00:30"
              onChange={(e) => {
                setPreview(e.target.value)
                const s = parseClock(e.target.value)
                if (s != null) up({ previewStart: s })
              }}
              onBlur={() => setPreview(fmtClock(track.previewStart))}
            />
          </Field>
          <Field
            label="ISRC"
            id={fieldDomId(`${P}.isrc`)}
            error={(isrcCheck && !isrcCheck.ok ? 'Format: CC-XXX-YY-NNNNN (12 characters).' : null) || msg('isrc')}
            hint="Leave empty and one will be assigned at delivery."
          >
            <Input
              value={isrc}
              disabled={locked}
              maxLength={20}
              placeholder="Optional, e.g. QZWBE2245739"
              style={{ textTransform: 'uppercase' }}
              onChange={(e) => {
                setIsrc(e.target.value)
                const c = checkIsrc(e.target.value)
                if (!e.target.value || c.ok) up({ isrc: c.normalized })
              }}
            />
          </Field>
        </div>
        <div className="ui-field" id={fieldDomId(`${P}.explicit`)}>
          <span className="ui-label">Explicit/Non-Explicit Content<span className="ui-label__req" aria-hidden="true">*</span></span>
          <div className="ui-row" style={{ '--gap': '28px' }}>
            <Radio name={`exp-${track.id}`} value="clean" checked={!track.explicit} disabled={locked} onChange={() => up({ explicit: false })}>Non-Explicit</Radio>
            <Radio name={`exp-${track.id}`} value="explicit" checked={track.explicit} disabled={locked} onChange={() => up({ explicit: true })}>Explicit</Radio>
          </div>
          {msg('explicit') && <div className="ui-hint" style={{ color: 'var(--warning)' }}>{msg('explicit')}</div>}
        </div>
        {!track.instrumental && (
          <Field label="Lyrics" id={fieldDomId(`${P}.lyrics`)} hint="Optional. Helps search, lyric displays and explicit-content checks.">
            <Textarea value={track.lyrics} disabled={locked} rows={5} maxLength={20000} placeholder="Paste the lyrics…" onChange={(e) => up({ lyrics: e.target.value })} />
          </Field>
        )}
      </Section>

      <Section title={<>Publishing &<br />Copyright<br /><span className="ui-small ui-faint" style={{ fontWeight: 400 }}>info</span></>}>
        <div className="ui-field">
          <span className="ui-label">Writers & Publishers<span className="ui-label__req" aria-hidden="true">*</span></span>
          <WritersEditor track={track} locked={locked} error={msg('writers')} onChange={(list) => up({ writers: list })} />
        </div>
        <div className="ui-field" id={fieldDomId(`${P}.p_line`)}>
          <span className="ui-label">℗ Copyright<span className="ui-label__req" aria-hidden="true">*</span></span>
          <div className="wiz-three">
            <Select aria-label="℗ year" value={track.pLineYear ? String(track.pLineYear) : ''} disabled={locked} placeholder="Year" options={years} onChange={(e) => up({ pLineYear: e.target.value ? Number(e.target.value) : null })} />
            <Input aria-label="℗ owner" value={track.pLine} disabled={locked} maxLength={200} placeholder="e.g. Level" onChange={(e) => up({ pLine: e.target.value })} />
          </div>
          {msg('p_line') && <div className="ui-error">{msg('p_line')}</div>}
        </div>
      </Section>

      <AiDisclosure track={track} options={options} issues={issues} locked={locked} onChange={(next) => updateTrack(track.id, { aiDisclosure: next })} />
    </div>
  )
}

export default function TracksStep({ ed, options, locked, selected, onSelect }) {
  const { release, issues } = ed
  const toast = useToast()
  const [confirmDel, setConfirmDel] = useState(null)
  const [busy, setBusy] = useState(false)
  const tracks = release.tracks
  const current = tracks.find((t) => t.id === selected) ?? tracks[0]

  const add = async () => {
    setBusy(true)
    try {
      const t = await ed.addTrack()
      onSelect(t.id)
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }
  const move = (i, d) => {
    const ids = tracks.map((t) => t.id)
    const j = i + d
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    ed.reorderTracks(ids).catch((err) => toast.error(err))
  }
  const del = async () => {
    const id = confirmDel
    setConfirmDel(null)
    try {
      await ed.removeTrack(id)
      if (id === current?.id) onSelect(tracks.find((t) => t.id !== id)?.id)
    } catch (err) {
      toast.error(err)
    }
  }

  return (
    <div className="wiz-tracks">
      <Card className="trk-list">
        <h2 className="ui-h2" style={{ marginBottom: 18 }}>Track List</h2>
        <ul className="trk-items">
          {tracks.map((t, i) => {
            const errs = issues.under(`track:${t.id}`).filter((x) => x.level === 'error').length
            const on = t.id === current?.id
            return (
              <motion.li key={t.id} layout transition={{ type: 'spring', stiffness: 400, damping: 32 }}>
                <button type="button" className="trk-item" aria-current={on} onClick={() => onSelect(t.id)}>
                  <span className="trk-item__n">{String(i + 1).padStart(2, '0')}</span>
                  <span className="trk-item__t">
                    <div className="trk-item__title">{t.title || 'Untitled track'}</div>
                    <div className="trk-item__sub">{t.explicit && <Explicit />}<span>{artistLine(t.artists)}</span></div>
                  </span>
                  {errs ? <span className="trk-item__err" title={`${errs} issue(s)`} aria-label={`${errs} issues`} /> : <CheckCircle2 className="trk-item__ok" aria-label="Complete" />}
                </button>
                {on && !locked && tracks.length > 1 && (
                  <motion.div className="ui-row" style={{ '--gap': '4px', justifyContent: 'flex-end', marginTop: 6 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <IconButton label="Move up" size="sm" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={15} /></IconButton>
                    <IconButton label="Move down" size="sm" variant="ghost" disabled={i === tracks.length - 1} onClick={() => move(i, 1)}><ArrowDown size={15} /></IconButton>
                    <IconButton label="Delete track" size="sm" variant="ghost" onClick={() => setConfirmDel(t.id)}><Trash2 size={15} color="var(--danger)" /></IconButton>
                  </motion.div>
                )}
              </motion.li>
            )
          })}
        </ul>
        {!locked && (release.multi || tracks.length > 1) && (
          <div style={{ marginTop: 16 }}><Button variant="soft" block icon={<Plus size={16} />} loading={busy} onClick={add}>Add track</Button></div>
        )}
        {!locked && !release.multi && tracks.length === 1 && (
          <p className="wiz-note" style={{ marginTop: 14 }}>Single release. <button type="button" className="ui-link" style={{ background: 'none', border: 0, padding: 0 }} onClick={add}>Add another track</button> to make it an EP.</p>
        )}
      </Card>
      <AnimatePresence mode="wait">
        {current && (
          <motion.div key={current.id} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.25 }} style={{ minWidth: 0 }}>
            <TrackPanel track={current} release={release} ed={ed} options={options} locked={locked} />
          </motion.div>
        )}
      </AnimatePresence>
      <Modal
        open={Boolean(confirmDel)}
        onClose={() => setConfirmDel(null)}
        title="Delete this track?"
        description="The track and its metadata are removed from this release. The uploaded audio stays in your account."
        footer={<><Button variant="ghost" onClick={() => setConfirmDel(null)}>Cancel</Button><Button variant="danger" icon={<Trash2 size={16} />} onClick={del}>Delete track</Button></>}
      />
    </div>
  )
}

