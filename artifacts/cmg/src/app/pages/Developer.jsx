import React, { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  BookOpen, Bot, Check, Copy, FileCode2, FlaskConical, KeyRound, Plus, PlugZap, Radio, ShieldCheck, Sparkles, Trash2, Wallet, Webhook,
} from 'lucide-react'
import PageHeader from '../PageHeader.jsx'
import {
  Badge, Button, Callout, Card, Checkbox, EmptyState, Field, Input, Modal, Segmented, Skeleton, Stagger, StaggerItem, StatusChip, Textarea, useToast,
} from '../../components/index.js'
import { api } from '../../lib/api.js'
import { useSession } from '../../lib/session.jsx'
import ApprovalCard from './agents/ApprovalCard.jsx'
import './developer.css'

// The canonical origin from the server (PUBLIC_ORIGIN), so snippets are right behind proxies and previews.
let publicOrigin = null
const origin = () => publicOrigin || window.location.origin
const ago = (d) => {
  if (!d) return 'Never'
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000)
  if (s < 60) return 'Just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < 86400) return `${Math.round(s / 3600)} h ago`
  return new Date(d).toLocaleDateString()
}

function CopyText({ text, label = 'Copy' }) {
  const [done, setDone] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setDone(true)
      setTimeout(() => setDone(false), 1500)
    } catch { /* clipboard blocked */ }
  }
  return (
    <button type="button" className="dev-copy" onClick={copy} aria-label={label}>
      {done ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
    </button>
  )
}

function Snippet({ children }) {
  return (
    <div className="dev-snippet">
      <pre><code>{children}</code></pre>
      <CopyText text={children} label="Copy snippet" />
    </div>
  )
}

// ------------------------------------------------------------------ list
function ConnectCard() {
  const rows = [
    [Radio, 'REST API', `${origin()}/api/v1`],
    [PlugZap, 'MCP server', `${origin()}/mcp`],
  ]
  return (
    <Card className="dev-connect">
      <div className="dev-connect__rows">
        {rows.map(([Icon, label, value]) => (
          <div key={label} className="dev-connect__row">
            <span className="dev-connect__icon"><Icon aria-hidden="true" /></span>
            <div style={{ minWidth: 0 }}>
              <div className="ui-tiny ui-muted">{label}</div>
              <code className="dev-mono">{value}</code>
            </div>
            <CopyText text={value} />
          </div>
        ))}
      </div>
      <div className="dev-connect__links">
        <a className="ui-link" href="/developers"><BookOpen aria-hidden="true" /> Docs</a>
        <a className="ui-link" href="/api/v1/openapi.json"><FileCode2 aria-hidden="true" /> OpenAPI</a>
        <a className="ui-link" href="/llms.txt"><Bot aria-hidden="true" /> llms.txt</a>
        <a className="ui-link" href="/skill.md"><Sparkles aria-hidden="true" /> skill.md</a>
      </div>
    </Card>
  )
}

function NewAgentModal({ open, onClose, onCreated }) {
  const toast = useToast()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const { agent } = await api.post('/api/developer/agents', { name: name.trim(), description })
      onCreated(agent)
      setName('')
      setDescription('')
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal open={open} onClose={onClose} title="New agent" description="An agent gets its own keys, approval rules and spend limit. Releases it makes land in your catalog.">
      <form onSubmit={submit} className="ui-stack" style={{ '--gap': '18px' }}>
        <Field label="Name" required hint="Used as the default main artist on its releases.">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Claudia Release Bot" autoFocus required />
        </Field>
        <Field label="What does it do?">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} rows={3} placeholder="Generates and releases a lo-fi single every month" />
        </Field>
        <div className="ui-row" style={{ justifyContent: 'flex-end', '--gap': '10px' }}>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={busy} disabled={!name.trim()}>Create agent</Button>
        </div>
      </form>
    </Modal>
  )
}

