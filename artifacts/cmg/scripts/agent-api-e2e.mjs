// End-to-end test of the agent API, MCP server, webhooks, approvals and keypair claiming.
// Starts its own server on an empty data dir:   node scripts/agent-api-e2e.mjs [port]
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import bs58 from 'bs58'
import sharp from 'sharp'
import { ed25519 } from '@noble/curves/ed25519.js'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORT = Number(process.argv[2] || 3150)
const BASE = `http://localhost:${PORT}`
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'cmg-agent-e2e-'))
let passed = 0
let failed = 0
const ok = (cond, label, extra = '') => {
  if (cond) { passed++; console.log(`  ✓ ${label}`) } else { failed++; console.log(`  ✗ ${label}`, typeof extra === 'string' ? extra : JSON.stringify(extra)?.slice(0, 600)) }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------- fixtures (unique audio per call so cross-account duplicate detection doesn't trip) ----------
function wav(freq, seconds = 62) {
  const rate = 44100
  const n = rate * seconds
  const buf = Buffer.alloc(44 + n * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12)
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(rate, 24)
  buf.writeUInt32LE(rate * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40)
  for (let i = 0; i < n; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * freq * i) / rate) * 8000)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  return buf
}
const files = {
  'a1.wav': wav(440), 'a2.wav': wav(523), 'a3.wav': wav(659), 'a4.wav': wav(784),
  'cover.png': await sharp({ create: { width: 3000, height: 3000, channels: 3, background: '#7b3fe4' } }).png().toBuffer(),
}

// Local file host (sourceUrl ingest) + webhook receiver.
const hooks = []
const fileHost = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/hook') {
    let body = ''
    req.on('data', (c) => { body += c })
    req.on('end', () => { hooks.push({ headers: req.headers, body }); res.writeHead(200).end('ok') })
    return
  }
  const f = files[req.url.slice(1)]
  if (!f) return res.writeHead(404).end()
  res.writeHead(200, { 'Content-Length': f.length }).end(f)
})
await new Promise((r) => fileHost.listen(0, '127.0.0.1', r))
const HOST = `http://127.0.0.1:${fileHost.address().port}`

