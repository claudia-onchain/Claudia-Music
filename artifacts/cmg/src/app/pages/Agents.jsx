import React, { useCallback, useEffect, useState } from 'react'
import { NavLink, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Bell, MessageSquarePlus, MessagesSquare, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import PageHeader from '../PageHeader.jsx'
import { Badge, Button, Callout, IconButton, Sheet, Skeleton, Stagger, StaggerItem, useToast } from '../../components/index.js'
import { api } from '../../lib/api.js'
import { useSession } from '../../lib/session.jsx'
import Chat from './agents/Chat.jsx'
import ApprovalsPanel from './agents/ApprovalsPanel.jsx'
import { AGENT_FALLBACK, agentIcon } from './agents/agentMeta.js'
import { startThread } from './agents/startThread.js'
import './agents/agents.css'

function timeAgo(iso) {
  const s = Math.max(1, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}


function ThreadList({ threads, agents, onNew, onDelete, onNavigate }) {
  if (!threads) {
    return <div className="ui-stack" style={{ '--gap': '8px' }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={58} r={14} />)}</div>
  }
  if (threads.length === 0) {
    return <p className="ui-small ui-muted threads__empty">No conversations yet. Pick an agent to start one.</p>
  }
  return (
    <ul className="threads">
      <AnimatePresence initial={false}>
        {threads.map((t) => {
          const a = agents?.find((x) => x.id === t.agent) ?? AGENT_FALLBACK[t.agent]
          const Icon = agentIcon(a?.icon)
          return (
            <motion.li key={t.id} layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }}>
              <NavLink to={`/app/agents/${t.id}`} className={({ isActive }) => `thread ${isActive ? 'is-active' : ''}`} onClick={onNavigate}>
                <span className={`agent-dot agent-dot--sm agent-dot--${a?.color ?? 'blue'}`} aria-hidden="true"><Icon /></span>
                <span className="thread__text">
                  <span className="thread__title">{t.title}</span>
                  <span className="thread__meta">{a?.name} · {timeAgo(t.updatedAt)}{t.busy ? ' · working' : ''}</span>
                </span>
              </NavLink>
              <IconButton label={`Delete “${t.title}”`} variant="ghost" size="sm" className="thread__del" onClick={() => onDelete(t)}><Trash2 /></IconButton>
            </motion.li>
          )
        })}
      </AnimatePresence>
      {onNew && <li><button type="button" className="thread thread--new" onClick={onNew}><Plus aria-hidden="true" /> New conversation</button></li>}
    </ul>
  )
}

