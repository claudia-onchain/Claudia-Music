import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { AlertCircle, Bot, Building2, Download, Link2, MoreVertical, Pencil, Trash2, Undo2, Zap } from 'lucide-react'
import {
  AudioPlayer, Badge, Button, Callout, Card, EmptyState, Explicit, IconButton, Menu, Modal, Skeleton, StatusChip, Tabs, useToast,
} from '../../components/index.js'
import { api, fileUrl } from '../../lib/api.js'
import { CoverArt, EDITABLE, PlatformLogo, StatusTimeline, TYPE_LABEL, TypeIcon, artistLine, fmtDate, fmtDuration, useOptions } from './releases/shared.jsx'
import SplitTab from './releases/SplitTab.jsx'
import AnalyticsTab from './releases/AnalyticsTab.jsx'
import './releases/releases.css'

const LEVEL_LABEL = { fully_generated: 'Fully AI-generated', ai_assisted: 'AI-assisted', human_with_ai_tools: 'Human-made with AI tools' }
const ELEMENT_LABEL = { vocals: 'Vocals', instrumentation: 'Instrumentation', composition: 'Composition', lyrics: 'Lyrics', mixing_mastering: 'Mixing/mastering' }

function MetadataTab({ r }) {
  const dash = (v) => v || '-'
  const ai = r.tracks.map((t) => t.aiDisclosure).filter((d) => d?.level)
  const levels = [...new Set(ai.map((d) => LEVEL_LABEL[d.level]))]
  const elements = [...new Set(ai.flatMap((d) => d.elements || []))].map((e) => ELEMENT_LABEL[e] ?? e)
  const tools = [...new Set(ai.flatMap((d) => (d.tools || []).map((t) => t.name)).filter(Boolean))]
  const mains = r.artists.filter((a) => (a.role || 'main') === 'main')
  const others = r.artists.filter((a) => a.role && a.role !== 'main')
  return (
    <Card>
      <div className="ui-grid" style={{ '--cols': 4, gap: '32px' }}>
        <div>
          <div className="ui-muted" style={{ fontSize: 15, marginBottom: 14 }}>Main Artist</div>
          <div className="ui-stack" style={{ '--gap': '10px' }}>
            {mains.map((a, i) => (
              <div key={i} style={{ border: '1px solid var(--border-strong)', borderRadius: 12, padding: '16px 18px' }}>
                <div style={{ fontWeight: 600 }}>{a.name}</div>
                <div className="ui-small ui-faint" style={{ marginTop: 6 }}>Main Artist</div>
              </div>
            ))}
            {others.map((a, i) => <div key={`o${i}`} className="ui-small ui-muted">{a.name} · {a.role}</div>)}
          </div>
        </div>
        <dl className="ui-kv" style={{ gridColumn: 'span 3' }}>
          <div><dt>Metadata Language</dt><dd>{dash(r.language)}</dd></div>
          <div><dt>Release Title</dt><dd>{dash(r.title)}</dd></div>
          <div><dt>Title Version</dt><dd>{dash(r.titleVersion)}</dd></div>
          <div><dt>Original Release Date</dt><dd>{r.originalReleaseDate ? fmtDate(r.originalReleaseDate) : '-'}</dd></div>
          <div><dt>Live Date</dt><dd>{fmtDate(r.releaseDate)}</dd></div>
          <div><dt>Pre-order Start Date</dt><dd>{r.preorderDate ? fmtDate(r.preorderDate) : '-'}</dd></div>
          <div><dt>© Copyright</dt><dd>{r.cLineYear} {r.cLine}</dd></div>
          <div><dt>℗ Copyright</dt><dd>{r.pLineYear} {r.pLine}</dd></div>
          <div><dt>UPC</dt><dd style={{ fontVariantNumeric: 'tabular-nums' }}>{r.upc || 'Assigned at delivery'}</dd></div>
          <div><dt>Primary Genre</dt><dd>{dash(r.primaryGenre)}</dd></div>
          <div><dt>Secondary Genre</dt><dd>{dash(r.secondaryGenre)}</dd></div>
          <div><dt>Label</dt><dd>{r.independent ? `${r.artists[0]?.name ?? '-'} (independent)` : dash(r.labelName)}</dd></div>
          <div><dt>AI involvement</dt><dd>{levels.join(', ') || '-'}</dd></div>
          <div><dt>AI elements</dt><dd>{elements.join(', ') || '-'}</dd></div>
          <div><dt>AI tools</dt><dd>{tools.join(', ') || '-'}</dd></div>
          <div><dt>AI artwork</dt><dd>{r.aiArtwork?.aiGenerated ? `Yes${r.aiArtwork.tool ? ` (${r.aiArtwork.tool})` : ''}` : 'No'}</dd></div>
        </dl>
      </div>
    </Card>
  )
}

