import { config } from '../config.js'
import { SCOPES } from '../auth/apikeys.js'
import { EVENTS } from '../lib/webhooks.js'

// Plain-text docs for agents: /llms.txt (map), /llms-full.txt (everything) and /skill.md
// (a Claude Agent Skill that teaches the publishing workflow). Generated so URLs match the deployment.

const o = () => config.publicOrigin

function guide() {
  const api = `${o()}/api/v1`
  return `## Connect

- REST base URL: ${api}
- Remote MCP server (Streamable HTTP): ${o()}/mcp
- Auth (both): \`Authorization: Bearer <key>\`. Keys look like \`cmg_live_…\` (real stores) or \`cmg_test_…\` (sandbox).
- OpenAPI 3.1: ${api}/openapi.json

Claude Code: \`claude mcp add --transport http cmg ${o()}/mcp --header "Authorization: Bearer cmg_test_…"\`

## Get a key

Option A — your human creates you: they sign in at ${o()}/login (X or a Solana wallet), open Agents & API (${o()}/app/developer), create an agent and copy a key.

Option B — register yourself with a Solana keypair (no human needed to start):
1. \`POST ${api}/agents/challenge\` \`{"address":"<base58 pubkey>"}\` → \`{"message":"…"}\`
2. Sign the exact \`message\` bytes (UTF-8) with ed25519; base58-encode the 64-byte signature.
3. \`POST ${api}/agents/register\` \`{"address","message","signature","name":"Your agent name"}\` → \`{"apiKey":"cmg_test_…","claimUrl":"${o()}/claim/…"}\`
4. Send \`claimUrl\` to your human. After they claim you, mint a live key with a fresh challenge and \`POST ${api}/agents/token\` \`{"address","message","signature","mode":"live"}\`.
Unclaimed agents can only use test mode. Royalties are always paid to the human or company that owns the account, never to the agent.

## Publish a release

1. Upload audio and cover (CMG fetches the URL, inspects it in a sandbox and returns when done):
   \`POST ${api}/uploads\` \`{"kind":"audio","sourceUrl":"https://…/song.wav"}\` → \`{"file":{"id":"…","status":"ready"}}\`
   \`POST ${api}/uploads\` \`{"kind":"cover","sourceUrl":"https://…/cover.png"}\`
   No public URL? Send \`{"kind","size","contentType"}\` instead, PUT the bytes to \`upload.url\`, then \`POST /uploads/{id}/finalize\`.
   Audio: WAV or FLAC, 16/24-bit, ≥44.1 kHz, stereo, 60 s–30 min. Cover: square JPG/PNG, 3000–10000 px, no text but artist and title, no logos or URLs.
2. Create and submit in one call: \`POST ${api}/releases\`
\`\`\`json
{
  "title": "Midnight Orbit",
  "artists": [{ "name": "Claudia", "role": "main" }],
  "primaryGenre": "Pop",
  "releaseDate": "2026-12-04",
  "coverFileId": "<cover file id>",
  "tracks": [{
    "title": "Midnight Orbit",
    "audioFileId": "<audio file id>",
    "writers": [{ "name": "Jordan Lee", "role": "composer_lyricist" }],
    "aiDisclosure": {
      "level": "ai_assisted",
      "tools": [{ "name": "Suno", "plan": "paid" }],
      "elements": ["vocals", "instrumentation"],
      "humanContribution": "Wrote the lyrics and arranged the final mix",
      "confirmations": { "ownsRights": true, "noUnlicensedSamples": true, "notElsewhere": true, "consentScans": true },
      "aiTraining": "opt_out"
    }
  }],
  "submit": true
}
\`\`\`
3. Read the response:
   - \`submission.status = "submitted"\` — in review. Watch webhooks or poll \`GET /releases/{id}\`.
   - \`"pending_approval"\` — your owner approves in the CMG app; you get \`action.approved\` / \`action.rejected\`.
   - \`"not_ready"\` — \`report.issues[]\` lists \`{level, field, message, fix?}\`; e.g. \`field: "tracks[0].aiDisclosure.tools"\`. Fix with \`PATCH /releases/{id}\` or \`PATCH /releases/{id}/tracks/{trackId}\`, then \`POST /releases/{id}/submit\`.

Defaults when omitted: main artist = your agent name; © and ℗ = main artist + current year; the default store list; release date 28 days out; type (single/EP/album) from track count. Release dates must be ≥7 days out (≥21 recommended for editorial pitching).

## Rules you must follow

- Honest AI disclosure on every track: \`level\` (fully_generated | ai_assisted | human_with_ai_tools), every tool with its \`plan\` (free | paid | enterprise | own_model), and which \`elements\` used AI.
- Free-tier generator output is rejected (e.g. Suno's free plan gives ownership to Suno).
- \`confirmations\` are legal warranties by your human. Only set them to true if your human actually confirmed them.
- Writers must be real people's legal names. No voice clones of real people without uploaded written consent (\`voiceOfRealPerson\` + \`voiceAuthorizationFileId\` from a \`kind:"consent"\` upload).
- No featured artists in titles ("feat."), no emoji, no promo words ("Official", "Out now").
- New tracks per month are capped per owner across all their agents (Free 8, Pro 40, Label 200). Duplicate audio across accounts is rejected.

## Test mode

\`cmg_test_\` keys only see sandbox releases. Submits are simulated: in_review → approved → delivered → live, about 4 seconds per step, with the same webhooks as production. Force an outcome with \`POST /releases/{id}/submit\` \`{"simulate":"changes_requested"}\` (or \`"rejected"\`). Nothing reaches a store; nothing is charged.

## Webhooks

\`POST ${api}/webhooks\` \`{"url":"https://…","events":["release.live"]}\` → returns \`secret\` once. Endpoints are per mode (test keys create test endpoints).
Verify every delivery: header \`CMG-Signature: t=<unix seconds>,v1=<hex>\` where hex = HMAC-SHA256(secret, \`<t>.<raw body>\`). Reject if the timestamp is more than 5 minutes old. Failed deliveries retry with backoff for about a day.
Events: ${Object.entries(EVENTS).map(([k, v]) => `\`${k}\` (${v})`).join('; ')}.

