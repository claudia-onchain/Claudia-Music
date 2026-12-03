import { Router } from 'express'
import { z } from 'zod'
import { one, query } from '../db/index.js'
import { HttpError, asyncRoute } from '../auth/middleware.js'
import { AGENTS, agentCatalog } from '../agents/definitions.js'
import { runAgentTurn, displayTranscript } from '../agents/runner.js'
import { decideAction, publicAction } from '../agents/actions.js'
import { loadRelease } from '../lib/releases.js'
import { config } from '../config.js'

export const agentsRouter = Router()

const thread = (t) => ({ id: t.id, agent: t.agent, releaseId: t.release_id, title: t.title, busy: Boolean(t.busy_until && new Date(t.busy_until) > new Date()), createdAt: t.created_at, updatedAt: t.updated_at })

agentsRouter.get('/agents', (_req, res) => res.json({ agents: agentCatalog(), enabled: config.ai.enabled }))

agentsRouter.get('/agents/threads', asyncRoute(async (req, res) => {
  const rows = await query('SELECT * FROM agent_threads WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 100', [req.user.id])
  res.json({ threads: rows.map(thread) })
}))

agentsRouter.post('/agents/threads', asyncRoute(async (req, res) => {
  const b = z.object({ agent: z.enum(Object.keys(AGENTS)), releaseId: z.string().uuid().optional() }).parse(req.body)
  if (b.releaseId && !(await loadRelease(req.user, b.releaseId))) throw new HttpError(404, 'Release not found')
  const t = await one('INSERT INTO agent_threads (user_id, agent, release_id, title) VALUES ($1, $2, $3, $4) RETURNING *',
    [req.user.id, b.agent, b.releaseId ?? null, `New ${AGENTS[b.agent].name} chat`])
  res.status(201).json({ thread: thread(t) })
}))

async function ownThread(user, id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) return null
  return one('SELECT * FROM agent_threads WHERE id = $1 AND user_id = $2', [id, user.id])
}

agentsRouter.get('/agents/threads/:id', asyncRoute(async (req, res) => {
  const t = await ownThread(req.user, req.params.id)
  if (!t) throw new HttpError(404, 'Conversation not found')
  const rows = await query('SELECT role, content, created_at FROM agent_messages WHERE thread_id = $1 ORDER BY id', [t.id])
  const actions = await query('SELECT * FROM agent_actions WHERE thread_id = $1 ORDER BY created_at', [t.id])
  res.json({ thread: thread(t), messages: displayTranscript(rows), actions: actions.map(publicAction) })
}))

agentsRouter.delete('/agents/threads/:id', asyncRoute(async (req, res) => {
  await query('DELETE FROM agent_threads WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id])
  res.json({ ok: true })
}))

// Server-Sent Events over a POST response: event names text | tool_start | tool_result | action_pending | done | error.
agentsRouter.post('/agents/threads/:id/messages', asyncRoute(async (req, res) => {
  const t = await ownThread(req.user, req.params.id)
  if (!t) throw new HttpError(404, 'Conversation not found')
  const text = z.string().trim().min(1).max(8000).parse(req.body?.text)
  res.set({ 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no', Connection: 'keep-alive' })
  res.flushHeaders()
  let open = true
  res.on('close', () => { open = false })
  const emit = (event, data) => {
    if (open) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
  }
  const ping = setInterval(() => open && res.write(': ping\n\n'), 15_000)
  try {
    await runAgentTurn({ user: req.user, thread: t, text, emit })
  } catch (err) {
    if (!err.status) console.error('agent turn failed', err)
    emit('error', { message: err.status ? err.message : 'The agent hit a problem. Please try again.' })
  } finally {
    clearInterval(ping)
    res.end()
  }
}))

agentsRouter.get('/actions', asyncRoute(async (req, res) => {
  const status = ['pending', 'executed', 'rejected', 'failed'].includes(req.query.status) ? req.query.status : null
  const rows = await query(
    `SELECT a.*, ag.name AS agent_name FROM agent_actions a LEFT JOIN agent_accounts ag ON ag.id = a.agent_id
     WHERE a.user_id = $1 ${status ? 'AND a.status = $2' : ''} ORDER BY a.created_at DESC LIMIT 100`,
    status ? [req.user.id, status] : [req.user.id])
  res.json({ actions: rows.map(publicAction) })
}))

agentsRouter.post('/actions/:id/approve', asyncRoute(async (req, res) => {
  res.json({ action: publicAction(await decideAction(req.user, req.params.id, 'approve')) })
}))

agentsRouter.post('/actions/:id/reject', asyncRoute(async (req, res) => {
  res.json({ action: publicAction(await decideAction(req.user, req.params.id, 'reject')) })
}))

// Tasks created by agents or the artist.
agentsRouter.get('/tasks', asyncRoute(async (req, res) => {
  const rows = await query(
    `SELECT id, title, detail, due_date::text AS "dueDate", status, source, release_id AS "releaseId", created_at AS "createdAt"
     FROM tasks WHERE user_id = $1 ORDER BY status = 'todo' DESC, due_date NULLS LAST, created_at DESC LIMIT 300`, [req.user.id])
  res.json({ tasks: rows })
}))

agentsRouter.post('/tasks', asyncRoute(async (req, res) => {
  const b = z.object({ title: z.string().trim().min(1).max(140), detail: z.string().max(1000).optional(), dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), releaseId: z.string().uuid().optional() }).parse(req.body)
  if (b.releaseId && !(await loadRelease(req.user, b.releaseId))) throw new HttpError(404, 'Release not found')
  const t = await one(`INSERT INTO tasks (user_id, release_id, title, detail, due_date) VALUES ($1, $2, $3, $4, $5) RETURNING id`, [req.user.id, b.releaseId ?? null, b.title, b.detail ?? '', b.dueDate ?? null])
  res.status(201).json({ id: t.id })
}))

agentsRouter.patch('/tasks/:id', asyncRoute(async (req, res) => {
  const b = z.object({ status: z.enum(['todo', 'done', 'skipped']) }).parse(req.body)
  const t = await one('UPDATE tasks SET status = $3 WHERE id = $1 AND user_id = $2 RETURNING id', [req.params.id, req.user.id, b.status])
  if (!t) throw new HttpError(404, 'Task not found')
  res.json({ ok: true })
}))
