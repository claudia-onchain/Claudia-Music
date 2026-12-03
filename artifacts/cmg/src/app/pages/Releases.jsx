import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { AlertCircle, Disc3, Plus, Radio as RadioIcon, Search } from 'lucide-react'
import PageHeader from '../PageHeader.jsx'
import { Button, Card, EmptyState, Input, Pill, Skeleton, StatusChip } from '../../components/index.js'
import { api } from '../../lib/api.js'
import { CoverArt, TYPE_LABEL, artistLine, fmtDate, fmtDuration } from './releases/shared.jsx'
import './releases/releases.css'

const FILTERS = [
  ['all', 'All'],
  ['draft', 'Drafts'],
  ['review', 'In review'],
  ['live', 'Live'],
  ['attention', 'Needs attention'],
  ['ended', 'Taken down'],
]
const MATCH = {
  all: () => true,
  draft: (r) => r.status === 'draft',
  review: (r) => ['in_review', 'approved'].includes(r.status),
  live: (r) => ['delivered', 'live'].includes(r.status),
  attention: (r) => ['changes_requested', 'rejected'].includes(r.status),
  ended: (r) => ['takedown_requested', 'taken_down'].includes(r.status),
}

function ReleaseCard({ r }) {
  const editable = ['draft', 'changes_requested'].includes(r.status)
  const to = r.status === 'draft' ? `/app/releases/${r.id}/edit` : `/app/releases/${r.id}`
  return (
    <motion.div layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ type: 'spring', stiffness: 300, damping: 28 }}>
      <Link to={to} className="rel-card" aria-label={`${r.title || 'Untitled'} – ${r.status.replace(/_/g, ' ')}`}>
        <div className="rel-card__coverwrap">
          <CoverArt fileId={r.coverFileId} shine />
          <span className="rel-card__status"><StatusChip status={r.status} /></span>
        </div>
        <div className="rel-card__body">
          <div className="rel-card__title">{r.title || 'Untitled release'}{r.titleVersion ? ` (${r.titleVersion})` : ''}</div>
          <div className="rel-card__meta">
            <span>{TYPE_LABEL[r.type]}</span><span className="rel-dot" />
            <span>{r.trackCount} track{r.trackCount === 1 ? '' : 's'}</span>
            {r.totalMs > 0 && <><span className="rel-dot" /><span>{fmtDuration(r.totalMs)}</span></>}
          </div>
          <div className="ui-small ui-faint" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{artistLine(r.artists)}</div>
        </div>
        <div className="rel-card__foot">
          <span>{r.releaseDate ? `Out ${fmtDate(r.releaseDate)}` : 'No date yet'}</span>
          {r.livePlatforms > 0 ? (
            <span className="ui-row" style={{ '--gap': '5px', color: 'var(--success)' }}><RadioIcon size={13} />{r.livePlatforms} store{r.livePlatforms === 1 ? '' : 's'}</span>
          ) : editable ? <span style={{ color: 'var(--primary)', fontWeight: 600 }}>Continue →</span> : null}
        </div>
      </Link>
    </motion.div>
  )
}

export default function Releases() {
  const [releases, setReleases] = useState(null)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')

  useEffect(() => {
    api.get('/api/releases').then((d) => setReleases(d.releases)).catch(setError)
  }, [])

  const counts = useMemo(() => Object.fromEntries(FILTERS.map(([k]) => [k, (releases ?? []).filter(MATCH[k]).length])), [releases])
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (releases ?? []).filter(MATCH[filter]).filter((r) => !needle || `${r.title} ${r.titleVersion} ${artistLine(r.artists)} ${r.primaryGenre}`.toLowerCase().includes(needle))
  }, [releases, filter, q])

  return (
    <div>
      <PageHeader
        eyebrow="Catalog"
        title="Releases"
        subtitle="Everything you've released or are working on. Distribution is free and you keep 100% of streaming royalties."
        actions={<Button icon={<Plus size={18} />} to="/app/releases/new">New release</Button>}
      />
      {error ? (
        <Card><EmptyState icon={<AlertCircle />} title="Couldn't load your releases" description={error.message} action={<Button onClick={() => location.reload()}>Try again</Button>} /></Card>
      ) : !releases ? (
        <div className="rel-grid">
          {Array.from({ length: 4 }, (_, i) => <div key={i} className="rel-card"><Skeleton h={0} style={{ aspectRatio: '1', height: 'auto' }} r={16} /><Skeleton h={16} w="70%" /><Skeleton h={12} w="40%" /></div>)}
        </div>
      ) : releases.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Disc3 />}
            title="Your first release starts here"
            description="Upload a WAV or FLAC and your cover, fill in the details and AI disclosure, and we'll deliver it to Spotify, Apple Music and 20+ more stores for free."
            action={<Button size="lg" icon={<Plus size={18} />} to="/app/releases/new">Create a release</Button>}
          />
        </Card>
      ) : (
        <>
          <div className="rel-toolbar">
            <Input icon={<Search />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, artist, genre" aria-label="Search releases" />
            <div className="rel-filters" role="group" aria-label="Filter by status">
              {FILTERS.filter(([k]) => k === 'all' || counts[k] > 0).map(([k, label]) => (
                <Pill key={k} pressed={filter === k} onClick={() => setFilter(k)}>{label} <b>{counts[k]}</b></Pill>
              ))}
            </div>
          </div>
          {shown.length === 0 ? (
            <Card><EmptyState icon={<Search />} title="No releases match" description="Try another search or filter." action={<Button variant="ghost" onClick={() => { setQ(''); setFilter('all') }}>Clear filters</Button>} /></Card>
          ) : (
            <motion.div className="rel-grid" layout>
              <AnimatePresence initial={false}>
                {shown.map((r) => <ReleaseCard key={r.id} r={r} />)}
              </AnimatePresence>
            </motion.div>
          )}
        </>
      )}
    </div>
  )
}
