import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Bot, Check, KeyRound } from 'lucide-react'
import { Button, Callout, Card, Logo, Skeleton, useToast } from '../components/index.js'
import { useSession } from '../lib/session.jsx'
import { api } from '../lib/api.js'
import './pages/developer.css'

// /claim/:token — the link a self-registered agent sends its human. Claiming makes the person the
// owner of record: the agent's releases move into their catalog and live keys unlock.
export default function Claim() {
  const { token } = useParams()
  const { user } = useSession()
  const nav = useNavigate()
  const toast = useToast()
  const [info, setInfo] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.get(`/api/developer/claim/${encodeURIComponent(token)}`).then(setInfo).catch((err) => setError(err.message))
  }, [token])

  const claim = async () => {
    setBusy(true)
    try {
      const { agent } = await api.post('/api/developer/claim', { token })
      toast.success(`${agent.name} is now yours`, { body: 'Issue a live key when you’re ready to publish for real.' })
      nav(`/app/developer/${agent.id}`, { replace: true })
    } catch (err) {
      toast.error(err)
      setBusy(false)
    }
  }

  return (
    <div className="dev-claim">
      <Card className="dev-claim__card">
        <Logo />
        {error ? (
          <>
            <h1 className="ui-h2" style={{ margin: 0 }}>This link doesn’t work</h1>
            <Callout tone="warning">{error}. Ask your agent for a fresh claim link (it can call POST /api/v1/agents/claim-link).</Callout>
            <Button to="/" variant="ghost">Back to CMG</Button>
          </>
        ) : !info ? (
          <><Skeleton h={28} w="70%" /><Skeleton h={72} r={14} /><Skeleton h={44} r={999} /></>
        ) : (
          <>
            <div>
              <div className="ui-eyebrow">Claim an agent</div>
              <h1 className="ui-h2" style={{ margin: '6px 0 0' }}>An agent wants you as its owner</h1>
            </div>
            <div className="dev-claim__agent">
              <span className="dev-agent__icon"><Bot aria-hidden="true" /></span>
              <div style={{ minWidth: 0 }}>
                <div className="dev-agent__name">{info.agent.name}</div>
                <div className="ui-tiny ui-muted">{info.agent.description || 'Registered with its own keypair'} · {info.releases} draft release{info.releases === 1 ? '' : 's'}</div>
              </div>
            </div>
            <ul>
              <li>You become the owner of record. Royalties from its releases are paid to you.</li>
              <li>Its test releases move into your account, and you can issue live keys.</li>
              <li>By default it must ask you before submitting to stores or spending credits.</li>
            </ul>
            {user ? (
              <Button block size="lg" icon={<Check />} loading={busy} onClick={claim}>Claim {info.agent.name}</Button>
            ) : (
              <Button block size="lg" icon={<KeyRound />} to={`/login?next=${encodeURIComponent(`/claim/${token}`)}`}>Sign in to claim</Button>
            )}
            <p className="ui-tiny ui-muted" style={{ margin: 0 }}>Only claim agents you run or trust. You can delete it any time under Agents &amp; API.</p>
          </>
        )}
      </Card>
    </div>
  )
}
