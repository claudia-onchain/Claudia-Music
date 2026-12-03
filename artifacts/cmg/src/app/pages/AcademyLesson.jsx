import React, { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, ArrowRight, Bot, Check, CheckCircle2, Clock, PartyPopper, Wrench, X } from 'lucide-react'
import PageHeader from '../PageHeader.jsx'
import { api } from '../../lib/api.js'
import { useSession } from '../../lib/session.jsx'
import { Badge, Button, Callout, Card, Checkbox, Skeleton, useToast } from '../../components/index.js'
import Markdown from './academy/Markdown.jsx'
import { TOOL_LINKS } from './academy/common.jsx'
import { iconFor } from './boosts/icons.js'
import './academy/academy.css'

function useChecklist(lessonId) {
  const key = `sa-academy-check:${lessonId}`
  const [checked, setChecked] = useState({})
  useEffect(() => {
    try {
      setChecked(JSON.parse(localStorage.getItem(key) || '{}'))
    } catch {
      setChecked({})
    }
  }, [key])
  const toggle = (i, v) => setChecked((c) => {
    const next = { ...c, [i]: v }
    try { localStorage.setItem(key, JSON.stringify(next)) } catch {}
    return next
  })
  return [checked, toggle]
}

function Quiz({ quiz }) {
  const [answers, setAnswers] = useState({})
  if (!quiz?.length) return null
  const correct = quiz.filter((q, i) => answers[i] === q.answer).length
  const finished = Object.keys(answers).length === quiz.length
  return (
    <Card title="Quick check" subtitle="Two questions to lock it in. Instant feedback, no grades.">
      <div className="ui-stack" style={{ '--gap': '22px' }}>
        {quiz.map((q, qi) => {
          const picked = answers[qi]
          return (
            <fieldset key={qi} className="ac-quiz">
              <legend>{qi + 1}. {q.q}</legend>
              <div className="ac-quiz__opts">
                {q.options.map((o, oi) => {
                  const state = picked == null ? '' : oi === q.answer ? 'is-right' : oi === picked ? 'is-wrong' : 'is-dim'
                  return (
                    <motion.button
                      key={oi}
                      type="button"
                      className={`ac-quiz__opt ${state}`}
                      disabled={picked != null}
                      onClick={() => setAnswers((a) => ({ ...a, [qi]: oi }))}
                      whileTap={picked == null ? { scale: 0.98 } : undefined}
                      animate={state === 'is-wrong' ? { x: [0, -6, 6, -3, 0] } : {}}
                      transition={{ duration: 0.35 }}
                    >
                      <span className="ac-quiz__mark">{state === 'is-right' ? <Check /> : state === 'is-wrong' ? <X /> : String.fromCharCode(65 + oi)}</span>
                      {o}
                    </motion.button>
                  )
                })}
              </div>
            </fieldset>
          )
        })}
        <AnimatePresence>
          {finished && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
              <Callout tone={correct === quiz.length ? 'success' : 'info'} title={`${correct} of ${quiz.length} right.`}>
                {correct === quiz.length ? 'Nicely done.' : 'Skim the lesson again for the one you missed. The correct answer is highlighted.'}
              </Callout>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Card>
  )
}

function Burst() {
  const reduce = useReducedMotion()
  if (reduce) return null
  const colors = ['var(--lime)', 'var(--red)', 'var(--primary)', '#f2b84b']
  return (
    <div className="ac-burst" aria-hidden="true">
      {Array.from({ length: 22 }, (_, i) => {
        const a = (i / 22) * Math.PI * 2
        const d = 70 + (i % 5) * 18
        return (
          <motion.i
            key={i}
            style={{ background: colors[i % colors.length] }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
            animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: 0, scale: 0.4, rotate: i * 40 }}
            transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
          />
        )
      })}
    </div>
  )
}

