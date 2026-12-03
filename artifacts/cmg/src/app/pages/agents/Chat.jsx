import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowUp, Check, ChevronDown, Disc3, History, MoreHorizontal, RotateCcw, Square, Trash2, TriangleAlert, X } from 'lucide-react'
import { Avatar, Button, Callout, IconButton, Menu, Skeleton, useToast } from '../../../components/index.js'
import { api, streamSSE } from '../../../lib/api.js'
import { useSession } from '../../../lib/session.jsx'
import Markdown from './Markdown.jsx'
import ApprovalCard from './ApprovalCard.jsx'
import { AGENT_FALLBACK, agentIcon, toolLabel } from './agentMeta.js'

let uid = 0
const nextId = () => `local-${++uid}`

// Merge the stored transcript and the thread's actions into one timeline, ordered by time.
function buildItems(messages, actions) {
  const rows = [
    ...messages.map((m, i) => ({ ...m, _t: new Date(m.at).getTime(), _i: i })),
    ...actions.map((a, i) => ({ role: 'action', action: a, _t: new Date(a.createdAt).getTime(), _i: 10_000 + i })),
  ].sort((a, b) => a._t - b._t || a._i - b._i)
  return rows.map((r) => {
    if (r.role === 'user') return { id: nextId(), kind: 'user', text: r.text }
    if (r.role === 'assistant') return { id: nextId(), kind: 'assistant', text: r.text }
    if (r.role === 'tool') return { id: nextId(), kind: 'tool', name: r.name, status: r.ok ? 'ok' : 'error' }
    return { id: r.action.id, kind: 'action', action: r.action }
  })
}

// Consecutive tool rows render together as one activity timeline.
function groupItems(items) {
  const out = []
  for (const it of items) {
    const prev = out.at(-1)
    if (it.kind === 'tool' && prev?.kind === 'tools') prev.tools.push(it)
    else if (it.kind === 'tool') out.push({ kind: 'tools', id: `g-${it.id}`, tools: [it] })
    else out.push(it)
  }
  return out
}

function ToolTimeline({ tools, live }) {
  const [open, setOpen] = useState(null)
  const reduce = useReducedMotion()
  const running = tools.some((t) => t.status === 'running')
  return (
    <motion.div className="tl" layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
      <div className="tl__head">
        <span className={`tl__pulse ${running ? 'is-running' : ''}`} aria-hidden="true" />
        <span>{running ? 'Working on it' : `Used ${tools.length} tool${tools.length === 1 ? '' : 's'}`}</span>
      </div>
      <ol className="tl__list">
        <AnimatePresence initial={!live ? false : undefined}>
          {tools.map((t) => (
            <motion.li
              key={t.id}
              className={`tl__row tl__row--${t.status}`}
              initial={reduce ? false : { opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.25 }}
            >
              <span className="tl__icon" aria-hidden="true">
                {t.status === 'running' ? <span className="tl__spin" /> : t.status === 'ok' ? <Check /> : <X />}
              </span>
              <div className="tl__text">
                <button type="button" className="tl__label" disabled={!t.preview} aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? null : t.id)}>
                  {toolLabel(t.name)}
                  {t.status === 'error' && <span className="tl__err"> · didn’t work</span>}
                  {t.preview && <ChevronDown className={`tl__chev ${open === t.id ? 'is-open' : ''}`} aria-hidden="true" />}
                </button>
                <AnimatePresence initial={false}>
                  {open === t.id && t.preview && (
                    <motion.pre className="tl__preview" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                      {prettyPreview(t.preview)}
                    </motion.pre>
                  )}
                </AnimatePresence>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
    </motion.div>
  )
}

function prettyPreview(p) {
  try {
    return JSON.stringify(JSON.parse(p), null, 2)
  } catch {
    return p
  }
}

function Bubble({ item, agent, user }) {
  const Icon = agentIcon(agent?.icon)
  if (item.kind === 'user') {
    return (
      <motion.div className="msg msg--user" initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }}>
        <div className="msg__bubble">{item.text}</div>
        <Avatar name={user?.displayName} src={user?.avatarUrl} size={30} />
      </motion.div>
    )
  }
  if (item.kind === 'error') {
    return (
      <motion.div className="msg msg--assistant" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        <div className={`agent-dot agent-dot--${agent?.color ?? 'blue'}`} aria-hidden="true"><Icon /></div>
        <div className="msg__error" role="alert">
          <TriangleAlert aria-hidden="true" />
          <div>{item.text}{item.link && <> · <Link className="ui-link" to={item.link.to}>{item.link.label}</Link></>}</div>
        </div>
      </motion.div>
    )
  }
  return (
    <motion.div className="msg msg--assistant" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
      <div className={`agent-dot agent-dot--${agent?.color ?? 'blue'}`} aria-hidden="true"><Icon /></div>
      <div className="msg__body">
        <Markdown text={item.text} />
        {item.streaming && <span className="caret" aria-hidden="true" />}
      </div>
    </motion.div>
  )
}

