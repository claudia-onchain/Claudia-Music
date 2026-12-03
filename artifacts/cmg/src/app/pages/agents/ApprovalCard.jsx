import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Check, Coins, Rocket, ShieldCheck, Sparkles, X } from 'lucide-react'
import { Button, StatusChip, useToast } from '../../../components/index.js'
import { api } from '../../../lib/api.js'
import { useSession } from '../../../lib/session.jsx'
import { ACTION_TITLES } from './agentMeta.js'

const KIND_ICONS = { purchase_boost: Sparkles, submit_release: Rocket, agent_purchase_boost: Sparkles, agent_submit_release: Rocket }

// Human-in-the-loop card for an agent-proposed action. The server only executes on approve.
// <ApprovalCard action={publicAction} onChange={(updated) => …} compact />
export default function ApprovalCard({ action, onChange, compact }) {
  const { refresh } = useSession()
  const toast = useToast()
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState(null)
  const Icon = KIND_ICONS[action.kind] ?? ShieldCheck
  const pending = action.status === 'pending'

  const decide = async (decision) => {
    setBusy(decision)
    setError(null)
    try {
      const { action: updated } = await api.post(`/api/actions/${action.id}/${decision}`)
      onChange?.(updated)
      if (updated.status === 'executed') toast.success(/submit_release$/.test(action.kind) ? 'Release submitted for review' : 'Done — boost is on its way')
      else if (updated.status === 'rejected') toast.info('Declined. The agent won’t do it.')
    } catch (err) {
      if (err.status === 402) setError({ credits: true, message: err.message })
      else setError({ message: err.message })
      // the server marks the action failed when execution throws
      if (err.status !== 404) onChange?.({ ...action, status: 'failed', result: { error: err.message } })
    } finally {
      setBusy(null)
      refresh().catch(() => {})
    }
  }

  return (
    <motion.div
      layout
      className={`approval ${pending ? 'approval--pending' : `approval--${action.status}`} ${compact ? 'approval--compact' : ''}`}
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
    >
      <div className="approval__icon" aria-hidden="true"><Icon /></div>
      <div className="approval__body">
        <div className="approval__top">
          <span className="ui-eyebrow">{pending ? 'Needs your approval' : 'Agent proposal'}{action.agentName ? ` · ${action.agentName}` : ''}</span>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={action.status} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}>
              <StatusChip status={action.status} label={pending ? 'Waiting' : undefined} />
            </motion.span>
          </AnimatePresence>
        </div>
        <div className="approval__title">{ACTION_TITLES[action.kind] ?? action.kind}</div>
        <p className="approval__summary">{action.summary}</p>
        <div className="approval__meta">
          {action.costCredits > 0 ? (
            <span className="approval__cost"><Coins aria-hidden="true" /> {action.costCredits} credit{action.costCredits === 1 ? '' : 's'}</span>
          ) : (
            <span className="approval__cost approval__cost--free">No credits</span>
          )}
          {action.input?.releaseId && <Link className="ui-link ui-small" to={`/app/releases/${action.input.releaseId}`}>View release</Link>}
        </div>
        {error && (
          <div className="approval__error" role="alert">
            {error.message}
            {error.credits && <> · <Link className="ui-link" to="/app/boosts">Get credits</Link></>}
          </div>
        )}
        {action.status === 'failed' && !error && action.result?.error && <div className="approval__error">{action.result.error}</div>}
        {pending && (
          <div className="approval__actions">
            <Button size="sm" icon={<Check />} loading={busy === 'approve'} disabled={Boolean(busy)} onClick={() => decide('approve')}>Approve</Button>
            <Button size="sm" variant="ghost" icon={<X />} loading={busy === 'reject'} disabled={Boolean(busy)} onClick={() => decide('reject')}>Decline</Button>
          </div>
        )}
      </div>
    </motion.div>
  )
}
