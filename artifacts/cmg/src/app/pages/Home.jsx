import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Bell, Bot, Coins, Disc3, Hourglass, PenLine, Plus, Radio } from 'lucide-react'
import { Avatar, Button, Card, CountUp, Reveal, Stagger, StaggerItem } from '../../components/index.js'
import { api } from '../../lib/api.js'
import { useSession } from '../../lib/session.jsx'
import ApprovalsPanel from './agents/ApprovalsPanel.jsx'
import { AcademyCard, AgentQuickStart, Onboarding, Pipeline, PlanCard, Tasks } from './home/parts.jsx'
import './agents/agents.css'
import './home/home.css'

function greeting() {
  const h = new Date().getHours()
  if (h < 5) return 'Up late'
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

function Stat({ icon: Icon, label, value, tone, to, loading }) {
  const body = (
    <>
      <span className={`stat__icon stat__icon--${tone}`} aria-hidden="true"><Icon /></span>
      <span className="stat__label">{label}</span>
      <span className="stat__value">{loading ? <span className="stat__dash">–</span> : <CountUp value={value} />}</span>
    </>
  )
  return (
    <StaggerItem>
      <motion.div whileHover={{ y: -3 }} transition={{ type: 'spring', stiffness: 300, damping: 22 }}>
        {to ? <Link to={to} className="stat">{body}</Link> : <div className="stat">{body}</div>}
      </motion.div>
    </StaggerItem>
  )
}

export default function Home() {
  const { me, refresh, config } = useSession()
  const user = me.user
  const [releases, setReleases] = useState(null)
  const [tasks, setTasks] = useState(null)
  const [academy, setAcademy] = useState(null)
  const [agents, setAgents] = useState(null)
  const [firstDetail, setFirstDetail] = useState(null)
  const [pending, setPending] = useState(me.pendingActions ?? 0)

  useEffect(() => {
    api.get('/api/releases').then((d) => setReleases(d.releases)).catch(() => setReleases([]))
    api.get('/api/tasks').then((d) => setTasks(d.tasks)).catch(() => setTasks([]))
    api.get('/api/academy').then(setAcademy).catch(() => setAcademy({ modules: [] }))
    api.get('/api/agents').then(setAgents).catch(() => setAgents({ agents: null, enabled: false }))
  }, [])

  // The onboarding checklist needs one draft's tracks to know whether the AI disclosure is done.
  useEffect(() => {
    const draft = releases?.find((r) => ['draft', 'changes_requested'].includes(r.status))
    if (!draft || me.user.onboarding?.dismissedChecklist) return
    api.get(`/api/releases/${draft.id}`).then((d) => setFirstDetail(d.release)).catch(() => {})
  }, [releases, me.user.onboarding?.dismissedChecklist])

  useEffect(() => { setPending(me.pendingActions ?? 0) }, [me.pendingActions])

  const counts = useMemo(() => {
    const rs = releases ?? []
    return {
      live: rs.filter((r) => ['live', 'delivered', 'approved'].includes(r.status)).length,
      review: rs.filter((r) => r.status === 'in_review').length,
      drafts: rs.filter((r) => ['draft', 'changes_requested'].includes(r.status)).length,
    }
  }, [releases])

  const dismissChecklist = useCallback(async () => {
    try {
      await api.patch('/api/me', { onboarding: { dismissedChecklist: true } })
    } finally {
      refresh().catch(() => {})
    }
  }, [refresh])

  const aiEnabled = Boolean(agents?.enabled ?? config?.aiEnabled)
  const firstName = (user.displayName || '').split(/\s+/)[0]

  return (
    <div className="home">
      <Reveal className="home__hero">
        <Avatar name={user.displayName} src={user.avatarUrl} size={56} />
        <div className="home__hello">
          <span className="ui-eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</span>
          <h1 className="home__title">{greeting()}, <em>{firstName || 'artist'}</em>.</h1>
          <p className="ui-muted">
            {pending > 0
              ? `${pending} agent proposal${pending === 1 ? ' is' : 's are'} waiting for your OK.`
              : counts.review > 0
                ? `${counts.review} release${counts.review === 1 ? ' is' : 's are'} in review. We’ll let you know.`
                : 'Distribution is free and you keep every cent of your royalties.'}
          </p>
        </div>
        <div className="home__cta">
          <Button variant="secondary" icon={<Bot />} to="/app/agents">Ask an agent</Button>
          <Button icon={<Plus />} to="/app/releases/new">New release</Button>
        </div>
      </Reveal>

      <AnimatePresence>
        {!user.onboarding?.dismissedChecklist && releases && (
          <Onboarding key="onboard" me={me} releases={releases} firstDetail={firstDetail} onDismiss={dismissChecklist} />
        )}
      </AnimatePresence>

      <Stagger className="stats" gap={0.06} delay={0.05}>
        <Stat icon={Coins} label="Credits" value={me.credits} tone="gold" to="/app/boosts" />
        <Stat icon={Radio} label="Live releases" value={counts.live} tone="green" loading={!releases} to="/app/releases" />
        <Stat icon={Hourglass} label="In review" value={counts.review} tone="amber" loading={!releases} to="/app/releases" />
        <Stat icon={PenLine} label="Drafts" value={counts.drafts} tone="blue" loading={!releases} to="/app/releases" />
      </Stagger>

      <div className="home__grid">
        <div className="home__col">
          <Pipeline releases={releases} />
          <Tasks tasks={tasks} setTasks={setTasks} />
        </div>
        <div className="home__col">
          <Card
            title="Waiting for your approval"
            subtitle={pending ? 'Agents propose, you decide.' : 'Nothing needs you right now.'}
            actions={<Link to="/app/agents?tab=approvals" className="home__bell" aria-label="Open approvals"><Bell />{pending > 0 && <span>{pending}</span>}</Link>}
          >
            <ApprovalsPanel limit={3} compact showFilter={false} emptyHint={false} onCount={setPending} />
            {pending === 0 && (
              <p className="ui-small ui-muted" style={{ margin: 0 }}>
                When an agent wants to buy a boost or submit a release for you, it shows up here first.
              </p>
            )}
          </Card>
          <AgentQuickStart agents={agents?.agents} aiEnabled={aiEnabled} />
          <AcademyCard academy={academy} />
          <PlanCard me={me} />
        </div>
      </div>

      {releases?.length === 0 && (
        <Reveal delay={0.2} className="home__promise">
          <Disc3 aria-hidden="true" />
          <p><b>Free distribution for AI-made music.</b> 25+ stores, 100% of your royalties, honest AI disclosure. Boosts are optional.</p>
        </Reveal>
      )}
    </div>
  )
}