function Thinking({ agent }) {
  const Icon = agentIcon(agent?.icon)
  return (
    <motion.div className="msg msg--assistant" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-live="polite">
      <div className={`agent-dot agent-dot--${agent?.color ?? 'blue'}`} aria-hidden="true"><Icon /></div>
      <div className="thinking"><span /><span /><span /><em className="sr-only">Thinking</em></div>
    </motion.div>
  )
}

function Composer({ onSend, onStop, sending, disabled, placeholder }) {
  const [text, setText] = useState('')
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(200, el.scrollHeight)}px`
  }, [text])
  const submit = (e) => {
    e?.preventDefault()
    const t = text.trim()
    if (!t || sending || disabled) return
    onSend(t)
    setText('')
  }
  return (
    <form className="composer" onSubmit={submit}>
      <label htmlFor="agent-composer" className="sr-only">Message</label>
      <textarea
        id="agent-composer"
        ref={ref}
        rows={1}
        value={text}
        maxLength={8000}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e)
        }}
      />
      {sending ? (
        <IconButton label="Stop" className="composer__send composer__send--stop" onClick={onStop}><Square /></IconButton>
      ) : (
        <IconButton label="Send" className="composer__send" disabled={!text.trim() || disabled} onClick={submit}><ArrowUp /></IconButton>
      )}
    </form>
  )
}

export default function Chat({ threadId, agents, aiEnabled, onThreadsChanged, onOpenThreads }) {
  const nav = useNavigate()
  const toast = useToast()
  const { user, refresh } = useSession()
  const [params, setParams] = useSearchParams()
  const [thread, setThread] = useState(null)
  const [items, setItems] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [sending, setSending] = useState(false)
  const abortRef = useRef(null)
  const scroller = useRef(null)
  const stick = useRef(true)
  const autoPrompted = useRef(false)

  const agent = useMemo(() => {
    if (!thread) return null
    return agents?.find((a) => a.id === thread.agent) ?? AGENT_FALLBACK[thread.agent]
  }, [agents, thread])

  const load = useCallback(async () => {
    try {
      const data = await api.get(`/api/agents/threads/${threadId}`)
      setThread(data.thread)
      setItems(buildItems(data.messages, data.actions))
      setLoadError(null)
      return data
    } catch (err) {
      setLoadError(err.status === 404 ? 'This conversation doesn’t exist anymore.' : err.message)
      return null
    }
  }, [threadId])

  useEffect(() => {
    setThread(null)
    setItems(null)
    autoPrompted.current = false
    load()
  }, [load])

  // Abort any in-flight stream on real unmount / thread switch.
  useEffect(() => () => abortRef.current?.abort(), [threadId])

  // If the server says a previous reply is still running, poll until it settles.
  useEffect(() => {
    if (!thread?.busy || sending) return undefined
    const t = setTimeout(load, 3500)
    return () => clearTimeout(t)
  }, [thread, sending, load])

  // Keep the newest content in view while the user is at the bottom.
  useEffect(() => {
    const el = scroller.current
    if (el && stick.current) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [items, sending])
  const onScroll = () => {
    const el = scroller.current
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120
  }

  const patchLast = (fn) => setItems((xs) => fn([...(xs ?? [])]))

  const send = useCallback(async (text) => {
    if (!text || sending) return
    stick.current = true
    setSending(true)
    const ac = new AbortController()
    abortRef.current = ac
    setItems((xs) => [...(xs ?? []), { id: nextId(), kind: 'user', text }])
    let mutated = false
    const onEvent = (event, data) => {
      if (event === 'text') {
        patchLast((xs) => {
          const last = xs.at(-1)
          if (last?.kind === 'assistant' && last.streaming) xs[xs.length - 1] = { ...last, text: last.text + data.delta }
          else xs.push({ id: nextId(), kind: 'assistant', text: data.delta, streaming: true })
          return xs
        })
      } else if (event === 'tool_start') {
        patchLast((xs) => {
          const last = xs.at(-1)
          if (last?.kind === 'assistant' && last.streaming) xs[xs.length - 1] = { ...last, streaming: false }
          xs.push({ id: data.id, kind: 'tool', name: data.name, status: 'running', live: true })
          return xs
        })
      } else if (event === 'tool_result') {
        patchLast((xs) => xs.map((x) => (x.kind === 'tool' && x.id === data.id ? { ...x, status: data.ok ? 'ok' : 'error', preview: data.preview } : x)))
      } else if (event === 'action_pending') {
        patchLast((xs) => [...xs, { id: data.action.id, kind: 'action', action: data.action }])
        refresh().catch(() => {})
      } else if (event === 'done') {
        mutated = Boolean(data?.mutated)
      } else if (event === 'error') {
        patchLast((xs) => [...xs, { id: nextId(), kind: 'error', text: data?.message || 'The agent hit a problem.' }])
      }
    }
    try {
      await streamSSE(`/api/agents/threads/${threadId}/messages`, { text }, onEvent, { signal: ac.signal })
    } catch (err) {
      if (err?.name !== 'AbortError') {
        const link = err.status === 429 ? { to: '/app/boosts', label: 'See plans' } : null
        const msg = err.status === 409 ? 'The agent is still finishing your previous message. Give it a moment.' : err.message
        patchLast((xs) => [...xs, { id: nextId(), kind: 'error', text: msg, link }])
      } else {
        patchLast((xs) => [...xs, { id: nextId(), kind: 'error', text: 'Stopped. The agent may still finish in the background; refresh to see its reply.' }])
      }
    } finally {
      patchLast((xs) => xs.map((x) => (x.streaming || x.status === 'running' ? { ...x, streaming: false, status: x.status === 'running' ? 'error' : x.status } : x)))
      setSending(false)
      abortRef.current = null
      onThreadsChanged?.()
      refresh().catch(() => {})
      if (mutated) {
        toast.success('Your catalog was updated', {
          body: thread?.releaseId ? <Link className="ui-link" to={`/app/releases/${thread.releaseId}`}>Open the release</Link> : 'Changes are already saved.',
        })
      }
    }
  }, [sending, threadId, refresh, onThreadsChanged, toast, thread])

  // ?prompt=… → send once on an empty conversation (deferred so StrictMode's double-mount doesn't abort it).
  useEffect(() => {
    const prompt = params.get('prompt')
    if (!prompt || !items || items.length > 0 || autoPrompted.current || !aiEnabled) return undefined
    const t = setTimeout(() => {
      autoPrompted.current = true
      const next = new URLSearchParams(params)
      next.delete('prompt')
      setParams(next, { replace: true })
      send(prompt.slice(0, 8000))
    }, 0)
    return () => clearTimeout(t)
  }, [params, items, aiEnabled, send, setParams])

  const del = async () => {
    try {
      await api.del(`/api/agents/threads/${threadId}`)
      onThreadsChanged?.()
      nav('/app/agents')
    } catch (err) {
      toast.error(err)
    }
  }

  const updateAction = (a) => setItems((xs) => xs.map((x) => (x.kind === 'action' && x.id === a.id ? { ...x, action: a } : x)))

  if (loadError) {
    return (
      <div className="chat chat--center">
        <Callout tone="warning" title="Can’t open this chat.">{loadError}</Callout>
        <Button variant="secondary" to="/app/agents">Back to agents</Button>
      </div>
    )
  }

  const Icon = agentIcon(agent?.icon)
  const grouped = items ? groupItems(items) : null
  const showThinking = sending && items?.at(-1)?.kind === 'user'
  const empty = items && items.length === 0

  return (
    <section className="chat" aria-label="Conversation">
      <header className="chat__head">
        {onOpenThreads && <IconButton label="Conversations" variant="ghost" className="chat__threads-btn" onClick={onOpenThreads}><History /></IconButton>}
        <div className={`agent-dot agent-dot--lg agent-dot--${agent?.color ?? 'blue'}`} aria-hidden="true">{thread ? <Icon /> : null}</div>
        <div className="chat__title">
          {thread ? (
            <>
              <strong>{agent?.name}</strong>
              <span title={thread.title}>{thread.title}</span>
            </>
          ) : (
            <><Skeleton w={140} h={14} /><Skeleton w={220} h={12} style={{ marginTop: 6 }} /></>
          )}
        </div>
        {thread?.releaseId && (
          <Button size="sm" variant="soft" icon={<Disc3 />} to={`/app/releases/${thread.releaseId}`} className="chat__release">Release</Button>
        )}
        <Menu
          trigger={(p) => <IconButton {...p} label="Conversation options" variant="ghost"><MoreHorizontal /></IconButton>}
          items={[
            { label: 'Reload', icon: <RotateCcw />, onClick: load },
            { separator: true },
            { label: 'Delete conversation', icon: <Trash2 />, danger: true, onClick: del },
          ]}
        />
      </header>

      <div className="chat__scroll" ref={scroller} onScroll={onScroll}>
        <div className="chat__inner">
          {!items && (
            <div className="ui-stack" style={{ '--gap': '18px' }}>
              <Skeleton h={54} w="62%" r={18} style={{ alignSelf: 'flex-end' }} />
              <Skeleton h={120} r={18} />
              <Skeleton h={54} w="48%" r={18} style={{ alignSelf: 'flex-end' }} />
            </div>
          )}

          {empty && agent && (
            <motion.div className="chat__intro" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <div className={`agent-hero agent-dot--${agent.color}`} aria-hidden="true"><Icon /></div>
              <h2 className="ui-h2">{agent.name}</h2>
              <p className="ui-muted">{agent.tagline}</p>
              {aiEnabled && agent.starters?.length > 0 && (
                <div className="starters">
                  {agent.starters.map((s, i) => (
                    <motion.button
                      key={s}
                      type="button"
                      className="starter"
                      onClick={() => send(s)}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.08 + i * 0.05 }}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      {s}
                    </motion.button>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {thread?.busy && !sending && (
            <Callout tone="info" title="Still working.">The agent is finishing a previous reply. This updates automatically.</Callout>
          )}

          {grouped?.map((g) => {
            if (g.kind === 'tools') return <ToolTimeline key={g.id} tools={g.tools} live={g.tools.some((t) => t.live)} />
            if (g.kind === 'action') return <ApprovalCard key={g.id} action={g.action} onChange={updateAction} />
            return <Bubble key={g.id} item={g} agent={agent} user={user} />
          })}
          <AnimatePresence>{showThinking && <Thinking key="thinking" agent={agent} />}</AnimatePresence>
        </div>
      </div>

      <div className="chat__foot">
        {!aiEnabled && (
          <Callout tone="warning" title="Agents are offline.">AI isn’t configured on this server yet, so you can read past chats but not send new messages.</Callout>
        )}
        {aiEnabled && items && items.length > 0 && !sending && agent?.starters?.length > 0 && (
          <div className="starters starters--inline" aria-label="Suggestions">
            {agent.starters.slice(0, 3).map((s) => <button key={s} type="button" className="starter starter--sm" onClick={() => send(s)}>{s}</button>)}
          </div>
        )}
        <Composer
          onSend={send}
          onStop={() => abortRef.current?.abort()}
          sending={sending}
          disabled={!aiEnabled || !thread}
          placeholder={agent ? `Message ${agent.name}…` : 'Message…'}
        />
        <p className="chat__fine">Agents can edit drafts. Anything that spends credits or submits music waits for your approval.</p>
      </div>
    </section>
  )
}