export default function AcademyLesson() {
  const { lessonId } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const { config } = useSession()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [celebrate, setCelebrate] = useState(false)
  const [asking, setAsking] = useState(false)
  const [checked, toggle] = useChecklist(lessonId)

  useEffect(() => {
    setData(null)
    setError(null)
    setCelebrate(false)
    api.get(`/api/academy/lessons/${encodeURIComponent(lessonId)}`).then(setData).catch((err) => setError(err))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [lessonId])

  const boosts = useMemo(() => {
    const cat = config?.pricing?.boosts ?? []
    return (data?.lesson?.relatedBoosts ?? []).map((id) => cat.find((b) => b.id === id)).filter(Boolean)
  }, [data, config])

  if (error) {
    return (
      <>
        <PageHeader title="Lesson" back="/app/academy" />
        <Callout tone="danger">{error.status === 404 ? 'That lesson doesn’t exist.' : error.message}</Callout>
      </>
    )
  }
  if (!data) {
    return (
      <div className="ui-stack">
        <Skeleton h={40} w="60%" /><Skeleton h={18} w="40%" /><Skeleton h={420} r={24} />
      </div>
    )
  }
  const l = data.lesson

  const complete = async () => {
    setBusy(true)
    try {
      await api.post(`/api/academy/lessons/${l.id}/complete`)
      setData((d) => ({ ...d, lesson: { ...d.lesson, completed: true } }))
      setCelebrate(true)
      toast.success('Lesson complete', { body: data.next ? 'On to the next one.' : 'That was the last lesson.' })
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }

  const askCoach = async () => {
    setAsking(true)
    try {
      const { thread } = await api.post('/api/agents/threads', { agent: 'coach' })
      const prompt = `I just read the Academy lesson "${l.title}". Help me apply it to my own music and turn it into a few concrete next steps.`
      nav(`/app/agents/${thread.id}?prompt=${encodeURIComponent(prompt)}`)
    } catch (err) {
      toast.error(err)
      setAsking(false)
    }
  }

  return (
    <>
      <PageHeader
        back="/app/academy"
        eyebrow={l.moduleTitle}
        title={l.title}
        subtitle={l.summary}
        actions={l.completed ? <Badge tone="success" icon={<CheckCircle2 />}>Completed</Badge> : <Badge icon={<Clock />}>{l.minutes} min read</Badge>}
      />

      <div className="ac-layout">
        <div className="ui-stack" style={{ '--gap': '20px', minWidth: 0 }}>
          <Card as="article" className="ac-article">
            <Markdown>{l.body}</Markdown>
          </Card>
          <Quiz quiz={l.quiz} key={l.id} />
          <div className="ac-nav">
            {data.prev ? <Button variant="ghost" icon={<ArrowLeft />} to={`/app/academy/${data.prev}`}>Previous</Button> : <span />}
            <div className="ac-nav__done">
              <AnimatePresence>{celebrate && <Burst key="b" />}</AnimatePresence>
              {l.completed ? (
                data.next
                  ? <Button iconRight={<ArrowRight />} to={`/app/academy/${data.next}`}>Next lesson</Button>
                  : <Button iconRight={<PartyPopper />} to="/app/academy">Back to the course</Button>
              ) : (
                <Button onClick={complete} loading={busy} icon={<CheckCircle2 />}>Mark complete</Button>
              )}
            </div>
          </div>
        </div>

        <aside className="ac-side">
          {l.checklist?.length > 0 && (
            <Card title="Your checklist" subtitle="Saved on this device.">
              <div className="ui-stack" style={{ '--gap': '12px' }}>
                {l.checklist.map((c, i) => (
                  <Checkbox key={i} checked={Boolean(checked[i])} onChange={(v) => toggle(i, v)}>
                    <span className={checked[i] ? 'ac-checked' : ''}>{c}</span>
                  </Checkbox>
                ))}
              </div>
            </Card>
          )}
          {(l.relatedTools?.length > 0 || boosts.length > 0) && (
            <Card title="Put it to work">
              <div className="ui-stack" style={{ '--gap': '8px' }}>
                {(l.relatedTools ?? []).map((t) => TOOL_LINKS[t] && (
                  <Link key={t} to={`/app/tools?tool=${TOOL_LINKS[t].tool}`} className="ac-related">
                    <Wrench aria-hidden="true" /> <span className="ac-related__label">{TOOL_LINKS[t].label}</span> <Badge tone="success">Free</Badge>
                  </Link>
                ))}
                {boosts.map((b) => {
                  const Icon = iconFor(b.icon)
                  return (
                    <Link key={b.id} to={`/app/boosts?boost=${b.id}`} className="ac-related">
                      <Icon aria-hidden="true" /> <span className="ac-related__label">{b.name}</span> <Badge>{b.credits} cr</Badge>
                    </Link>
                  )
                })}
              </div>
            </Card>
          )}
          <Card className="ac-ask">
            <Bot aria-hidden="true" />
            <h3 className="ui-h3">Ask the Career Coach</h3>
            <p className="ui-muted ui-small">Get this lesson applied to your own catalog and goals.</p>
            <Button variant="soft" block onClick={askCoach} loading={asking}>Ask about this lesson</Button>
          </Card>
        </aside>
      </div>
    </>
  )
}