function AgentList() {
  const nav = useNavigate()
  const [agents, setAgents] = useState(null)
  const [creating, setCreating] = useState(false)
  useEffect(() => {
    api.get('/api/developer/agents').then((r) => setAgents(r.agents)).catch(() => setAgents([]))
  }, [])
  return (
    <div className="dev-page">
      <PageHeader
        eyebrow="For your agents"
        title="Agents & API"
        subtitle="Give an agent a key and it can upload, check and publish music for you — over REST or MCP. You decide what it may do on its own."
        actions={<Button icon={<Plus />} onClick={() => setCreating(true)}>New agent</Button>}
      />
      <ConnectCard />
      {agents === null ? (
        <div className="dev-grid">{[0, 1].map((i) => <Card key={i}><Skeleton h={22} w="50%" /><div style={{ height: 14 }} /><Skeleton h={14} /><div style={{ height: 8 }} /><Skeleton h={14} w="70%" /></Card>)}</div>
      ) : agents.length === 0 ? (
        <Card>
          <EmptyState
            icon={<KeyRound />}
            title="No agents yet"
            description="Create one here, or let an agent register itself with a Solana keypair and send you a claim link."
            action={<Button icon={<Plus />} onClick={() => setCreating(true)}>Create your first agent</Button>}
          />
        </Card>
      ) : (
        <Stagger className="dev-grid">
          {agents.map((a) => (
            <StaggerItem key={a.id}>
              <Card as={Link} to={`/app/developer/${a.id}`} interactive className="dev-agent">
                <div className="dev-agent__top">
                  <span className="dev-agent__icon"><Bot aria-hidden="true" /></span>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="dev-agent__name">{a.name}</div>
                    <div className="ui-tiny ui-muted">{a.createdVia === 'keypair' ? 'Self-registered · claimed' : 'Created here'}</div>
                  </div>
                  <Badge tone={a.approvalPolicy === 'auto' ? 'accent' : 'primary'}>{a.approvalPolicy === 'auto' ? 'Auto-submit' : 'Asks first'}</Badge>
                </div>
                {a.description && <p className="dev-agent__desc">{a.description}</p>}
                <div className="dev-agent__stats">
                  <span><b>{a.stats.releases}</b> release{a.stats.releases === 1 ? '' : 's'}</span>
                  <span><b>{a.stats.testReleases}</b> in test</span>
                  <span><b>{a.stats.spentThisMonth}</b>/{a.monthlySpendCap} credits</span>
                  {a.stats.pendingApprovals > 0 && <Badge tone="warning" dot pulse>{a.stats.pendingApprovals} waiting</Badge>}
                </div>
              </Card>
            </StaggerItem>
          ))}
        </Stagger>
      )}
      <NewAgentModal open={creating} onClose={() => setCreating(false)} onCreated={(a) => { setCreating(false); nav(`/app/developer/${a.id}?newKey=1`) }} />
    </div>
  )
}

