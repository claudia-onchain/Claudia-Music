// Offline test of the agent loop: a scripted fake model drives the real runner, tools, DB and
// approval gate. Run with an empty data dir:  CMG_DATA_DIR=/tmp/x node scripts/agent-loop-test.mjs
import { EventEmitter } from 'node:events'
import { initDb, one, query } from '../server/db/index.js'
import { devUser } from '../server/auth/users.js'
import { runAgentTurn } from '../server/agents/runner.js'
import { toolDefs, TOOL_NAMES } from '../server/agents/tools.js'
import { AGENTS } from '../server/agents/definitions.js'
import { decideAction } from '../server/agents/actions.js'
import { grantCredits, balance } from '../server/lib/credits.js'

let failed = 0
const ok = (c, l, x = '') => { console.log(`  ${c ? '✓' : '✗'} ${l} ${c ? '' : x}`); if (!c) failed++ }

await initDb()
const user = await devUser('Loop Tester')
const other = await devUser('Someone Else')
const r = await one(`INSERT INTO releases (user_id, title, artists) VALUES ($1, 'neon rain', '[{"name":"Loop Tester","role":"main"}]') RETURNING *`, [user.id])
await query(`INSERT INTO tracks (release_id, user_id, title) VALUES ($1, $2, 'neon rain')`, [r.id, user.id])
const foreign = await one(`INSERT INTO releases (user_id, title) VALUES ($1, 'not yours') RETURNING *`, [other.id])
const thread = await one(`INSERT INTO agent_threads (user_id, agent, release_id) VALUES ($1, 'release', $2) RETURNING *`, [user.id, r.id])

console.log('tool schemas')
for (const a of Object.values(AGENTS)) {
  const defs = toolDefs(a.tools)
  ok(defs.every((d) => d.input_schema.type === 'object' && d.eager_input_streaming), `${a.id}: ${defs.length} tools have object schemas`)
}
ok(TOOL_NAMES.length >= 15, `${TOOL_NAMES.length} tools registered`)

// Fake stream mimicking MessageStream: emits 'text' and 'streamEvent', resolves finalMessage().
function fakeStream(message) {
  const em = new EventEmitter()
  setTimeout(() => {
    for (const b of message.content) {
      if (b.type === 'text') em.emit('text', b.text)
      if (b.type === 'tool_use') em.emit('streamEvent', { type: 'content_block_start', content_block: b })
    }
  }, 0)
  return Object.assign(em, { finalMessage: () => new Promise((res) => setTimeout(() => res(message), 5)) })
}
const tu = (id, name, input) => ({ type: 'tool_use', id, name, input })
const script = [
  { stop_reason: 'tool_use', content: [{ type: 'text', text: 'Let me look.' }, tu('t1', 'validate_release', { release_id: r.id }), tu('t2', 'get_release', { release_id: foreign.id })] },
  { stop_reason: 'tool_use', content: [tu('t3', 'update_release', { release_id: r.id, fields: { title: 'Neon Rain', primaryGenre: 'Electronic' } }), tu('t4', 'update_release', { release_id: r.id, fields: { userId: 'x' } })] },
  { stop_reason: 'tool_use', content: [tu('t5', 'propose_boost', { boost_id: 'fast-track', release_id: r.id, reason: 'Your date is close.' }), tu('t6', 'not_a_tool', {})] },
  { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Fixed the title casing and genre. Approve the fast-track card if you want it.' }] },
]
let calls = 0
const seen = []
const deps = { streamTurn: (params) => { seen.push(structuredClone(params)); return fakeStream(script[calls++]) } }
const events = []
console.log('loop')
await runAgentTurn({ user, thread, text: 'Fix my release please', emit: (e, d) => events.push([e, d]), deps })
ok(calls === 4, 'ran 4 model turns')
ok(events.some(([e, d]) => e === 'text' && d.delta === 'Let me look.'), 'streams text')
const results = Object.fromEntries(events.filter(([e]) => e === 'tool_result').map(([, d]) => [d.id, d]))
ok(results.t1?.ok, 'validate_release ran')
ok(results.t2 && !results.t2.ok, "can't read another account's release via tools", JSON.stringify(results.t2))
ok(results.t3?.ok, 'update_release ran')
ok(results.t4 && !results.t4.ok && /INVALID_INPUT/.test(results.t4.preview), 'unknown field rejected by schema', JSON.stringify(results.t4))
ok(results.t6 && !results.t6.ok, 'unknown tool rejected')
ok(events.some(([e]) => e === 'action_pending'), 'approval card emitted')
ok(events.at(-1)[0] === 'done' && events.at(-1)[1].mutated, 'done with mutated=true')
const after = await one('SELECT title, primary_genre FROM releases WHERE id = $1', [r.id])
ok(after.title === 'Neon Rain' && after.primary_genre === 'Electronic', 'release actually updated')
const last = seen.at(-1).messages
ok(last.at(-2).role === 'assistant' && last.at(-1).content.every((b) => b.type === 'tool_result') && last.at(-1).content.length === 2, 'tool results returned together after assistant turn')
ok(last[0].content[0].text.startsWith('<cmg_context>'), 'context block prepended')

console.log('approval gate')
const action = await one(`SELECT * FROM agent_actions WHERE user_id = $1 AND status = 'pending'`, [user.id])
ok(action && action.cost_credits === 5, 'pending action with cost')
ok((await balance(user.id)) === 3, 'no credits spent before approval')
try { await decideAction(other, action.id, 'approve'); ok(false, 'other user cannot approve') } catch (e) { ok(e.status === 404, 'other user cannot approve') }
try { await decideAction(user, action.id, 'approve'); ok(false, 'insufficient credits fails') } catch (e) { ok(e.status === 402, 'approval with too few credits fails cleanly') }
await query(`UPDATE agent_actions SET status = 'pending' WHERE id = $1`, [action.id])
await grantCredits(user.id, 10, 'test')
const done = await decideAction(user, action.id, 'approve')
ok(done.status === 'executed' && (await balance(user.id)) === 8, 'approved → executed, 5 credits spent')
ok((await one('SELECT fast_track FROM releases WHERE id = $1', [r.id])).fast_track, 'fast-track applied')

console.log('history repair')
await query(`INSERT INTO agent_messages (thread_id, role, content) VALUES ($1, 'assistant', $2)`, [thread.id, JSON.stringify([tu('dangling', 'list_tasks', {})])])
calls = 0
script.splice(0, script.length, { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hi again.' }] })
await runAgentTurn({ user, thread, text: 'hello?', emit: () => {}, deps })
const msgs = seen.at(-1).messages
const idx = msgs.findIndex((m) => m.role === 'assistant' && m.content.some?.((b) => b.id === 'dangling'))
ok(idx >= 0 && msgs[idx + 1].content[0].tool_use_id === 'dangling', 'dangling tool_use answered before next turn')

console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
