import React, { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Pencil, Plus, Split, Trash2 } from 'lucide-react'
import { Badge, Button, Callout, Card, Explicit, Field, IconButton, Input, Modal, useToast } from '../../../components/index.js'
import { api } from '../../../lib/api.js'

const COLORS = ['var(--primary)', 'var(--red)', '#c9a227', '#23905f', '#8a5cd6', '#2a9bb5', 'var(--ink)']
const total = (rows) => Math.round(rows.reduce((n, r) => n + (Number(r.share) || 0), 0) * 100) / 100

function SplitBar({ splits }) {
  if (!splits?.length) return <span className="ui-faint">–</span>
  return (
    <div style={{ minWidth: 160 }}>
      <div className="split-bar" role="img" aria-label={splits.map((s) => `${s.name} ${s.share}%`).join(', ')}>
        {splits.map((s, i) => <motion.span key={i} style={{ background: COLORS[i % COLORS.length] }} initial={{ width: 0 }} animate={{ width: `${s.share}%` }} transition={{ duration: 0.6, delay: i * 0.05 }} />)}
      </div>
      <div className="ui-tiny ui-muted" style={{ marginTop: 6 }}>{splits.map((s) => `${s.name} ${s.share}%`).join(' · ')}</div>
    </div>
  )
}

export function SplitEditor({ open, onClose, initial, title, onSave }) {
  const [rows, setRows] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState(null)
  React.useEffect(() => { if (open) { setRows(initial.length ? initial : [{ name: '', share: 100 }]); setErr(null) } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const sum = total(rows)
  const valid = rows.every((r) => r.name.trim() && Number(r.share) >= 0) && Math.abs(sum - 100) < 0.001
  const upd = (i, patch) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const even = () => {
    const n = rows.length
    const base = Math.floor((100 / n) * 100) / 100
    setRows(rows.map((r, i) => ({ ...r, share: i === 0 ? Math.round((100 - base * (n - 1)) * 100) / 100 : base })))
  }
  const save = async () => {
    setSaving(true)
    setErr(null)
    try {
      await onSave(rows.map((r) => ({
        name: r.name.trim(),
        share: Number(r.share),
        ...(r.email?.trim() ? { email: r.email.trim() } : {}),
        ...(r.wallet?.trim() ? { wallet: r.wallet.trim() } : {}),
        ...(r.role?.trim() ? { role: r.role.trim() } : {}),
      })))
      onClose()
    } catch (e) {
      setErr(e.message)
    } finally {
      setSaving(false)
    }
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={title}
      description="Splits decide how CMG pays this track's royalties out to collaborators. They don't change store credits and can be edited any time."
      footer={
        <>
          <Button variant="ghost" onClick={() => onSave([]).then(onClose).catch((e) => setErr(e.message))}>Clear splits</Button>
          <span className="ui-spacer" />
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={save} loading={saving} disabled={!valid}>Save splits</Button>
        </>
      }
    >
      <div className="ui-stack" style={{ '--gap': '12px' }}>
        <AnimatePresence initial={false}>
          {rows.map((r, i) => (
            <motion.div key={i} className="split-row" layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
              <Field label={i === 0 ? 'Name' : undefined}><Input aria-label="Name" value={r.name} maxLength={100} placeholder="Collaborator name" onChange={(e) => upd(i, { name: e.target.value })} data-autofocus={i === 0 || undefined} /></Field>
              <Field label={i === 0 ? 'Email or Solana wallet' : undefined}>
                <Input aria-label="Email or wallet" value={r.email || r.wallet || ''} maxLength={200} placeholder="name@email.com or wallet" onChange={(e) => {
                  const v = e.target.value
                  upd(i, /@/.test(v) || !v ? { email: v, wallet: '' } : { wallet: v, email: '' })
                }} />
              </Field>
              <Field label={i === 0 ? 'Role' : undefined}><Input aria-label="Role" value={r.role || ''} maxLength={40} placeholder="Producer, co-writer…" onChange={(e) => upd(i, { role: e.target.value })} /></Field>
              <Field label={i === 0 ? 'Share %' : undefined}><Input aria-label="Share percent" type="number" min={0} max={100} step="0.01" value={r.share} onChange={(e) => upd(i, { share: e.target.value })} /></Field>
              <IconButton label="Remove collaborator" variant="ghost" disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, j) => j !== i))}><Trash2 size={17} /></IconButton>
            </motion.div>
          ))}
        </AnimatePresence>
        <div className="ui-row">
          <Button variant="soft" size="sm" icon={<Plus size={16} />} onClick={() => setRows([...rows, { name: '', share: 0 }])}>Add collaborator</Button>
          <Button variant="ghost" size="sm" onClick={even}>Split evenly</Button>
          <span className="ui-spacer" />
          <span className="split-total">Total <Badge tone={Math.abs(sum - 100) < 0.001 ? 'success' : 'danger'}>{sum}%</Badge></span>
        </div>
        <SplitBar splits={rows.filter((r) => Number(r.share) > 0).map((r) => ({ ...r, name: r.name || '…', share: Number(r.share) }))} />
        {err && <Callout tone="danger">{err}</Callout>}
      </div>
    </Modal>
  )
}

export default function SplitTab({ release, onChanged }) {
  const toast = useToast()
  const [editing, setEditing] = useState(null) // 'all' | track
  const saveAll = async (splits) => {
    await api.put(`/api/releases/${release.id}/splits`, { splits })
    toast.success(splits.length ? 'Splits saved for all tracks' : 'Splits cleared')
    onChanged()
  }
  const saveTrack = (t) => async (splits) => {
    await api.put(`/api/tracks/${t.id}/splits`, { splits })
    toast.success('Splits saved')
    onChanged()
  }
  return (
    <Card>
      <div className="ui-table-wrap">
        <table className="ui-table">
          <thead>
            <tr>
              <th style={{ width: 50 }} />
              <th>Track</th>
              <th>ISRC</th>
              <th>Split</th>
              <th style={{ textAlign: 'right' }}><Button size="sm" icon={<Split size={15} />} onClick={() => setEditing('all')}>Split all tracks</Button></th>
            </tr>
          </thead>
          <tbody>
            {release.tracks.map((t, i) => (
              <tr key={t.id}>
                <td className="track-row__n">{i + 1}</td>
                <td><div className="track-row__title">{t.title || 'Untitled'}</div><div className="track-row__sub">{t.explicit && <Explicit />}{t.artists?.map((a) => a.name).join(', ')}</div></td>
                <td style={{ fontVariantNumeric: 'tabular-nums' }}>{t.isrc || <span className="ui-faint">Assigned at delivery</span>}</td>
                <td><SplitBar splits={t.splits} /></td>
                <td style={{ textAlign: 'right' }}><IconButton label={`Edit splits for ${t.title}`} onClick={() => setEditing(t)}><Pencil size={16} /></IconButton></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="wiz-note" style={{ marginTop: 16 }}>Royalties are split after CMG's 0% commission: collaborators get exactly the share you set here.</p>
      <SplitEditor
        open={editing === 'all'}
        onClose={() => setEditing(null)}
        title="Split all tracks"
        initial={release.tracks[0]?.splits ?? []}
        onSave={saveAll}
      />
      {editing && editing !== 'all' && (
        <SplitEditor open onClose={() => setEditing(null)} title={`Splits · ${editing.title || 'Untitled'}`} initial={editing.splits ?? []} onSave={saveTrack(editing)} />
      )}
    </Card>
  )
}