function TrackListTab({ r }) {
  const toast = useToast()
  const download = async (fileId) => {
    try {
      window.open(await fileUrl(fileId), '_blank', 'noopener')
    } catch (err) {
      toast.error(err)
    }
  }
  return (
    <Card>
      <div className="ui-table-wrap">
        <table className="ui-table">
          <thead><tr><th style={{ width: 50 }} /><th>Track</th><th>ISRC</th><th>Audio</th><th /></tr></thead>
          <tbody>
            {r.tracks.map((t, i) => (
              <motion.tr key={t.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <td className="track-row__n">{i + 1}</td>
                <td><div className="track-row__title">{t.title || 'Untitled'}{t.titleVersion ? ` (${t.titleVersion})` : ''}</div><div className="track-row__sub">{t.explicit && <Explicit />}{artistLine(t.artists)}</div></td>
                <td style={{ fontVariantNumeric: 'tabular-nums' }}>{t.isrc || <span className="ui-faint">Assigned at delivery</span>}</td>
                <td className="track-row__player">{t.audio?.status === 'ready' ? <AudioPlayer getSrc={() => fileUrl(t.audio.id)} durationMs={t.durationMs} /> : <Badge tone="warning">No audio</Badge>}</td>
                <td>{t.audio?.status === 'ready' && <IconButton label={`Download ${t.title}`} onClick={() => download(t.audio.id)}><Download size={17} /></IconButton>}</td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

const DIST = new Set(['delivered', 'live'])
function PlatformsTab({ r, options }) {
  const [sub, setSub] = useState('all')
  const rows = useMemo(() => {
    const byId = Object.fromEntries((r.deliveries ?? []).map((d) => [d.platform, d]))
    return (options?.platforms ?? []).map((p) => {
      const d = byId[p.id]
      const selected = r.platforms.includes(p.id)
      const status = d ? d.status : selected && r.status === 'draft' ? 'queued' : 'never'
      return { ...p, d, status, selected }
    }).sort((a, b) => (b.selected - a.selected) || a.name.localeCompare(b.name))
  }, [r, options])
  const counts = {
    all: rows.length,
    dist: rows.filter((x) => DIST.has(x.status)).length,
    never: rows.filter((x) => x.status === 'never').length,
    takedown: rows.filter((x) => x.status === 'takedown').length,
  }
  const shown = rows.filter((x) => sub === 'all' || (sub === 'dist' && DIST.has(x.status)) || (sub === 'never' && x.status === 'never') || (sub === 'takedown' && x.status === 'takedown'))
  return (
    <Card>
      <Tabs compact layoutId="plat-sub" value={sub} onChange={setSub} aria-label="Platform status" items={[
        { value: 'all', label: 'All', badge: counts.all },
        { value: 'dist', label: 'Distributed', badge: counts.dist },
        { value: 'never', label: 'Never Distributed', badge: counts.never },
        { value: 'takedown', label: 'TakeDown', badge: counts.takedown },
      ]} />
      <div className="ui-table-wrap" style={{ marginTop: 22 }}>
        <table className="ui-table">
          <thead><tr><th>Platform</th><th>Submitted on</th><th>Delivered on</th><th>Request Status</th><th>Current Status</th></tr></thead>
          <tbody>
            <AnimatePresence initial={false}>
              {shown.map((p) => (
                <motion.tr key={p.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <td><span className="plat-row__name"><PlatformLogo id={p.id} name={p.name} size={38} />{p.name}</span></td>
                  <td>{p.d?.submittedAt ? fmtDate(p.d.submittedAt) : '-'}</td>
                  <td>{p.d?.deliveredAt ? fmtDate(p.d.deliveredAt) : '-'}</td>
                  <td className="ui-small ui-muted">{p.d?.note || '-'}</td>
                  <td><StatusChip status={DIST.has(p.status) && p.status === 'delivered' ? 'distributed' : p.status} /></td>
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>
        {!shown.length && <p className="ui-muted" style={{ textAlign: 'center', padding: 24 }}>Nothing in this list.</p>}
      </div>
    </Card>
  )
}

export default function ReleaseDetails() {
  const { id } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const options = useOptions()
  const [r, setR] = useState(null)
  const [error, setError] = useState(null)
  const [tab, setTab] = useState('metadata')
  const [confirm, setConfirm] = useState(null) // 'takedown' | 'delete'
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => api.get(`/api/releases/${id}`).then((d) => setR(d.release)).catch(setError), [id])
  useEffect(() => { load() }, [load])

  if (error) return <Card><EmptyState icon={<AlertCircle />} title={error.status === 404 ? 'Release not found' : 'Could not load this release'} description={error.message} action={<Button to="/app/releases">Back to releases</Button>} /></Card>
  if (!r) {
    return (
      <div className="ui-stack" style={{ '--gap': '24px' }}>
        <Skeleton h={40} w={320} />
        <div className="ui-row" style={{ '--gap': '24px' }}><Skeleton w={188} h={188} r={16} /><div style={{ flex: 1 }}><Skeleton h={22} w="30%" /><div style={{ height: 12 }} /><Skeleton h={16} w="45%" /></div></div>
        <Skeleton h={280} r={24} />
      </div>
    )
  }

  const editable = EDITABLE.has(r.status)
  const live = (r.deliveries ?? []).filter((d) => DIST.has(d.status)).length
  const totalMs = r.tracks.reduce((n, t) => n + (t.durationMs || 0), 0)
  const smartlink = r.smartlinkSlug && ['approved', 'delivered', 'live'].includes(r.status) ? `${location.origin}/r/${r.smartlinkSlug}` : null
  const anyExplicit = r.tracks.some((t) => t.explicit)

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(smartlink)
      toast.success('Smart link copied', { body: smartlink })
    } catch {
      toast.info(smartlink)
    }
  }
  const openAgent = async () => {
    try {
      const { thread } = await api.post('/api/agents/threads', { agent: 'release', releaseId: r.id })
      nav(`/app/agents/${thread.id}`)
    } catch (err) {
      toast.error(err)
    }
  }
  const act = async () => {
    setBusy(true)
    try {
      if (confirm === 'takedown') {
        const d = await api.post(`/api/releases/${r.id}/takedown`)
        setR((cur) => ({ ...cur, ...d.release, tracks: cur.tracks, deliveries: cur.deliveries, cover: cur.cover }))
        toast.success('Takedown requested', { body: 'Stores usually remove releases within a few days.' })
      } else {
        await api.del(`/api/releases/${r.id}`)
        toast.success('Draft deleted')
        nav('/app/releases', { replace: true })
      }
      setConfirm(null)
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }

  const menuItems = [
    { label: 'Open in Release Agent', icon: <Bot size={16} />, onClick: openAgent },
    editable && { label: 'Edit release', icon: <Pencil size={16} />, onClick: () => nav(`/app/releases/${r.id}/edit`) },
    { separator: true },
    ['approved', 'delivered', 'live'].includes(r.status) && { label: 'Request takedown', icon: <Undo2 size={16} />, danger: true, onClick: () => setConfirm('takedown') },
    ['draft', 'changes_requested', 'rejected'].includes(r.status) && { label: 'Delete draft', icon: <Trash2 size={16} />, danger: true, onClick: () => setConfirm('delete') },
  ].filter(Boolean)

  return (
    <div>
      <motion.div className="det-head" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <button type="button" className="page-head__back" aria-label="Back to releases" onClick={() => nav('/app/releases')}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        <h1 className="ui-h1">Release details</h1>
        {editable && <Button icon={<Pencil size={16} />} to={`/app/releases/${r.id}/edit`}>Edit</Button>}
        <span className="det-head__spacer" />
        <Menu align="right" items={menuItems} trigger={(p) => <Button variant="secondary" aria-label="More actions" {...p}><MoreVertical size={18} /></Button>} />
      </motion.div>

      <motion.div className="det-hero" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
        <motion.div initial={{ rotate: -4, scale: 0.92 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 18 }}>
          <CoverArt fileId={r.coverFileId} alt={`${r.title} cover art`} />
        </motion.div>
        <div style={{ minWidth: 0 }}>
          <div className="det-hero__type"><TypeIcon type={r.type} />{TYPE_LABEL[r.type]} <StatusChip status={r.status} />{r.fastTrack && r.status === 'in_review' && <Badge tone="lime" icon={<Zap size={12} />}>Fast-track</Badge>}</div>
          <div className="det-hero__title">{r.title || 'Untitled release'}{r.titleVersion ? ` (${r.titleVersion})` : ''}</div>
          <div className="det-hero__sub">{anyExplicit && <Explicit />}{artistLine(r.artists)} · {r.tracks.length} track{r.tracks.length === 1 ? '' : 's'}, {fmtDuration(totalMs)}</div>
          <div className="det-chips">
            <span className="det-chip"><Building2 aria-hidden="true" />{r.independent ? r.artists[0]?.name ?? 'Independent' : r.labelName || 'No label'}</span>
            <span className="det-chip"><span className="det-chip__num">{live}</span>Platforms Distributed</span>
            {smartlink && <button type="button" className="det-chip" onClick={copyLink}><Link2 aria-hidden="true" />Copy Smartlink</button>}
          </div>
        </div>
      </motion.div>

      <StatusTimeline status={r.status} />
      {r.status === 'changes_requested' && <div style={{ marginBottom: 20 }}><Callout tone="warning" title="Changes requested.">{r.reviewNote || 'Review the release and resubmit.'} <button type="button" className="ui-link" style={{ background: 'none', border: 0, padding: 0 }} onClick={() => nav(`/app/releases/${r.id}/edit?step=4`)}>Fix and resubmit</button></Callout></div>}
      {r.status === 'rejected' && <div style={{ marginBottom: 20 }}><Callout tone="danger" title="Not approved.">{r.reviewNote || 'This release did not meet store or CMG policies.'}</Callout></div>}
      {r.status === 'in_review' && <div style={{ marginBottom: 20 }}><Callout tone="info" title="In review.">Our compliance agent pre-checks your release and a person approves it, usually within 3–5 days{r.fastTrack ? ' (fast-track: under 24 hours)' : ''}.</Callout></div>}
      {r.status === 'takedown_requested' && <div style={{ marginBottom: 20 }}><Callout tone="warning" title="Takedown requested.">Stores are being asked to remove this release.</Callout></div>}

      <div className="det-tabs">
        <Tabs value={tab} onChange={setTab} layoutId="det-tabs" aria-label="Release sections" items={[
          { value: 'metadata', label: 'Metadata' },
          { value: 'tracks', label: 'Track List' },
          { value: 'platforms', label: 'Platforms' },
          { value: 'split', label: 'Split' },
          { value: 'analytics', label: 'Analytics' },
        ]} />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={tab} className="det-panel" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22 }}>
          {tab === 'metadata' && <MetadataTab r={r} />}
          {tab === 'tracks' && <TrackListTab r={r} />}
          {tab === 'platforms' && <PlatformsTab r={r} options={options} />}
          {tab === 'split' && <SplitTab release={r} onChanged={load} />}
          {tab === 'analytics' && <AnalyticsTab releaseId={r.id} />}
        </motion.div>
      </AnimatePresence>

      <Modal
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={confirm === 'takedown' ? 'Request a takedown?' : 'Delete this draft?'}
        description={confirm === 'takedown'
          ? 'We will ask every store to remove this release. Streams, playlists and saves on it will be lost. This can take a few days.'
          : 'The draft and its metadata are deleted. Uploaded files stay in your account.'}
        footer={<><Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button><Button variant="danger" loading={busy} onClick={act}>{confirm === 'takedown' ? 'Request takedown' : 'Delete draft'}</Button></>}
      />
    </div>
  )
}

