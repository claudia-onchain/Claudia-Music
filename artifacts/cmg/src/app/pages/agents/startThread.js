import { api } from '../../../lib/api.js'

// Create a conversation with an agent and open it; `prompt` is auto-sent once by the chat view.
export async function startThread(nav, agentId, { prompt, releaseId } = {}) {
  const { thread } = await api.post('/api/agents/threads', releaseId ? { agent: agentId, releaseId } : { agent: agentId })
  nav(`/app/agents/${thread.id}${prompt ? `?prompt=${encodeURIComponent(prompt)}` : ''}`)
  return thread
}
