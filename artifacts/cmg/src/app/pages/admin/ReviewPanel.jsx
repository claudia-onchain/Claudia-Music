import React, { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import {
  AlertTriangle, Bot, CheckCircle2, Download, FileWarning, Gavel, MessageSquareWarning, ShieldAlert, Truck, User, XCircle, Zap,
} from 'lucide-react'
import { api } from '../../../lib/api.js'
import {
  AudioPlayer, Badge, Button, Callout, Card, Checkbox, Explicit, Field, Modal, Select, Skeleton, StatusChip, Tabs, Textarea, useToast,
} from '../../../components/index.js'
import CoverThumb from './CoverThumb.jsx'

const AI_LEVEL = { fully_generated: 'Fully AI-generated', ai_assisted: 'AI-assisted', human_with_ai_tools: 'Human-made with AI tools' }
const VERDICT = { approve: ['success', 'Approve'], changes_requested: ['warning', 'Changes requested'], reject: ['danger', 'Reject'] }
const RISK = { low: 'success', medium: 'warning', high: 'danger' }
const SEV = { blocker: ['danger', XCircle], warning: ['warning', AlertTriangle], info: ['default', CheckCircle2] }
const fmtMs = (ms) => (ms ? `${Math.floor(ms / 60000)}:${String(Math.round((ms % 60000) / 1000)).padStart(2, '0')}` : '—')
const d = (v) => (v ? new Date(v).toLocaleDateString() : '—')

function Findings({ title, items }) {
  if (!items?.length) return null
  return (
    <div className="adm-findings">
      <h4>{title}</h4>
      <ul>
        {items.map((f, i) => {
          const [tone, Icon] = SEV[f.severity] ?? SEV.info
          return <li key={i}><Badge tone={tone} icon={<Icon />}>{f.severity}</Badge><span>{f.message}</span></li>
        })}
      </ul>
    </div>
  )
}

function Report({ report }) {
  if (!report) return <Callout tone="info">The compliance report is still being generated. Refresh in a moment.</Callout>
  const ai = report.ai
  const lintIssues = (report.lint?.issues ?? []).filter((i) => i.level !== 'tip')
  return (
    <div className="ui-stack" style={{ '--gap': '16px' }}>
      {ai ? (
        <div className="adm-verdict">
          <Bot aria-hidden="true" />
          <div className="ui-stack" style={{ '--gap': '8px', minWidth: 0 }}>
            <div className="ui-row">
              <Badge tone={VERDICT[ai.verdict]?.[0]} dot>AI suggests: {VERDICT[ai.verdict]?.[1] ?? ai.verdict}</Badge>
              <Badge tone={RISK[ai.risk]}>Risk {ai.risk}</Badge>
            </div>
            <p style={{ margin: 0, lineHeight: 1.55 }}>{ai.summary}</p>
          </div>
        </div>
      ) : (
        <Callout tone="warning" title="No AI review.">{report.aiError || 'Review manually.'}</Callout>
      )}
      {ai && (
        <>
          <Findings title="Artwork" items={ai.artwork} />
          <Findings title="Metadata" items={ai.metadata} />
          <Findings title="AI disclosure" items={ai.disclosure} />
        </>
      )}
      <div className="adm-findings">
        <h4>Automated checks <Badge tone={report.lint?.errors ? 'danger' : 'success'}>{report.lint?.errors ?? 0} errors</Badge> <Badge tone={report.lint?.warnings ? 'warning' : 'default'}>{report.lint?.warnings ?? 0} warnings</Badge></h4>
        {lintIssues.length ? (
          <ul>{lintIssues.map((i, k) => <li key={k}><Badge tone={i.level === 'error' ? 'danger' : 'warning'}>{i.level}</Badge><span>{i.message}</span></li>)}</ul>
        ) : <p className="ui-muted ui-small" style={{ margin: 0 }}>All store-rule checks pass.</p>}
      </div>
      {report.fileFlags?.length > 0 && (
        <Callout tone="warning" icon={<FileWarning />} title="File flags:">{report.fileFlags.join(', ').replace(/_/g, ' ')}</Callout>
      )}
      <p className="ui-faint ui-tiny" style={{ margin: 0 }}>Generated {new Date(report.generatedAt).toLocaleString()}</p>
    </div>
  )
}

function Disclosure({ d: dis }) {
  if (!dis || !Object.keys(dis).length) return <span className="ui-faint">No disclosure</span>
  const c = dis.confirmations || {}
  return (
    <div className="adm-disclosure">
      <div><Badge tone="primary">{AI_LEVEL[dis.level] ?? 'Level not set'}</Badge>{dis.voiceOfRealPerson && <Badge tone="danger" icon={<ShieldAlert />}>Real person’s voice</Badge>}</div>
      <dl>
        <dt>Tools</dt><dd>{(dis.tools ?? []).map((t) => `${t.name}${t.plan ? ` (${t.plan})` : ''}${t.songUrl ? ` · ${t.songUrl}` : ''}`).join(', ') || '—'}</dd>
        <dt>AI elements</dt><dd>{(dis.elements ?? []).join(', ').replace(/_/g, ' ') || '—'}</dd>
        <dt>Human part</dt><dd>{dis.humanContribution || '—'}</dd>
        <dt>AI training</dt><dd>{dis.aiTraining === 'opt_in' ? 'Allowed' : dis.aiTraining === 'opt_out' ? 'Not allowed' : '—'}</dd>
        <dt>Warranties</dt>
        <dd>{['ownsRights', 'noUnlicensedSamples', 'notElsewhere', 'consentScans'].map((k) => (
          <Badge key={k} tone={c[k] ? 'success' : 'danger'}>{c[k] ? '✓' : '✗'} {k.replace(/([A-Z])/g, ' $1').toLowerCase()}</Badge>
        ))}</dd>
      </dl>
    </div>
  )
}

function DeliveryEditor({ release, platformNames, onSaved }) {
  const toast = useToast()
  const [sel, setSel] = useState([])
  const [status, setStatus] = useState('delivered')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const all = release.deliveries ?? []
  const save = async () => {
    setBusy(true)
    try {
      await api.post(`/api/admin/releases/${release.id}/platforms`, { platforms: sel, status, note: note || undefined })
      toast.success(`${sel.length} store${sel.length === 1 ? '' : 's'} marked ${status}`)
      setSel([])
      setNote('')
      onSaved()
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }
  if (!all.length) return <p className="ui-muted ui-small">No stores queued for this release.</p>
  return (
    <div className="ui-stack" style={{ '--gap': '14px' }}>
      <div className="ui-row" style={{ justifyContent: 'space-between' }}>
        <span className="ui-small ui-muted">{sel.length} selected</span>
        <Button size="sm" variant="ghost" onClick={() => setSel(sel.length === all.length ? [] : all.map((x) => x.platform))}>{sel.length === all.length ? 'Clear' : 'Select all'}</Button>
      </div>
      <div className="adm-stores">
        {all.map((p) => (
          <div key={p.platform} className="adm-store">
            <Checkbox checked={sel.includes(p.platform)} onChange={(v) => setSel((s) => (v ? [...s, p.platform] : s.filter((x) => x !== p.platform)))}>
              {platformNames[p.platform] ?? p.platform}
            </Checkbox>
            <StatusChip status={p.status} />
          </div>
        ))}
      </div>
      <div className="adm-deliv-form">
        <Field label="Set status to">
          <Select value={status} onChange={(e) => setStatus(e.target.value)} options={[
            { value: 'submitted', label: 'Submitted to partner' }, { value: 'delivered', label: 'Delivered' }, { value: 'live', label: 'Live' },
            { value: 'error', label: 'Error' }, { value: 'takedown', label: 'Taken down' }, { value: 'never', label: 'Never distributed' },
          ]} />
        </Field>
        <Field label="Note (optional)"><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} style={{ minHeight: 50 }} /></Field>
      </div>
      <div><Button icon={<Truck />} onClick={save} loading={busy} disabled={!sel.length}>Update stores</Button></div>
    </div>
  )
}

export default function ReviewPanel({ releaseId, onClose, onDecided, platformNames }) {
  const toast = useToast()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [tab, setTab] = useState('review')
  const [noteFor, setNoteFor] = useState(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => {
    if (!releaseId) return
    api.get(`/api/admin/releases/${releaseId}`).then(setData).catch((err) => setError(err.message))
  }
  useEffect(() => {
    setData(null)
    setError(null)
    setTab('review')
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [releaseId])

  const r = data?.release
  const decide = async (decision, withNote) => {
    setBusy(true)
    try {
      await api.post(`/api/admin/releases/${r.id}/decision`, { decision, note: withNote || undefined })
      toast.success({ approve: 'Approved', changes_requested: 'Changes requested', reject: 'Rejected', confirm_takedown: 'Takedown confirmed' }[decision])
      setNoteFor(null)
      setNote('')
      onDecided?.()
      load()
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }

  const downloadPackage = async () => {
    try {
      const pkg = await api.get(`/api/admin/releases/${r.id}/package`)
      const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `cmg-${(r.title || 'release').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${r.id.slice(0, 8)}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    } catch (err) {
      toast.error(err)
    }
  }

  const tracks = useMemo(() => r?.tracks ?? [], [r])

  return (
    <Modal open={Boolean(releaseId)} onClose={onClose} wide title={r ? (r.title || 'Untitled') : 'Loading…'} description={r ? `${r.artists?.map((a) => a.name).join(', ')} · ${r.type} · ${tracks.length} track${tracks.length === 1 ? '' : 's'}` : undefined}>
      {error && <Callout tone="danger">{error}</Callout>}
      {!r ? <Skeleton h={300} r={16} /> : (
        <div className="ui-stack" style={{ '--gap': '18px' }}>
          <div className="adm-head">
            <CoverThumb fileId={r.coverFileId} size={120} radius={16} />
            <div className="ui-stack" style={{ '--gap': '8px', minWidth: 0 }}>
              <div className="ui-row">
                <StatusChip status={r.status} />
                {r.fastTrack && <Badge tone="lime" icon={<Zap />}>Fast-track</Badge>}
                <Badge icon={<User />}>{data.owner.displayName}{data.owner.xUsername ? ` · @${data.owner.xUsername}` : ''}</Badge>
                <Badge>{data.owner.plan}</Badge>
              </div>
              <div className="ui-small ui-muted">Release {d(r.releaseDate)} · Submitted {d(r.submittedAt)} · UPC {r.upc || 'partner-assigned'}</div>
              {r.reviewNote && <div className="ui-small"><b>Last note:</b> {r.reviewNote}</div>}
              <div className="ui-row" style={{ marginTop: 4 }}>
                <Button size="sm" variant="secondary" icon={<Download />} onClick={downloadPackage}>Delivery package</Button>
              </div>
            </div>
          </div>

          <Tabs compact layoutId="adm-review-tabs" value={tab} onChange={setTab} items={[
            { value: 'review', label: 'Compliance' },
            { value: 'meta', label: 'Metadata' },
            { value: 'tracks', label: 'Tracks', badge: tracks.length },
            { value: 'stores', label: 'Stores', badge: r.deliveries?.length || undefined },
            { value: 'owner', label: 'Account' },
          ]} />

          <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
            {tab === 'review' && <Report report={r.reviewReport} />}
            {tab === 'meta' && (
              <dl className="ui-kv">
                <div><dt>Title</dt><dd>{r.title}{r.titleVersion && ` (${r.titleVersion})`}</dd></div>
                <div><dt>Artists</dt><dd>{r.artists?.map((a) => `${a.name}${a.role !== 'main' ? ` (${a.role})` : ''}`).join(', ')}</dd></div>
                <div><dt>Label</dt><dd>{r.independent ? 'Independent' : r.labelName}</dd></div>
                <div><dt>Genre</dt><dd>{r.primaryGenre}{r.secondaryGenre && ` / ${r.secondaryGenre}`}</dd></div>
                <div><dt>Language</dt><dd>{r.language}</dd></div>
                <div><dt>© line</dt><dd>{r.cLineYear} {r.cLine}</dd></div>
                <div><dt>℗ line</dt><dd>{r.pLineYear} {r.pLine}</dd></div>
                <div><dt>Release date</dt><dd>{d(r.releaseDate)}</dd></div>
                <div><dt>Pre-order</dt><dd>{d(r.preorderDate)}</dd></div>
                <div><dt>AI artwork</dt><dd>{r.aiArtwork?.aiGenerated ? `Yes${r.aiArtwork.tool ? ` · ${r.aiArtwork.tool}` : ''}` : 'No'}</dd></div>
                <div><dt>Stores</dt><dd>{r.platforms?.length}</dd></div>
                <div><dt>Territories</dt><dd>{r.territories}</dd></div>
              </dl>
            )}
            {tab === 'tracks' && (
              <div className="ui-stack" style={{ '--gap': '14px' }}>
                {tracks.map((t) => (
                  <Card key={t.id} className="adm-track">
                    <div className="ui-row" style={{ justifyContent: 'space-between' }}>
                      <div>
                        <b>{t.position}. {t.title}{t.titleVersion && ` (${t.titleVersion})`}</b> {t.explicit && <Explicit />}
                        <div className="ui-faint ui-small">{t.isrc || 'ISRC pending'} · {fmtMs(t.durationMs)} · preview at {t.previewStart}s · {t.instrumental ? 'Instrumental' : t.language}</div>
                      </div>
                      {t.audio?.meta && <Badge>{t.audio.meta.container?.toUpperCase()} {t.audio.meta.bitDepth}-bit / {(t.audio.meta.sampleRate / 1000).toFixed(1)} kHz</Badge>}
                    </div>
                    {t.audioFileId && t.audio?.status === 'ready' && (
                      <AudioPlayer compact durationMs={t.durationMs} getSrc={() => api.get(`/api/admin/files/${t.audioFileId}/url`).then((x) => x.url)} />
                    )}
                    <div className="ui-small"><b>Writers:</b> {t.writers?.map((w) => `${w.name} (${w.role?.replace('_', ' / ')})`).join(', ') || '—'}</div>
                    <Disclosure d={t.aiDisclosure} />
                    {t.lyrics && <details className="adm-lyrics"><summary>Lyrics</summary><pre>{t.lyrics}</pre></details>}
                  </Card>
                ))}
              </div>
            )}
            {tab === 'stores' && <DeliveryEditor release={r} platformNames={platformNames} onSaved={() => { load(); onDecided?.() }} />}
            {tab === 'owner' && (
              <div className="ui-stack">
                <div className="ui-small ui-muted">Member since {d(data.owner.createdAt)} · role {data.owner.role}</div>
                <table className="ui-table"><thead><tr><th>Release</th><th>Status</th><th>Submitted</th></tr></thead>
                  <tbody>{data.history.map((h) => <tr key={h.id}><td>{h.title || 'Untitled'}</td><td><StatusChip status={h.status} /></td><td>{d(h.submitted_at)}</td></tr>)}</tbody>
                </table>
              </div>
            )}
          </motion.div>

          {(r.status === 'in_review' || r.status === 'takedown_requested') && (
            <div className="adm-decide">
              {r.status === 'in_review' ? (
                <>
                  <Button variant="danger" icon={<Gavel />} onClick={() => { setNoteFor('reject'); setNote('') }}>Reject</Button>
                  <Button variant="secondary" icon={<MessageSquareWarning />} onClick={() => { setNoteFor('changes_requested'); setNote('') }}>Request changes</Button>
                  <Button icon={<CheckCircle2 />} loading={busy} onClick={() => decide('approve')}>Approve</Button>
                </>
              ) : (
                <Button variant="danger" loading={busy} onClick={() => decide('confirm_takedown')}>Confirm takedown</Button>
              )}
            </div>
          )}

          {noteFor && (
            <motion.div className="adm-note" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
              <Field label={noteFor === 'reject' ? 'Reason for rejection (sent to the artist)' : 'What should the artist change?'} required>
                <Textarea data-autofocus rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
              <div className="ui-row" style={{ justifyContent: 'flex-end' }}>
                <Button variant="ghost" onClick={() => setNoteFor(null)}>Cancel</Button>
                <Button variant={noteFor === 'reject' ? 'danger' : 'primary'} loading={busy} disabled={note.trim().length < 5} onClick={() => decide(noteFor, note.trim())}>
                  {noteFor === 'reject' ? 'Reject release' : 'Send to artist'}
                </Button>
              </div>
            </motion.div>
          )}
        </div>
      )}
    </Modal>
  )
}