function AgentPicker({ agents, aiEnabled, onStart, busy }) {
  return (
    <Stagger className="agent-grid" gap={0.08}>
      {(agents ?? [null, null, null]).map((a, i) => {
        if (!a) return <StaggerItem key={i}><Skeleton h={300} r={24} /></StaggerItem>
        const Icon = agentIcon(a.icon)
        return (
          <StaggerItem key={a.id}>
            <motion.article
              className={`agent-card agent-card--${a.color}`}
              whileHover={{ y: -6 }}
              transition={{ type: 'spring', stiffness: 300, damping: 22 }}
            >
              <div className="agent-card__glow" aria-hidden="true" />
              <div className={`agent-hero agent-dot--${a.color}`} aria-hidden="true"><Icon /></div>
              <h2 className="agent-card__name">{a.name}</h2>
              <p className="agent-card__tag">{a.tagline}</p>
              <ul className="agent-card__starters">
                {a.starters.slice(0, 3).map((s) => (
                  <li key={s}>
                    <button type="button" disabled={!aiEnabled || busy} onClick={() => onStart(a.id, s)}>
                      <span>{s}</span><ArrowRight aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
              <Button block variant={a.color === 'lime' ? 'ink' : 'primary'} icon={<MessageSquarePlus />} disabled={busy} loading={busy === a.id} onClick={() => onStart(a.id)}>
                Start a chat
              </Button>
            </motion.article>
          </StaggerItem>
        )
      })}
    </Stagger>
  )
}

export default function Agents() {
  const { threadId } = useParams()
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const toast = useToast()
  const { config, me } = useSession()
  const [catalog, setCatalog] = useState(null)
  const [threads, setThreads] = useState(null)
  const [sheet, setSheet] = useState(false)
  const [starting, setStarting] = useState(null)
  const [pending, setPending] = useState(me?.pendingActions ?? 0)
  const tab = params.get('tab')

  const loadThreads = useCallback(() => {
    api.get('/api/agents/threads').then((d) => setThreads(d.threads)).catch(() => setThreads([]))
  }, [])

  useEffect(() => {
    api.get('/api/agents').then(setCatalog).catch(() => setCatalog({ agents: Object.values(AGENT_FALLBACK).map((a) => ({ ...a, tagline: '', starters: [] })), enabled: false }))
    loadThreads()
  }, [loadThreads])

  useEffect(() => { setPending(me?.pendingActions ?? 0) }, [me?.pendingActions])

  const aiEnabled = Boolean(catalog?.enabled ?? config?.aiEnabled)
  const agents = catalog?.agents

  const start = async (agentId, prompt) => {
    setStarting(agentId)
    try {
      await startThread(nav, agentId, { prompt })
      loadThreads()
      setSheet(false)
    } catch (err) {
      toast.error(err)
    } finally {
      setStarting(null)
    }
  }

  const remove = async (t) => {
    try {
      await api.del(`/api/agents/threads/${t.id}`)
      setThreads((xs) => xs.filter((x) => x.id !== t.id))
      if (t.id === threadId) nav('/app/agents')
    } catch (err) {
      toast.error(err)
    }
  }

  const showApprovals = tab === 'approvals'
  const setTab = (v) => {
    const next = new URLSearchParams(params)
    if (v) next.set('tab', v)
    else next.delete('tab')
    setParams(next)
  }

  const sidebar = (
    <ThreadList
      threads={threads}
      agents={agents}
      onDelete={remove}
      onNavigate={() => setSheet(false)}
      onNew={threadId ? () => { setSheet(false); nav('/app/agents') } : undefined}
    />
  )

  return (
    <div className={`agents ${threadId ? 'agents--chat' : ''}`}>
      {!threadId && (
        <PageHeader
          eyebrow="Agentic"
          title="AI Agents"
          subtitle="Agents that work on your catalog, not just chat about it. They read your releases, fix drafts, plan campaigns and coach your career. Anything that costs credits or submits music waits for your OK."
          actions={(
            <>
              <Button variant="secondary" className="agents__threads-btn" icon={<MessagesSquare />} onClick={() => setSheet(true)}>Chats</Button>
              <Button variant={showApprovals ? 'primary' : 'secondary'} icon={<Bell />} onClick={() => setTab(showApprovals ? null : 'approvals')}>
                Approvals {pending > 0 && <Badge tone={showApprovals ? 'default' : 'accent'}>{pending}</Badge>}
              </Button>
            </>
          )}
        />
      )}

      <div className="agents__layout">
        <aside className="agents__side" aria-label="Conversations">
          <div className="agents__side-head">
            <span className="ui-eyebrow">Conversations</span>
            {threadId && <IconButton label="New conversation" variant="ghost" size="sm" onClick={() => nav('/app/agents')}><Plus /></IconButton>}
          </div>
          {sidebar}
        </aside>

        <main className="agents__main">
          {threadId ? (
            <Chat
              key={threadId}
              threadId={threadId}
              agents={agents}
              aiEnabled={aiEnabled}
              onThreadsChanged={loadThreads}
              onOpenThreads={() => setSheet(true)}
            />
          ) : (
            <div className="ui-stack" style={{ '--gap': '28px' }}>
              {catalog && !aiEnabled && (
                <Callout tone="warning" title="Agents need AI switched on.">
                  Enable <b>Replit AI Integrations → Anthropic</b> or add an <code>ANTHROPIC_API_KEY</code> secret, then restart. You can still browse past conversations and approvals.
                </Callout>
              )}
              <AnimatePresence mode="wait" initial={false}>
                {showApprovals ? (
                  <motion.section key="approvals" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="ui-stack" style={{ '--gap': '16px' }}>
                    <div className="ui-row">
                      <ShieldCheck aria-hidden="true" className="agents__shield" />
                      <div>
                        <h2 className="ui-h2">Approvals</h2>
                        <p className="ui-muted ui-small" style={{ margin: '4px 0 0' }}>Agents propose, you decide. Approving runs the action immediately.</p>
                      </div>
                    </div>
                    <ApprovalsPanel onCount={setPending} />
                  </motion.section>
                ) : (
                  <motion.div key="picker" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
                    <AgentPicker agents={agents} aiEnabled={aiEnabled} onStart={start} busy={starting} />
                    <section className="how">
                      <div className="how__step"><b>1</b><div><strong>Ask</strong><span>Tell an agent what you want in plain words.</span></div></div>
                      <div className="how__step"><b>2</b><div><strong>Watch it work</strong><span>See every tool it uses on your catalog, live.</span></div></div>
                      <div className="how__step"><b>3</b><div><strong>Approve</strong><span>Spending credits or submitting needs your tap.</span></div></div>
                    </section>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </main>
      </div>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Conversations">
        <div className="agents__sheet">
          {sidebar}
          {threadId && <Button block variant="secondary" icon={<Plus />} onClick={() => { setSheet(false); nav('/app/agents') }}>New conversation</Button>}
        </div>
      </Sheet>
    </div>
  )
}
