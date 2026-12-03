import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence } from 'motion/react'
import { Inbox } from 'lucide-react'
import { EmptyState, Segmented, Skeleton } from '../../../components/index.js'
import { api } from '../../../lib/api.js'
import ApprovalCard from './ApprovalCard.jsx'

// Inbox of agent proposals. Used on the Agents page (?tab=approvals) and on Home.
// <ApprovalsPanel limit={3} compact showFilter onCount={(n) => …} />
export default function ApprovalsPanel({ limit, compact, showFilter = true, onCount, emptyHint = true }) {
  const [filter, setFilter] = useState('pending')
  const [actions, setActions] = useState(null)
  const [error, setError] = useState(null)
  const countRef = useRef(onCount)
  countRef.current = onCount

  const load = useCallback(async () => {
    try {
      const { actions: rows } = await api.get(`/api/actions${filter === 'pending' ? '?status=pending' : ''}`)
      setActions(rows)
      setError(null)
    } catch (err) {
      setError(err.message)
      setActions([])
    }
  }, [filter])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (actions && filter === 'pending') countRef.current?.(actions.filter((r) => r.status === 'pending').length)
  }, [actions, filter])

  const update = (a) => setActions((rows) => rows.map((r) => (r.id === a.id ? a : r)))

  const shown = actions ? (limit ? actions.slice(0, limit) : actions) : null
  return (
    <div className="ui-stack" style={{ '--gap': '12px' }}>
      {showFilter && (
        <Segmented value={filter} onChange={setFilter} aria-label="Filter approvals" options={[{ value: 'pending', label: 'Waiting' }, { value: 'all', label: 'History' }]} />
      )}
      {error && <div className="ui-small" style={{ color: 'var(--danger)' }}>{error}</div>}
      {!shown && <><Skeleton h={120} r={18} /><Skeleton h={120} r={18} /></>}
      {shown && shown.length === 0 && emptyHint && (
        <EmptyState
          icon={<Inbox />}
          title={filter === 'pending' ? 'Nothing waiting on you' : 'No proposals yet'}
          description="When an agent wants to spend credits or submit a release, it asks here first. Nothing happens until you approve."
        />
      )}
      <AnimatePresence initial={false}>
        {shown?.map((a) => <ApprovalCard key={a.id} action={a} onChange={update} compact={compact} />)}
      </AnimatePresence>
      {limit && actions && actions.length > limit && (
        <Link className="ui-link ui-small" to="/app/agents?tab=approvals">See all {actions.length}</Link>
      )}
    </div>
  )
}