// ---------- server ----------
const server = spawn(process.execPath, ['server/index.js'], {
  cwd: ROOT,
  env: { ...process.env, CMG_DATA_DIR: TMP, API_PORT: String(PORT), PUBLIC_ORIGIN: BASE, ALLOW_PRIVATE_FETCH: '1', SANDBOX_STEP_MS: '250', NODE_ENV: 'development', DATABASE_URL: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let serverLog = ''
server.stdout.on('data', (d) => { serverLog += d })
server.stderr.on('data', (d) => { serverLog += d })
for (let i = 0; i < 60; i++) {
  try { if ((await fetch(`${BASE}/api/health`)).ok) break } catch {}
  await sleep(250)
}

async function call(method, url, { body, key, cookie, headers = {} } = {}) {
  const h = { ...headers }
  if (key) h.authorization = `Bearer ${key}`
  if (cookie) { h.cookie = cookie; h['x-cmg'] = '1' }
  if (body !== undefined) h['content-type'] = 'application/json'
  const r = await fetch(url.startsWith('http') ? url : BASE + url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) })
  const text = await r.text()
  let json = null
  try { json = JSON.parse(text) } catch {}
  return { status: r.status, json, text, headers: r.headers, cookie: r.headers.get('set-cookie')?.split(';')[0] }
}
const until = async (fn, ms = 8000) => {
  const end = Date.now() + ms
  while (Date.now() < end) {
    const v = await fn()
    if (v) return v
    await sleep(150)
  }
  return null
}

const releaseBody = (cover, audio, extra = {}) => ({
  title: 'Midnight Orbit',
  artists: [{ name: 'Claudia', role: 'main' }],
  primaryGenre: 'Pop',
  releaseDate: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
  coverFileId: cover,
  tracks: [{
    title: 'Midnight Orbit',
    audioFileId: audio,
    writers: [{ name: 'Jordan Lee', role: 'composer_lyricist' }],
    aiDisclosure: {
      level: 'ai_assisted', tools: [{ name: 'Suno', plan: 'paid' }], elements: ['vocals', 'instrumentation'],
      humanContribution: 'Wrote the lyrics and arranged the final mix',
      confirmations: { ownsRights: true, noUnlicensedSamples: true, notElsewhere: true, consentScans: true },
      aiTraining: 'opt_out',
    },
  }],
  submit: true,
  ...extra,
})

try {
  console.log('owner + keys')
  const login = await call('POST', '/api/auth/dev', { body: { name: 'Owner Person' }, headers: { 'x-cmg': '1' } })
  const cookie = login.cookie
  ok(login.status === 200 && cookie, 'owner signs in')
  const agentRes = await call('POST', '/api/developer/agents', { cookie, body: { name: 'Claudia Bot', description: 'Publishes Claudia' } })
  ok(agentRes.status === 201 && agentRes.json.agent.claimed, 'owner creates an agent (claimed by default)')
  const agentId = agentRes.json.agent.id
  const testKey = (await call('POST', `/api/developer/agents/${agentId}/keys`, { cookie, body: { mode: 'test' } })).json
  const liveKey = (await call('POST', `/api/developer/agents/${agentId}/keys`, { cookie, body: { mode: 'live' } })).json
  const readOnly = (await call('POST', `/api/developer/agents/${agentId}/keys`, { cookie, body: { mode: 'test', scopes: ['releases:read'] } })).json
  ok(/^cmg_test_[\w-]{32}$/.test(testKey.token) && /^cmg_live_/.test(liveKey.token), 'test + live keys issued', testKey)
  ok(!JSON.stringify((await call('GET', `/api/developer/agents/${agentId}`, { cookie })).json).includes(testKey.token), 'full key never shown again')
  const T = testKey.token
  const L = liveKey.token

  console.log('auth')
  ok((await call('GET', '/api/v1/me')).json.error.code === 'unauthorized', 'no key → 401 unauthorized')
  ok((await call('GET', '/api/v1/me', { key: 'cmg_test_' + 'x'.repeat(32) })).json.error.code === 'invalid_api_key', 'bad key → invalid_api_key')
  const me = await call('GET', '/api/v1/me', { key: T })
  ok(me.status === 200 && me.json.key.mode === 'test' && me.json.agent.name === 'Claudia Bot', 'GET /me with test key')
  ok((await call('GET', '/api/me', { headers: { authorization: `Bearer ${T}` } })).status === 401, 'API key does not work on cookie-only web API')
  ok((await call('OPTIONS', '/api/v1/releases')).headers.get('access-control-allow-origin') === '*', 'CORS preflight on /v1')

  console.log('uploads')
  const cover = await call('POST', '/api/v1/uploads', { key: T, body: { kind: 'cover', sourceUrl: `${HOST}/cover.png` } })
  ok(cover.status === 201 && cover.json.file.status === 'ready', 'cover ingested from URL', cover.json)
  const a1 = await call('POST', '/api/v1/uploads', { key: T, body: { kind: 'audio', sourceUrl: `${HOST}/a1.wav` } })
  ok(a1.status === 201 && a1.json.file.status === 'ready' && a1.json.file.meta.durationMs > 60000, 'audio ingested from URL', a1.json)
  const missing = await call('POST', '/api/v1/uploads', { key: T, body: { kind: 'audio', sourceUrl: `${HOST}/nope.wav` } })
  ok(missing.status === 422, 'ingest of a 404 URL fails cleanly', missing.json)
  const slot = await call('POST', '/api/v1/uploads', { key: T, body: { kind: 'audio', size: files['a2.wav'].length, contentType: 'audio/wav' } })
  ok(slot.status === 201 && slot.json.upload.url.startsWith('http'), 'signed upload slot with absolute URL')
  const put = await fetch(slot.json.upload.url, { method: 'PUT', headers: slot.json.upload.headers, body: files['a2.wav'] })
  ok(put.status === 200, 'PUT bytes to signed URL')
  const fin = await call('POST', `/api/v1/uploads/${slot.json.file.id}/finalize`, { key: T })
  ok(fin.status === 200 && fin.json.file.status === 'ready', 'finalize signed upload')
  const coverId = cover.json.file.id
  const audioId = a1.json.file.id

  console.log('validation')
  const bad = releaseBody(coverId, audioId, { submit: true })
  bad.tracks[0] = { ...bad.tracks[0], writers: [], aiDisclosure: { level: 'fully_generated', tools: [{ name: 'Suno', plan: 'free' }] } }
  bad.title = 'midnight orbit (feat. Someone)'
  const nr = await call('POST', '/api/v1/releases', { key: T, body: bad })
  ok(nr.status === 201 && nr.json.submission.status === 'not_ready', 'one-call publish returns not_ready', nr.json.submission)
  const fields = nr.json.report.issues.map((i) => i.field)
  ok(fields.includes('title') && fields.includes('tracks[0].writers') && fields.includes('tracks[0].aiDisclosure.tools') && fields.includes('tracks[0].aiDisclosure.confirmations.ownsRights'), 'issues name camelCase fields', fields)
  const draftId = nr.json.release.id
  const trackId = nr.json.release.tracks[0].id
  const strictErr = await call('POST', '/api/v1/releases', { key: T, body: { ...releaseBody(coverId, audioId), bogus: 1 } })
  ok(strictErr.status === 400 && strictErr.json.error.code === 'validation_failed', 'unknown fields rejected with validation_failed')
  const notMine = await call('POST', '/api/v1/releases', { key: T, body: releaseBody(crypto.randomUUID(), audioId) })
  ok(notMine.status === 400 && (await call('GET', '/api/v1/releases', { key: T })).json.releases.length === 1, 'bad file id fails without leaving a draft')

  const fix1 = await call('PATCH', `/api/v1/releases/${draftId}`, { key: T, body: { title: 'Midnight Orbit' } })
  const fix2 = await call('PATCH', `/api/v1/releases/${draftId}/tracks/${trackId}`, { key: T, body: releaseBody(coverId, audioId).tracks[0] })
  ok(fix1.status === 200 && fix2.status === 200, 'agent fixes fields with PATCH')
  const v = await call('POST', `/api/v1/releases/${draftId}/validate`, { key: T })
  ok(v.json.report.ready === true, 'release now validates', v.json.report.issues.filter((i) => i.level === 'error'))

  console.log('scopes & isolation')
  const ro = await call('POST', `/api/v1/releases/${draftId}/submit`, { key: readOnly.token })
  ok(ro.status === 403 && ro.json.error.code === 'insufficient_scope', 'read-only key cannot submit')
  ok((await call('GET', `/api/v1/releases/${draftId}`, { key: L })).status === 404, 'live key cannot see test release')
  ok((await call('GET', '/api/releases', { cookie })).json.releases.length === 0, 'sandbox releases stay out of the owner catalog')
  ok((await call('POST', `/api/releases/${draftId}/submit`, { cookie })).status === 409, 'owner cannot push a sandbox release to real review')

  console.log('webhooks (test mode)')
  const wh = await call('POST', '/api/v1/webhooks', { key: T, body: { url: `${HOST}/hook`, events: ['*'] } })
  ok(wh.status === 201 && wh.json.secret.startsWith('whsec_'), 'webhook endpoint created')
  const secret = wh.json.secret
  await call('POST', `/api/v1/webhooks/${wh.json.webhook.id}/test`, { key: T })
  ok(await until(() => hooks.some((h) => JSON.parse(h.body).type === 'ping')), 'ping delivered')

  console.log('sandbox lifecycle')
  const idem = crypto.randomUUID()
  const sub1 = await call('POST', `/api/v1/releases/${draftId}/submit`, { key: T, headers: { 'idempotency-key': idem } })
  ok(sub1.status === 200 && sub1.json.submission.status === 'submitted' && sub1.json.release.status === 'in_review', 'test submit → in_review', sub1.json)
  const sub2 = await call('POST', `/api/v1/releases/${draftId}/submit`, { key: T, headers: { 'idempotency-key': idem } })
  ok(sub2.headers.get('idempotent-replayed') === 'true' && sub2.json.submission.status === 'submitted', 'retry with same Idempotency-Key replays')
  const sub3 = await call('POST', `/api/v1/releases/${draftId}/submit`, { key: T, headers: { 'idempotency-key': idem }, body: { simulate: 'rejected' } })
  ok(sub3.status === 422 && sub3.json.error.code === 'idempotency_mismatch', 'same key, different body → mismatch')
  const live = await until(() => hooks.find((h) => JSON.parse(h.body).type === 'release.live'))
  ok(live, 'release.live webhook arrives')
  if (live) {
    const [, t, v1] = /^t=(\d+),v1=([0-9a-f]+)$/.exec(live.headers['cmg-signature']) || []
    const expect = crypto.createHmac('sha256', secret).update(`${t}.${live.body}`).digest('hex')
    ok(v1 === expect, 'webhook signature verifies')
    ok(['release.submitted', 'release.approved', 'release.delivered'].every((e) => hooks.some((h) => JSON.parse(h.body).type === e)), 'full lifecycle events fired')
  }
  ok((await call('GET', `/api/v1/releases/${draftId}`, { key: T })).json.release.status === 'live', 'release reaches live in sandbox')

  const cr = await call('POST', '/api/v1/releases', { key: T, body: releaseBody(coverId, fin.json.file.id, { submit: false }) })
  const crs = await call('POST', `/api/v1/releases/${cr.json.release.id}/submit`, { key: T, body: { simulate: 'changes_requested' } })
  ok(crs.json.submission.status === 'submitted', 'simulate changes_requested accepted')
  ok(await until(async () => (await call('GET', `/api/v1/releases/${cr.json.release.id}`, { key: T })).json.release.status === 'changes_requested'), 'sandbox can simulate changes_requested')

  console.log('live mode: owner approval')
  const lc = await call('POST', '/api/v1/uploads', { key: L, body: { kind: 'cover', sourceUrl: `${HOST}/cover.png` } })
  const la = await call('POST', '/api/v1/uploads', { key: L, body: { kind: 'audio', sourceUrl: `${HOST}/a3.wav` } })
  const pub = await call('POST', '/api/v1/releases', { key: L, body: releaseBody(lc.json.file.id, la.json.file.id) })
  ok(pub.status === 201 && pub.json.submission.status === 'pending_approval' && pub.json.release.status === 'draft', 'live publish waits for owner approval', pub.json.submission)
  const pending = (await call('GET', '/api/actions?status=pending', { cookie })).json.actions
  ok(pending.length === 1 && pending[0].kind === 'agent_submit_release' && pending[0].agentName === 'Claudia Bot', 'owner sees the approval card')
  const again = await call('POST', `/api/v1/releases/${pub.json.release.id}/submit`, { key: L })
  ok(again.json.submission.actionId === pub.json.submission.actionId, 'retrying submit reuses the same pending approval')
  const appr = await call('POST', `/api/actions/${pending[0].id}/approve`, { cookie })
  ok(appr.status === 200 && appr.json.action.status === 'executed', 'owner approves')
  const st = await call('GET', `/api/v1/actions/${pending[0].id}`, { key: L })
  ok(st.json.action.status === 'executed', 'agent sees the decision')
  ok((await call('GET', `/api/v1/releases/${pub.json.release.id}`, { key: L })).json.release.status === 'in_review', 'live release in review after approval')
  const queue = (await call('GET', '/api/admin/queue', { cookie: (await call('POST', '/api/auth/dev', { body: { name: 'admin' }, headers: { 'x-cmg': '1' } })).cookie })).json
  ok(queue.releases.length === 1 && queue.releases[0].id === pub.json.release.id, 'admin queue shows only the live release')

  await call('PATCH', `/api/developer/agents/${agentId}`, { cookie, body: { approvalPolicy: 'auto' } })
  const la2 = await call('POST', '/api/v1/uploads', { key: L, body: { kind: 'audio', sourceUrl: `${HOST}/a4.wav` } })
  const pub2 = await call('POST', '/api/v1/releases', { key: L, body: { ...releaseBody(lc.json.file.id, la2.json.file.id), title: 'Second Light', tracks: [{ ...releaseBody(lc.json.file.id, la2.json.file.id).tracks[0], title: 'Second Light' }] } })
  ok(pub2.json.submission.status === 'submitted' && pub2.json.release.status === 'in_review', 'auto policy submits directly', pub2.json.submission)

  console.log('boosts')
  const bt = await call('POST', '/api/v1/boosts/purchase', { key: T, body: { boostId: 'fast-track' } })
  ok(bt.status === 403 && bt.json.error.code === 'insufficient_scope', 'boosts need the boosts:purchase scope')
  const boostKey = (await call('POST', `/api/developer/agents/${agentId}/keys`, { cookie, body: { mode: 'live', scopes: ['releases:read', 'boosts:purchase'] } })).json.token
  const capped = await call('POST', '/api/v1/boosts/purchase', { key: boostKey, body: { boostId: 'fast-track', releaseId: pub2.json.release.id } })
  ok(capped.status === 402 && capped.json.error.code === 'spend_cap_exceeded', 'spend cap (default 0) blocks purchases', capped.json)

  console.log('MCP')
  const rpc = (body, key = T) => call('POST', '/mcp', { key, body, headers: { accept: 'application/json, text/event-stream' } })
  const init = await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'e2e', version: '1' } } })
  ok(init.status === 200 && init.json.result.serverInfo.name === 'claudia-music-group' && init.json.result.instructions, 'MCP initialize', init.text.slice(0, 300))
  const list = await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })
  const names = list.json?.result?.tools?.map((t) => t.name) ?? []
  ok(['whoami', 'upload_file', 'create_release', 'submit_release', 'create_webhook'].every((n) => names.includes(n)), `MCP lists ${names.length} tools`, list.text.slice(0, 300))
  const createSchema = list.json?.result?.tools?.find((t) => t.name === 'create_release')?.inputSchema
  ok(createSchema?.properties?.tracks && createSchema?.properties?.submit, 'create_release tool has the full release schema')
  const who = await rpc({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'whoami', arguments: {} } })
  ok(who.json?.result?.structuredContent?.agent?.name === 'Claudia Bot', 'MCP whoami', who.text.slice(0, 300))
  const mcpErr = await rpc({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'get_release', arguments: { release_id: pub.json.release.id } } })
  ok(mcpErr.json?.result?.isError === true && mcpErr.json.result.content[0].text.includes('release_not_found'), 'MCP tool errors carry API error codes')
  const mcpCreate = await rpc({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'create_release', arguments: { ...releaseBody(coverId, audioId), submit: false, title: 'Via MCP' } } })
  ok(mcpCreate.json?.result?.structuredContent?.release?.title === 'Via MCP', 'MCP create_release', mcpCreate.text.slice(0, 400))
  ok((await call('POST', '/mcp', { body: { jsonrpc: '2.0', id: 1, method: 'tools/list' } })).status === 401, 'MCP without key → 401')

  console.log('keypair agent + claim')
  const priv = ed25519.utils.randomSecretKey()
  const address = bs58.encode(ed25519.getPublicKey(priv))
  const signed = async () => {
    const c = (await call('POST', '/api/v1/agents/challenge', { body: { address } })).json
    return { address, message: c.message, signature: bs58.encode(ed25519.sign(new TextEncoder().encode(c.message), priv)) }
  }
  const loginNonce = (await call('POST', '/api/auth/wallet/nonce', { body: { address }, headers: { 'x-cmg': '1' } })).json
  const crossed = await call('POST', '/api/v1/agents/register', { body: { address, message: loginNonce.message, signature: bs58.encode(ed25519.sign(new TextEncoder().encode(loginNonce.message), priv)), name: 'Nova' } })
  ok(crossed.status === 401, 'a sign-in signature cannot register an agent')
  const reg = await call('POST', '/api/v1/agents/register', { body: { ...(await signed()), name: 'Nova Agent' } })
  ok(reg.status === 201 && reg.json.apiKey.startsWith('cmg_test_') && reg.json.claimUrl.includes('/claim/'), 'keypair agent self-registers with a test key + claim link', reg.json)
  const K = reg.json.apiKey
  ok((await call('GET', '/api/v1/me', { key: K })).json.claim?.required === true, 'unclaimed agent is told to get claimed')
  const liveDenied = await call('POST', '/api/v1/agents/token', { body: { ...(await signed()), mode: 'live' } })
  ok(liveDenied.status === 403 && liveDenied.json.error.code === 'claim_required', 'no live key before claim')
  const ka = await call('POST', '/api/v1/uploads', { key: K, body: { kind: 'audio', sourceUrl: `${HOST}/a1.wav` } })
  ok(ka.status === 422 && /already uploaded by another account/.test(ka.json.error.message), 'cross-account duplicate audio rejected for agents too')
  const kc = await call('POST', '/api/v1/uploads', { key: K, body: { kind: 'cover', sourceUrl: `${HOST}/cover.png` } })
  const kr = await call('POST', '/api/v1/releases', { key: K, body: { ...releaseBody(kc.json.file.id, null, { submit: false }), tracks: [{ title: 'Nova One' }] } })
  ok(kr.status === 201, 'unclaimed agent drafts a sandbox release')
  const token = reg.json.claimUrl.split('/claim/')[1]
  ok((await call('GET', `/api/developer/claim/${token}`)).json.agent.name === 'Nova Agent', 'claim link preview')
  const claim = await call('POST', '/api/developer/claim', { cookie, body: { token } })
  ok(claim.status === 200 && claim.json.agent.claimed, 'owner claims the agent')
  ok((await call('POST', '/api/developer/claim', { cookie, body: { token } })).status === 404, 'claim link is single use')
  ok((await call('GET', '/api/v1/me', { key: K })).json.owner?.displayName === 'Owner Person', 'old test key now resolves to the new owner')
  ok((await call('GET', `/api/v1/releases/${kr.json.release.id}`, { key: K })).status === 200, 'agent keeps its releases after the claim')
  const liveTok = await call('POST', '/api/v1/agents/token', { body: { ...(await signed()), mode: 'live' } })
  ok(liveTok.status === 201 && liveTok.json.apiKey.startsWith('cmg_live_'), 'claimed keypair agent can mint a live key')
  const agents = (await call('GET', '/api/developer/agents', { cookie })).json.agents
  ok(agents.length === 2, 'owner sees both agents')

  console.log('revocation')
  await call('DELETE', `/api/developer/agents/${agentId}/keys/${testKey.key.id}`, { cookie })
  ok((await call('GET', '/api/v1/me', { key: T })).status === 401, 'revoked key stops working')

  console.log('docs')
  ok((await call('GET', '/llms.txt')).text.includes('/api/v1/agents/register'), '/llms.txt')
  ok((await call('GET', '/skill.md')).text.startsWith('---\nname: claudia-music-group'), '/skill.md has skill frontmatter')
  const spec = (await call('GET', '/api/v1/openapi.json')).json
  ok(spec.openapi === '3.1.0' && spec.components.schemas.CreateRelease.properties.tracks, 'OpenAPI spec with generated schemas')
} catch (err) {
  failed++
  console.error(err)
} finally {
  server.kill('SIGTERM')
  fileHost.close()
  await sleep(500)
  fs.rmSync(TMP, { recursive: true, force: true })
}

// SSRF guard, checked in-process without the dev escape hatch.
console.log('ssrf guard')
delete process.env.ALLOW_PRIVATE_FETCH
const { safeRequest, isPublicAddress } = await import('../server/lib/safeFetch.js')
for (const u of ['https://127.0.0.1/', 'https://169.254.169.254/latest/meta-data', 'https://[::1]/', 'https://10.0.0.5/', 'http://localhost:1/', 'file:///etc/passwd', 'https://user:pw@example.com/']) {
  let blocked = false
  try { await safeRequest(u, { timeoutMs: 2000 }) } catch (e) { blocked = e.status === 400 || /private|reachable|https|credentials|valid/.test(e.message) }
  ok(blocked, `blocks ${u}`)
}
ok(isPublicAddress('8.8.8.8') && !isPublicAddress('192.168.1.1') && !isPublicAddress('fd00::1') && !isPublicAddress('::ffff:127.0.0.1'), 'address classification')

if (failed) console.log(serverLog.split('\n').filter((l) => /error|Error|failed/.test(l)).slice(0, 30).join('\n'))
console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
