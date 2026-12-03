import Anthropic from '@anthropic-ai/sdk'
import { config } from '../config.js'

let client = null
export function anthropic() {
  if (!config.ai.enabled) return null
  client ||= new Anthropic({ apiKey: config.ai.apiKey, baseURL: config.ai.baseURL })
  return client
}

// Shared request settings. On the direct Anthropic API we opt into server-side refusal fallbacks
// (a declined request is retried on a fallback model inside the same call). Replit's AI
// Integrations proxy only exposes the core Messages API, so it's left off there.
export function baseParams() {
  const p = {
    model: config.ai.model,
    output_config: { effort: 'medium' },
  }
  if (!config.ai.viaReplit && config.ai.model.startsWith('claude-opus-5-5')) {
    p.betas = ['server-side-fallback-2026-07-01']
    p.fallbacks = 'default'
  }
  return p
}

// Streams one assistant turn. Uses the beta surface only when a beta is requested.
export function streamTurn(params) {
  const c = anthropic()
  const base = baseParams()
  const req = { ...base, ...params }
  return base.betas ? c.beta.messages.stream(req) : c.messages.stream(req)
}

export async function createMessage(params) {
  const c = anthropic()
  const base = baseParams()
  const req = { ...base, ...params }
  return base.betas ? c.beta.messages.create(req) : c.messages.create(req)
}

export { Anthropic }
