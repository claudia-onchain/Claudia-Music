import { one, query } from '../db/index.js'
import { HttpError } from '../auth/middleware.js'
import { bumpUsage, usage, balance } from '../lib/credits.js'
import { PLANS } from '../lib/pricing.js'
import { AGENTS } from './definitions.js'
import { toolDefs, runTool } from './tools.js'
import { anthropic, streamTurn, Anthropic } from './client.js'

const MAX_STEPS = 12
export const CONTEXT_TAG = '<cmg_context>'

async function loadHistory(threadId) {
  const rows = await query('SELECT role, content FROM agent_messages WHERE thread_id = $1 ORDER BY id', [threadId])
  const messages = rows.map((r) => ({ role: r.role, content: r.content }))
  // Repair: if a previous run died between a tool call and its result, answer the dangling
  // tool_use blocks so the transcript stays valid (and stays append-only).
  const last = messages.at(-1)
  if (last?.role === 'assistant' && Array.isArray(last.content)) {
    const pending = last.content.filter((b) => b.type === 'tool_use')
    if (pending.length) {
      const repair = { role: 'user', content: pending.map((b) => ({ type: 'tool_result', tool_use_id: b.id, is_error: true, content: 'Interrupted before this tool ran. Re-run it if still needed.' })) }
      await query('INSERT INTO agent_messages (thread_id, role, content) VALUES ($1, $2, $3)', [threadId, 'user', JSON.stringify(repair.content)])
      messages.push(repair)
    }
  }
  return messages
}

async function contextBlock(user, thread) {
  const plan = PLANS[user.plan]
  const lines = [
    CONTEXT_TAG,
    `Today: ${new Date().toISOString().slice(0, 10)}`,
    `Artist: ${user.display_name}${user.x_username ? ` (@${user.x_username} on X)` : ''}`,
    `Plan: ${plan.name}. Credits: ${await balance(user.id)}.`,
  ]
  if (thread.release_id) {
    const r = await one('SELECT id, title, status FROM releases WHERE id = $1 AND user_id = $2', [thread.release_id, user.id])
    if (r) lines.push(`This conversation is about release "${r.title || 'Untitled'}" (id ${r.id}, status ${r.status}).`)
  }
  lines.push('</cmg_context>')
  return lines.join('\n')
}

async function acquire(threadId) {
  const row = await one(
    `UPDATE agent_threads SET busy_until = now() + interval '3 minutes'
     WHERE id = $1 AND (busy_until IS NULL OR busy_until < now()) RETURNING id`, [threadId])
  if (!row) throw new HttpError(409, 'The agent is still working on your last message')
}
const releaseLock = (threadId) => query('UPDATE agent_threads SET busy_until = NULL, updated_at = now() WHERE id = $1', [threadId])

async function persist(threadId, role, content) {
  await query('INSERT INTO agent_messages (thread_id, role, content) VALUES ($1, $2, $3)', [threadId, role, JSON.stringify(content)])
}

