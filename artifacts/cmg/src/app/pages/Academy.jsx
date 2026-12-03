import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, CheckCircle2, Clock, GraduationCap } from 'lucide-react'
import PageHeader from '../PageHeader.jsx'
import { api } from '../../lib/api.js'
import { Badge, Button, Callout, Card, InView, Skeleton, Stagger, StaggerItem } from '../../components/index.js'
import { Ring, moduleIcon } from './academy/common.jsx'
import './academy/academy.css'

export default function Academy() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    api.get('/api/academy').then(setData).catch((err) => setError(err.message))
  }, [])

  const all = useMemo(() => (data?.modules ?? []).flatMap((m) => m.lessons.map((l) => ({ ...l, moduleTitle: m.title }))), [data])
  const done = all.filter((l) => l.completed).length
  const next = all.find((l) => !l.completed)
  const minutesLeft = all.filter((l) => !l.completed).reduce((n, l) => n + (l.minutes || 0), 0)

  return (
    <>
      <PageHeader
        eyebrow="CMG Academy"
        title="How to become an artist"
        subtitle="The AI-music edition: identity, responsible AI use, release-ready quality, rights and money, store policies, launching and growing. Short, practical lessons."
      />
      {error && <Callout tone="danger">{error}</Callout>}

      {!data ? (
        <div className="ui-stack"><Skeleton h={180} r={24} /><Skeleton h={260} r={24} /></div>
      ) : (
        <>
          <motion.div className="ac-hero" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <Ring value={all.length ? done / all.length : 0} size={112} stroke={10} label={`${done} of ${all.length} lessons complete`}>
              <b>{done}</b><span>/ {all.length}</span>
            </Ring>
            <div className="ac-hero__text">
              <div className="ui-eyebrow" style={{ color: 'inherit', opacity: 0.65 }}>{done === all.length ? 'Course complete' : done ? 'Keep going' : 'Start here'}</div>
              <h2>{done === all.length ? 'You finished every lesson. Time to release.' : next ? next.title : ''}</h2>
              {next && <p>{next.moduleTitle} · {next.minutes} min · {minutesLeft < 60 ? `${minutesLeft} min` : `about ${Math.round(minutesLeft / 6) / 10} h`} left in the course</p>}
              {next && <Button variant="lime" to={`/app/academy/${next.id}`} iconRight={<ArrowRight />}>{done ? 'Continue' : 'Start the course'}</Button>}
            </div>
            <GraduationCap className="ac-hero__deco" aria-hidden="true" />
          </motion.div>

          <div className="ui-stack" style={{ '--gap': '36px' }}>
            {data.modules.map((m, mi) => {
              const Icon = moduleIcon(m.icon)
              const mDone = m.lessons.filter((l) => l.completed).length
              return (
                <InView as="section" key={m.id} className="ac-module" amount={0.05}>
                  <header className="ac-module__head">
                    <Ring value={m.lessons.length ? mDone / m.lessons.length : 0} size={54} stroke={5}>
                      <Icon aria-hidden="true" />
                    </Ring>
                    <div style={{ minWidth: 0 }}>
                      <div className="ui-eyebrow">Module {mi + 1} · {mDone}/{m.lessons.length}</div>
                      <h2 className="ui-h2">{m.title}</h2>
                      <p className="ui-muted ui-small" style={{ margin: '4px 0 0' }}>{m.summary}</p>
                    </div>
                  </header>
                  <Stagger className="ac-lessons" gap={0.05} inView>
                    {m.lessons.map((l, li) => (
                      <StaggerItem key={l.id}>
                        <Link to={`/app/academy/${l.id}`} className={`ac-lesson ${l.completed ? 'is-done' : ''}`}>
                          <span className="ac-lesson__num">{l.completed ? <CheckCircle2 aria-label="Completed" /> : String(li + 1).padStart(2, '0')}</span>
                          <span className="ac-lesson__body">
                            <b>{l.title}</b>
                            <span>{l.summary}</span>
                          </span>
                          <Badge icon={<Clock />}>{l.minutes} min</Badge>
                        </Link>
                      </StaggerItem>
                    ))}
                  </Stagger>
                </InView>
              )
            })}
          </div>

          <Card style={{ marginTop: 36 }} className="ac-coach">
            <div>
              <h3 className="ui-h3">Want a plan made for you?</h3>
              <p className="ui-muted ui-small" style={{ margin: '6px 0 0' }}>The Career Coach reads your catalog and goals, picks the lessons that matter now, and turns them into tasks.</p>
            </div>
            <Button to="/app/agents" variant="soft" iconRight={<ArrowRight />}>Talk to the Career Coach</Button>
          </Card>
        </>
      )}
    </>
  )
}
