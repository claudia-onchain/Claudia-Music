import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CheckCircle2, Coins } from 'lucide-react'
import { api } from '../../../lib/api.js'
import { Badge, Button, Callout, Field, Modal, Select, Skeleton } from '../../../components/index.js'
import { FULFILLMENT, iconFor } from './icons.js'

// Confirm-and-buy dialog for one boost. Release-scoped boosts need a release picked first.
export default function PurchaseModal({ boost, credits, onClose, onBought, onNeedCredits, defaultReleaseId }) {
  const [releases, setReleases] = useState(null)
  const [releaseId, setReleaseId] = useState(defaultReleaseId ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [done, setDone] = useState(null)

  useEffect(() => {
    if (!boost) return
    setError(null)
    setDone(null)
    setReleaseId(defaultReleaseId ?? '')
    if (boost.scope === 'release') {
      api.get('/api/releases').then((r) => setReleases(r.releases.filter((x) => !['taken_down', 'rejected'].includes(x.status)))).catch((e) => setError(e.message))
    }
  }, [boost, defaultReleaseId])

  if (!boost) return null
  const Icon = iconFor(boost.icon)
  const f = FULFILLMENT[boost.fulfillment] ?? FULFILLMENT.team
  const short = credits < boost.price
  const needsRelease = boost.scope === 'release'

  const buy = async () => {
    setBusy(true)
    setError(null)
    try {
      const r = await api.post('/api/boosts/purchase', { boostId: boost.id, releaseId: needsRelease ? releaseId : null })
      setDone(r.order)
      onBought?.(r)
    } catch (err) {
      if (err.status === 402) {
        onNeedCredits?.()
        return
      }
      setError(err.status === 503 ? 'This boost is made by CMG’s AI agents, which aren’t switched on yet. Nothing was charged.' : err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={Boolean(boost)} onClose={onClose} title={done ? 'Boost on its way' : boost.name}>
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.div key="ok" className="bst-done" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
            <motion.div className="bst-done__icon" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}><CheckCircle2 /></motion.div>
            <p className="ui-muted" style={{ margin: 0 }}>
              {done.status === 'done' ? 'It’s already active.' : boost.fulfillment === 'agent' ? 'Agents are working on it. It appears under “Your boosts” in a few minutes.' : 'The CMG team has it in their queue. You’ll see the status change below.'}
            </p>
            <Button onClick={onClose}>Got it</Button>
          </motion.div>
        ) : (
          <motion.div key="form" className="ui-stack" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="bst-confirm">
              <span className="bst-card__icon"><Icon aria-hidden="true" /></span>
              <div style={{ minWidth: 0 }}>
                <p style={{ margin: '0 0 8px', lineHeight: 1.55 }}>{boost.blurb}</p>
                <Badge tone={f.tone}>{f.label}</Badge>
              </div>
            </div>
            {needsRelease && (
              <Field label="For which release?" required>
                {releases === null ? <Skeleton h={50} r={12} /> : (
                  <Select
                    value={releaseId}
                    onChange={(e) => setReleaseId(e.target.value)}
                    placeholder={releases.length ? 'Choose a release' : 'No releases yet'}
                    options={releases.map((r) => ({ value: r.id, label: `${r.title || 'Untitled'} · ${r.type}` }))}
                  />
                )}
              </Field>
            )}
            <div className="bst-total">
              <span>Cost</span>
              <strong><Coins aria-hidden="true" /> {boost.price} credit{boost.price === 1 ? '' : 's'}</strong>
              {boost.price < boost.credits && <s className="ui-faint">{boost.credits}</s>}
            </div>
            <div className="ui-row ui-small ui-muted" style={{ justifyContent: 'space-between' }}>
              <span>Your balance</span>
              <span>{credits} → <b style={{ color: short ? 'var(--danger)' : 'var(--text)' }}>{credits - boost.price}</b></span>
            </div>
            {short && <Callout tone="warning">You need {boost.price - credits} more credit{boost.price - credits === 1 ? '' : 's'}.</Callout>}
            {error && <Callout tone="danger">{error}</Callout>}
            <div className="ui-modal__foot" style={{ marginTop: 4 }}>
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              {short
                ? <Button onClick={onNeedCredits} icon={<Coins />}>Buy credits</Button>
                : <Button onClick={buy} loading={busy} disabled={needsRelease && !releaseId}>Buy for {boost.price} credit{boost.price === 1 ? '' : 's'}</Button>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  )
}