// One user turn: streams text and tool activity to `emit`, runs tools, persists every message.
export async function runAgentTurn({ user, thread, text, emit, deps = {} }) {
  const stream_ = deps.streamTurn ?? streamTurn
  const def = AGENTS[thread.agent]
  if (!def) throw new HttpError(400, 'Unknown agent')
  if (!deps.streamTurn && !anthropic()) throw new HttpError(503, 'AI agents are not configured yet. Add Replit AI Integrations (Anthropic) or an ANTHROPIC_API_KEY secret.')
  const plan = PLANS[user.plan]
  if ((await usage(user.id, 'agent_messages')) >= plan.agentMessagesPerMonth) {
    throw new HttpError(429, `You've used all ${plan.agentMessagesPerMonth} agent messages on the ${plan.name} plan this month.`)
  }
  await acquire(thread.id)
  try {
    await bumpUsage(user.id, 'agent_messages')
    const messages = await loadHistory(thread.id)
    if (messages.length === 0) {
      await query('UPDATE agent_threads SET title = $2 WHERE id = $1', [thread.id, text.slice(0, 70)])
    }
    const userMsg = { role: 'user', content: [{ type: 'text', text: await contextBlock(user, thread) }, { type: 'text', text }] }
    await persist(thread.id, 'user', userMsg.content)
    messages.push(userMsg)

    const tools = toolDefs(def.tools)
    const system = [{ type: 'text', text: def.system }]
    const ctx = { user, threadId: thread.id, agentId: def.id, allowed: def.tools, emit }
    let jsonRetries = 0
    let mutated = false

    for (let step = 0; step < MAX_STEPS; step++) {
      const stream = stream_({ max_tokens: 16000, system, tools, messages, cache_control: { type: 'ephemeral' } })
      stream.on('text', (delta) => emit('text', { delta }))
      stream.on('streamEvent', (ev) => {
        if (ev.type === 'content_block_start' && ev.content_block?.type === 'tool_use') {
          emit('tool_start', { id: ev.content_block.id, name: ev.content_block.name })
        }
      })
      let message
      try {
        message = await stream.finalMessage()
        jsonRetries = 0
      } catch (err) {
        if (err instanceof Anthropic.APIError || jsonRetries++ >= 2) throw err
        continue // tool input wasn't parseable JSON: re-issue the turn
      }

      if (message.stop_reason === 'pause_turn') {
        messages.push({ role: 'assistant', content: message.content })
        await persist(thread.id, 'assistant', message.content)
        continue
      }
      if (message.stop_reason === 'refusal') {
        emit('text', { delta: "\n\nI can't help with that request." })
        messages.push({ role: 'assistant', content: message.content })
        await persist(thread.id, 'assistant', message.content)
        break
      }
      const toolUses = message.content.filter((b) => b.type === 'tool_use')
      if (message.stop_reason === 'max_tokens' && toolUses.length) {
        throw new HttpError(500, 'The agent ran out of room mid-action. Please try again with a narrower request.')
      }
      messages.push({ role: 'assistant', content: message.content })
      await persist(thread.id, 'assistant', message.content)
      if (!toolUses.length) break

      // Run this turn's tools (in order: several may edit the same release) and return all results in one message.
      const results = []
      for (const tu of toolUses) {
        const r = await runTool(ctx, tu.name, tu.input)
        if (r.mutates && !r.isError) mutated = true
        emit('tool_result', { id: tu.id, name: tu.name, ok: !r.isError, preview: r.content.slice(0, 400) })
        results.push({ type: 'tool_result', tool_use_id: tu.id, content: r.content, ...(r.isError ? { is_error: true } : {}) })
      }
      messages.push({ role: 'user', content: results })
      await persist(thread.id, 'user', results)
      if (step === MAX_STEPS - 1) emit('text', { delta: '\n\n(I stopped here to keep things manageable. Ask me to continue.)' })
    }
    emit('done', { mutated })
  } finally {
    await releaseLock(thread.id)
  }
}

// Turns stored API content into a display transcript (hides context blocks and tool plumbing).
export function displayTranscript(rows) {
  const out = []
  const toolNames = {}
  for (const r of rows) {
    const blocks = Array.isArray(r.content) ? r.content : []
    if (r.role === 'user') {
      const texts = blocks.filter((b) => b.type === 'text' && !b.text.startsWith(CONTEXT_TAG)).map((b) => b.text)
      if (texts.length) out.push({ role: 'user', text: texts.join('\n'), at: r.created_at })
      for (const b of blocks.filter((x) => x.type === 'tool_result')) {
        out.push({ role: 'tool', name: toolNames[b.tool_use_id] || 'tool', ok: !b.is_error, at: r.created_at })
      }
    } else {
      for (const b of blocks) {
        if (b.type === 'text' && b.text.trim()) out.push({ role: 'assistant', text: b.text, at: r.created_at })
        if (b.type === 'tool_use') toolNames[b.id] = b.name
      }
    }
  }
  // merge consecutive assistant texts
  return out.reduce((acc, m) => {
    const prev = acc.at(-1)
    if (prev && prev.role === 'assistant' && m.role === 'assistant') prev.text += `\n\n${m.text}`
    else acc.push({ ...m })
    return acc
  }, [])
}
