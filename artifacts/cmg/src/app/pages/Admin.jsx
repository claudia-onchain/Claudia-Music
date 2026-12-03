import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ChevronRight, Inbox, Package, RefreshCw, Undo2, Zap } from 'lucide-react'
import PageHeader from '../PageHeader.jsx'
import { api } from '../../lib/api.js'
import { useSession } from '../../lib/session.jsx'
import {
  Badge, Button, Callout, Card, EmptyState, Field, IconButton, Modal, Skeleton, StatusChip, Tabs, Textarea, useToast,
} from '../../components/index.js'
import CoverThumb from './admin/CoverThumb.jsx'
import ReviewPanel from './admin/ReviewPanel.jsx'
import './admin/admin.css'

const STATUSES = [
  { value: 'in_review', label: 'In review' },
  { value: 'takedown_requested', label: 'Takedowns' },
  { value: 'approved', label: 'Approved' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'live', label: 'Live' },
  { value: 'changes_requested', label: 'Changes requested' },
  { value: 'rejected', label: 'Rejected' },
]
const ago = (d) => {
  if (!d) return '—'
  const h = (Date.now() - new Date(d).getTime()) / 3600000
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min ago`
  if (h < 48) return `${Math.round(h)} h ago`
  return `${Math.round(h / 24)} days ago`
}

function TeamOrders({ orders, boostNames, onChanged }) {
  const toast = useToast()
  const [dialog, setDialog] = useState(null) // { order, action }
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(null)
  const act = async (order, action, n) => {
    setBusy(order.id + action)
    try {
      await api.post(`/api/admin/orders/${order.id}`, { action, note: n || undefined })
      toast.success({ start: 'Marked in progress', done: 'Marked done', refund: 'Refunded' }[action])
      setDialog(null)
      setNote('')
      onChanged()
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(null)
    }
  }
  if (!orders.length) return <EmptyState icon={<Package />} title="No team boosts waiting" description="Curator pitches, mastering, Content ID and visualizers land here when artists buy them." />
  return (
    <>
      <ul className="adm-list">
        {orders.map((o) => (
          <li key={o.id} className="adm-row adm-row--static">
            <span className="adm-order-icon"><Package aria-hidden="true" /></span>
            <div className="adm-row__main">
              <b>{boostNames[o.boostId] ?? o.boostId}</b>
              <span className="ui-faint ui-small">{o.account}{o.releaseTitle ? ` · ${o.releaseTitle}` : ''} · {o.credits} cr · {ago(o.createdAt)}</span>
            </div>
            <StatusChip status={o.status} />
            <div className="ui-row" style={{ '--gap': '6px' }}>
              {o.status === 'queued' && <Button size="sm" variant="secondary" loading={busy === `${o.id}start`} onClick={() => act(o, 'start')}>Start</Button>}
              <Button size="sm" onClick={() => { setDialog({ order: o, action: 'done' }); setNote('') }}>Done</Button>
              <IconButton size="sm" label="Refund" onClick={() => { setDialog({ order: o, action: 'refund' }); setNote('') }}><Undo2 /></IconButton>
            </div>
          </li>
        ))}
      </ul>
      <Modal
        open={Boolean(dialog)}
        onClose={() => setDialog(null)}
        title={dialog?.action === 'refund' ? 'Refund this boost' : 'Mark boost done'}
        description={dialog?.action === 'refund' ? 'Credits go back to the artist’s balance.' : 'Leave a note the artist will see (links to deliverables, results).'}
        footer={(
          <>
            <Button variant="ghost" onClick={() => setDialog(null)}>Cancel</Button>
            <Button variant={dialog?.action === 'refund' ? 'danger' : 'primary'} loading={Boolean(busy)} onClick={() => act(dialog.order, dialog.action, note.trim())}>
              {dialog?.action === 'refund' ? 'Refund' : 'Mark done'}
            </Button>
          </>
        )}
      >
        <Field label={dialog?.action === 'refund' ? 'Reason' : 'Note to artist'}>
          <Textarea data-autofocus rows={4} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </Modal>
    </>
  )
}

export default function Admin() {
  const { config } = useSession()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') || 'in_review'
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [platformNames, setPlatformNames] = useState({})
  const openId = params.get('release')

  const status = tab === 'orders' ? 'in_review' : tab
  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await api.get(`/api/admin/queue?status=${status}`))
      setError(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [status])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    api.get('/api/catalog/options').then((o) => setPlatformNames(Object.fromEntries(o.platforms.map((p) => [p.id, p.name])))).catch(() => {})
  }, [])

  const set = (k, v) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v)
    else p.delete(k)
    setParams(p, { replace: k === 'release' ? false : true })
  }
  const boostNames = useMemo(() => Object.fromEntries((config?.pricing?.boosts ?? []).map((b) => [b.id, b.name])), [config])
  const counts = data?.counts ?? {}

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title="Review & delivery"
        subtitle="Approve releases, follow up on takedowns, record store delivery and fulfil team boosts. Fast-track and paid plans sort first."
        actions={<IconButton label="Refresh" onClick={load}><RefreshCw className={loading ? 'adm-spin' : ''} /></IconButton>}
      />

      <Tabs
        layoutId="adm-tabs"
        value={tab}
        onChange={(v) => set('tab', v === 'in_review' ? '' : v)}
        items={[
          ...STATUSES.map((s) => ({ ...s, badge: counts[s.value] || undefined })),
          { value: 'orders', label: 'Team boosts', badge: data?.teamOrders?.length || undefined },
        ]}
      />

      {error && <Callout tone="danger">{error}</Callout>}

      <Card pad={false} style={{ marginTop: 12 }} className={loading && data ? 'adm-dim' : ''}>
        {!data ? (
          <div className="ui-stack" style={{ padding: 20 }}>{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} h={64} r={14} />)}</div>
        ) : tab === 'orders' ? (
          <TeamOrders orders={data.teamOrders} boostNames={boostNames} onChanged={load} />
        ) : data.releases.length === 0 ? (
          <EmptyState icon={<Inbox />} title="Queue is clear" description={`No releases are ${STATUSES.find((s) => s.value === tab)?.label.toLowerCase()} right now.`} />
        ) : (
          <ul className="adm-list">
            {data.releases.map((r, i) => {
              const report = r.reviewReport
              return (
                <motion.li key={r.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.03, 0.3) }}>
                  <button type="button" className="adm-row" onClick={() => set('release', r.id)}>
                    <CoverThumb fileId={r.coverFileId} />
                    <div className="adm-row__main">
                      <b>{r.title || 'Untitled'}</b>
                      <span className="ui-faint ui-small">
                        {r.artists?.map((a) => a.name).join(', ')} · {r.type} · {r.trackCount} track{r.trackCount === 1 ? '' : 's'} · {r.account.name}{r.account.xUsername ? ` (@${r.account.xUsername})` : ''}
                      </span>
                    </div>
                    <div className="adm-row__badges">
                      {r.fastTrack && <Badge tone="lime" icon={<Zap />}>Fast-track</Badge>}
                      {r.account.plan !== 'free' && <Badge tone="primary">{r.account.plan}</Badge>}
                      {report?.ai && <Badge tone={report.ai.verdict === 'approve' ? 'success' : report.ai.verdict === 'reject' ? 'danger' : 'warning'}>AI: {report.ai.verdict.replace('_', ' ')}</Badge>}
                      {report && !report.ai && <Badge>Manual review</Badge>}
                      {!report && tab === 'in_review' && <Badge tone="warning" dot pulse>Reviewing</Badge>}
                      {tab !== 'in_review' && <StatusChip status={r.status} />}
                    </div>
                    <span className="ui-faint ui-tiny adm-row__when">{ago(r.submittedAt)}</span>
                    <ChevronRight className="adm-row__chev" aria-hidden="true" />
                  </button>
                </motion.li>
              )
            })}
          </ul>
        )}
      </Card>

      <ReviewPanel releaseId={openId} platformNames={platformNames} onClose={() => set('release', '')} onDecided={load} />
    </>
  )
}