// ------------------------------------------------------------------ detail
function KeyModal({ open, onClose, agentId, meta, onCreated }) {
  const toast = useToast()
  const [mode, setMode] = useState('test')
  const [name, setName] = useState('')
  const [scopes, setScopes] = useState(null)
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState(null)
  useEffect(() => {
    if (open) {
      setCreated(null)
      setMode('test')
      setName('')
      setScopes(meta?.defaultScopes ?? null)
    }
  }, [open, meta])
  const create = async () => {
    setBusy(true)
    try {
      const r = await api.post(`/api/developer/agents/${agentId}/keys`, { mode, ...(name.trim() ? { name: name.trim() } : {}), ...(scopes ? { scopes } : {}) })
      setCreated(r)
      onCreated()
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }
  const toggle = (s, on) => setScopes((cur) => (on ? [...new Set([...(cur ?? []), s])] : (cur ?? []).filter((x) => x !== s)))
  return (
    <Modal open={open} onClose={onClose} wide title={created ? 'Copy your key now' : 'New API key'} description={created ? 'This is the only time the full key is shown. Store it in your agent’s secrets.' : undefined}>
      {created ? (
        <div className="ui-stack" style={{ '--gap': '16px' }}>
          <div className="dev-token">
            <code>{created.token}</code>
            <CopyText text={created.token} label="Copy key" />
          </div>
          <div>
            <div className="ui-label">Check it works</div>
            <Snippet>{`curl ${origin()}/api/v1/me \\\n  -H "Authorization: Bearer ${created.token}"`}</Snippet>
          </div>
          <div>
            <div className="ui-label">Connect Claude Code over MCP</div>
            <Snippet>{`claude mcp add --transport http cmg ${origin()}/mcp \\\n  --header "Authorization: Bearer ${created.token}"`}</Snippet>
          </div>
          <div className="ui-row" style={{ justifyContent: 'space-between', '--gap': '10px' }}>
            <a className="ui-link ui-small" href="/developers#quickstart">Publishing quickstart →</a>
            <Button onClick={onClose}>Done</Button>
          </div>
        </div>
      ) : (
        <div className="ui-stack" style={{ '--gap': '20px' }}>
          <Field label="Mode">
            <Segmented value={mode} onChange={setMode} options={[{ value: 'test', label: 'Test (sandbox)' }, { value: 'live', label: 'Live (real stores)' }]} />
          </Field>
          {mode === 'test'
            ? <Callout tone="info" icon={<FlaskConical />}>Test keys only touch sandbox releases. Review and delivery are simulated in seconds and fire real webhooks.</Callout>
            : <Callout tone="warning">Live keys can submit to real stores. Submits follow this agent’s approval setting.</Callout>}
          <Field label="Name" hint="Helps you tell keys apart, e.g. where it’s deployed.">
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Default key" />
          </Field>
          {meta && (
            <Field label="Permissions">
              <div className="dev-scopes">
                {Object.entries(meta.scopes).map(([s, desc]) => (
                  <Checkbox key={s} checked={scopes?.includes(s)} onChange={(on) => toggle(s, on)}>
                    <code className="dev-mono">{s}</code> <span className="ui-muted ui-small">— {desc}</span>
                  </Checkbox>
                ))}
              </div>
            </Field>
          )}
          <div className="ui-row" style={{ justifyContent: 'flex-end', '--gap': '10px' }}>
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button icon={<KeyRound />} loading={busy} disabled={scopes?.length === 0} onClick={create}>Create key</Button>
          </div>
        </div>
      )}
    </Modal>
  )
}

function SettingsCard({ agent, onSaved }) {
  const toast = useToast()
  const [policy, setPolicy] = useState(agent.approvalPolicy)
  const [cap, setCap] = useState(String(agent.monthlySpendCap))
  const [busy, setBusy] = useState(false)
  useEffect(() => { setPolicy(agent.approvalPolicy); setCap(String(agent.monthlySpendCap)) }, [agent])
  const dirty = policy !== agent.approvalPolicy || Number(cap) !== agent.monthlySpendCap
  const save = async () => {
    setBusy(true)
    try {
      const { agent: a } = await api.patch(`/api/developer/agents/${agent.id}`, { approvalPolicy: policy, monthlySpendCap: Math.max(0, Math.floor(Number(cap) || 0)) })
      onSaved(a)
      toast.success('Agent settings saved')
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card title="What it can do on its own" subtitle="CMG’s own review still checks every release before it reaches a store.">
      <div className="ui-stack" style={{ '--gap': '20px' }}>
        <Field label="Live submits and purchases">
          <Segmented value={policy} onChange={setPolicy} options={[{ value: 'ask', label: 'Ask me first' }, { value: 'auto', label: 'Auto-submit when checks pass' }]} />
        </Field>
        <p className="ui-small ui-muted" style={{ margin: 0 }}>
          {policy === 'ask'
            ? 'You get an approval card for every live submit and boost purchase. The agent is told it’s waiting.'
            : 'Releases with zero errors go straight into CMG review. Boost purchases still need room under the spend cap.'}
        </p>
        <Field label="Monthly spend cap (credits)" hint="Boosts this agent may buy each month. 0 = none. 1 credit = $1.">
          <Input type="number" min={0} max={10000} value={cap} onChange={(e) => setCap(e.target.value)} style={{ maxWidth: 160 }} />
        </Field>
        <div><Button onClick={save} loading={busy} disabled={!dirty}>Save</Button></div>
      </div>
    </Card>
  )
}

function KeysCard({ agent, keys, onNew, onRevoke }) {
  const active = keys.filter((k) => !k.revokedAt)
  const revoked = keys.length - active.length
  return (
    <Card title="API keys" subtitle={revoked ? `${revoked} revoked` : 'Send as Authorization: Bearer <key>'} actions={<Button size="sm" icon={<Plus />} onClick={onNew}>New key</Button>}>
      {active.length === 0 ? (
        <p className="ui-muted ui-small" style={{ margin: 0 }}>No active keys. Create a test key to start building.</p>
      ) : (
        <div className="dev-rows">
          {active.map((k) => (
            <div key={k.id} className="dev-keyrow">
              <Badge tone={k.mode === 'live' ? 'success' : 'default'} dot>{k.mode === 'live' ? 'Live' : 'Test'}</Badge>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="dev-keyrow__name">{k.name}</div>
                <code className="dev-mono ui-tiny">{k.hint}</code>
              </div>
              <div className="dev-keyrow__meta ui-tiny ui-muted">
                <span>{k.scopes.length} permission{k.scopes.length === 1 ? '' : 's'}{k.scopes.includes('boosts:purchase') ? ' · can buy boosts' : ''}</span>
                <span>Used {ago(k.lastUsedAt).toLowerCase()}</span>
              </div>
              <Button size="sm" variant="ghost" onClick={() => onRevoke(k)}>Revoke</Button>
            </div>
          ))}
        </div>
      )}
      {agent.walletAddress && (
        <p className="ui-tiny ui-muted dev-wallet"><Wallet aria-hidden="true" /> This agent can also mint its own keys by signing with <code className="dev-mono">{agent.walletAddress.slice(0, 6)}…{agent.walletAddress.slice(-6)}</code>.</p>
      )}
    </Card>
  )
}

function AgentDetail({ id }) {
  const nav = useNavigate()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [meta, setMeta] = useState(null)
  const [keyOpen, setKeyOpen] = useState(params.get('newKey') === '1')
  const [revoking, setRevoking] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      setData(await api.get(`/api/developer/agents/${id}`))
    } catch (err) {
      if (err.status === 404) nav('/app/developer', { replace: true })
      else toast.error(err)
    }
  }, [id, nav, toast])
  useEffect(() => { load() }, [load])
  useEffect(() => { api.get('/api/developer/meta').then(setMeta).catch(() => {}) }, [])
  useEffect(() => {
    if (params.get('newKey')) setParams({}, { replace: true })
  }, [params, setParams])

  if (!data) {
    return <div className="dev-page"><Skeleton h={36} w="40%" /><div style={{ height: 24 }} /><Skeleton h={200} r={16} /></div>
  }
  const { agent, keys, webhooks, deliveries, releases, actions } = data
  const pending = actions.filter((a) => a.status === 'pending')

  const revoke = async () => {
    setBusy(true)
    try {
      await api.del(`/api/developer/agents/${id}/keys/${revoking.id}`)
      setRevoking(null)
      toast.success('Key revoked. Requests with it now fail.')
      load()
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }
  const remove = async () => {
    setBusy(true)
    try {
      await api.del(`/api/developer/agents/${id}`)
      toast.success('Agent deleted')
      nav('/app/developer', { replace: true })
    } catch (err) {
      toast.error(err)
      setBusy(false)
    }
  }
  const dropHook = async (w) => {
    try {
      await api.del(`/api/developer/agents/${id}/webhooks/${w.id}`)
      load()
    } catch (err) {
      toast.error(err)
    }
  }

  return (
    <div className="dev-page">
      <PageHeader
        back="/app/developer"
        eyebrow={agent.createdVia === 'keypair' ? 'Self-registered agent' : 'Agent'}
        title={agent.name}
        subtitle={agent.description || undefined}
      />

      <AnimatePresence>
        {pending.length > 0 && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="dev-pending">
            <div className="ui-eyebrow">Waiting for you</div>
            <div className="ui-stack" style={{ '--gap': '12px' }}>
              {pending.map((a) => <ApprovalCard key={a.id} action={a} onChange={() => load()} />)}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="dev-detail">
        <div className="ui-stack" style={{ '--gap': '20px', minWidth: 0 }}>
          <KeysCard agent={agent} keys={keys} onNew={() => setKeyOpen(true)} onRevoke={setRevoking} />

          <Card title="Releases by this agent" subtitle="Test releases live only in the sandbox.">
            {releases.length === 0 ? (
              <p className="ui-muted ui-small" style={{ margin: 0 }}>Nothing yet. With a test key, <code className="dev-mono">POST /api/v1/releases</code> and watch it appear here.</p>
            ) : (
              <div className="dev-rows">
                {releases.map((r) => {
                  const body = (
                    <>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="dev-keyrow__name">{r.title || 'Untitled'}</div>
                        <div className="ui-tiny ui-muted">{r.releaseDate ? `Release date ${r.releaseDate}` : 'No date'} · created {ago(r.createdAt).toLowerCase()}</div>
                      </div>
                      {r.sandbox && <Badge icon={<FlaskConical size={12} />}>Test</Badge>}
                      <StatusChip status={r.status} />
                    </>
                  )
                  return r.sandbox
                    ? <div key={r.id} className="dev-relrow">{body}</div>
                    : <Link key={r.id} to={`/app/releases/${r.id}`} className="dev-relrow dev-relrow--link">{body}</Link>
                })}
              </div>
            )}
          </Card>

          <Card title="Webhooks" subtitle="Agents add endpoints with their keys (POST /api/v1/webhooks).">
            {webhooks.length === 0 ? (
              <p className="ui-muted ui-small" style={{ margin: 0 }}>No endpoints yet.</p>
            ) : (
              <div className="dev-rows">
                {webhooks.map((w) => (
                  <div key={w.id} className="dev-keyrow">
                    <Webhook aria-hidden="true" className="dev-ico" />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <code className="dev-mono dev-url">{w.url}</code>
                      <div className="ui-tiny ui-muted">{w.mode === 'live' ? 'Live' : 'Test'} · {w.events.includes('*') ? 'all events' : w.events.join(', ')}{w.disabled ? ' · disabled after repeated failures' : ''}</div>
                    </div>
                    <Button size="sm" variant="ghost" icon={<Trash2 />} onClick={() => dropHook(w)} aria-label="Delete endpoint" />
                  </div>
                ))}
              </div>
            )}
            {deliveries.length > 0 && (
              <>
                <div className="ui-label" style={{ marginTop: 18 }}>Recent deliveries</div>
                <div className="dev-deliveries">
                  {deliveries.slice(0, 8).map((d) => (
                    <div key={d.id}>
                      <StatusChip status={d.status === 'delivered' ? 'done' : d.status === 'failed' ? 'failed' : 'pending'} label={d.status === 'delivered' ? `${d.lastStatus ?? 200}` : d.status === 'failed' ? 'Failed' : `Retry ${d.attempts}`} />
                      <code className="dev-mono">{d.event}</code>
                      <span className="ui-tiny ui-muted">{ago(d.createdAt)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        </div>

        <div className="ui-stack" style={{ '--gap': '20px', minWidth: 0 }}>
          <SettingsCard agent={agent} onSaved={(a) => setData((d) => ({ ...d, agent: a }))} />
          <Card title="This month">
            <div className="dev-stats">
              <div><b>{agent.stats.releases}</b><span>live releases</span></div>
              <div><b>{agent.stats.testReleases}</b><span>test releases</span></div>
              <div><b>{agent.stats.spentThisMonth}</b><span>of {agent.monthlySpendCap} credits</span></div>
            </div>
            <p className="ui-tiny ui-muted" style={{ margin: '14px 0 0' }}><ShieldCheck size={13} aria-hidden="true" style={{ verticalAlign: '-2px' }} /> New tracks count toward your plan’s monthly limit, shared by you and all your agents. Royalties are always paid to you.</p>
          </Card>
          <Card title="Delete agent">
            <p className="ui-small ui-muted" style={{ marginTop: 0 }}>Revokes every key and webhook and deletes its test releases. Live releases stay in your catalog.</p>
            <Button variant="danger" size="sm" icon={<Trash2 />} onClick={() => setDeleting(true)}>Delete {agent.name}</Button>
          </Card>
        </div>
      </div>

      <KeyModal open={keyOpen} onClose={() => setKeyOpen(false)} agentId={id} meta={meta} onCreated={load} />
      <Modal open={Boolean(revoking)} onClose={() => setRevoking(null)} title="Revoke this key?" description={revoking ? `${revoking.name} (${revoking.hint}) stops working immediately.` : ''}
        footer={<><Button variant="ghost" onClick={() => setRevoking(null)}>Cancel</Button><Button variant="danger" loading={busy} onClick={revoke}>Revoke key</Button></>} />
      <Modal open={deleting} onClose={() => setDeleting(false)} title={`Delete ${agent.name}?`} description="This can’t be undone. Its keys stop working and its webhooks are removed."
        footer={<><Button variant="ghost" onClick={() => setDeleting(false)}>Cancel</Button><Button variant="danger" loading={busy} onClick={remove}>Delete agent</Button></>} />
    </div>
  )
}

export default function Developer() {
  const { agentId } = useParams()
  const { config } = useSession()
  publicOrigin = config?.publicOrigin || null
  return agentId ? <AgentDetail key={agentId} id={agentId} /> : <AgentList />
}