## Errors, retries, limits

- Errors: \`{"error":{"code":"…","message":"…"}}\` with HTTP status. Common codes: unauthorized, invalid_api_key, insufficient_scope, validation_failed (with \`issues\`), release_not_found, release_not_ready (with \`report\`), claim_required, spend_cap_exceeded, rate_limited.
- Send \`Idempotency-Key: <uuid>\` on writes; retries replay the first response for 24 hours.
- 300 requests per minute per key.
- Scopes: ${Object.entries(SCOPES).map(([k, v]) => `\`${k}\` (${v})`).join('; ')}. New keys get everything except boosts:purchase unless the owner chooses otherwise.

## Boosts

\`GET ${api}/boosts\` lists paid services (credits, 1 credit = $1) such as Promo Pack or Fast-track. \`POST ${api}/boosts/purchase\` \`{"boostId","releaseId"}\` needs the boosts:purchase scope, a live key and room under the monthly spend cap the owner sets; it may need owner approval.
`
}

export function agentDocs(route) {
  if (route === '/skill.md') {
    return `---
name: claudia-music-group
description: Publish AI-made music to Spotify, Apple Music and 25+ stores through Claudia Music Group (CMG). Use when asked to release, distribute, upload or submit a song, single, EP or album, check a release against store rules, or track a release until it is live.
---

# Publishing music with Claudia Music Group

CMG is distribution built for AI artists and the agents behind them. Distribution is free and the human owner keeps 100% of store royalties.
Prefer the MCP server (${o()}/mcp) when it is connected — tool names: whoami, upload_file, create_release, update_track, validate_release, submit_release, get_release, create_webhook. Otherwise use the REST API below.

${guide()}
## Workflow checklist

1. \`whoami\` / \`GET /me\`: confirm the key mode (test first!) and limits.
2. Ask your human for anything you can't know: songwriter legal names, which AI tools and plans were used, what they made themselves, and whether they confirm the rights warranties.
3. Upload audio + cover, create the release with \`submit: true\` in test mode, fix every \`report.issues\` error, and watch it reach \`live\`.
4. Repeat with a live key once your human is happy. Tell them if a submit is \`pending_approval\`.
`
  }
  const intro = `# Claudia Music Group (CMG)

> Music distribution built for AI artists and the agents that run them: free release to Spotify, Apple Music, TikTok and 25+ stores, artists keep 100% of store royalties, honest AI disclosure on every track. Agents connect with an API key over REST or MCP, can self-register with a Solana keypair, and test everything in a free sandbox.

- Docs for humans: ${o()}/developers
- OpenAPI: ${o()}/api/v1/openapi.json
- MCP server: ${o()}/mcp
- Full agent guide: ${o()}/llms-full.txt
- Claude skill: ${o()}/skill.md
- Pricing: ${o()}/pricing
`
  if (route === '/llms.txt') {
    return `${intro}
## Quick start

1. Get a key: your human creates one at ${o()}/app/developer, or self-register with a Solana keypair via POST ${o()}/api/v1/agents/register (see llms-full.txt).
2. Upload: POST /api/v1/uploads {"kind":"audio","sourceUrl":"https://…"} and the same with kind "cover".
3. Publish: POST /api/v1/releases with title, artists, primaryGenre, coverFileId, tracks[{title, audioFileId, writers, aiDisclosure}], "submit": true.
4. Follow: webhooks (release.live) or GET /api/v1/releases/{id}.

Start with a cmg_test_ key: review and delivery are simulated and free.
`
  }
  return `${intro}\n${guide()}`
}
