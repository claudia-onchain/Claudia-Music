// End-to-end API test. Run against a local server started with an empty data dir:
//   PORT=3101 node server/index.js   then   node scripts/e2e.mjs http://localhost:3101 <fixtures-dir>
// Fixtures: good.wav (stereo 16-bit 44.1k, >60s), cover.png (3000x3000), evil.wav (HTML), consent.pdf.
import fs from 'node:fs'
import path from 'node:path'
import bs58 from 'bs58'
import { ed25519 } from '@noble/curves/ed25519.js'

const BASE = process.argv[2] || 'http://localhost:3101'
const FIX = process.argv[3]
let passed = 0
let failed = 0
const ok = (cond, label, extra = '') => {
  if (cond) { passed++; console.log(`  ✓ ${label}`) } else { failed++; console.log(`  ✗ ${label} ${extra}`) }
}

class Client {
  constructor() { this.cookie = '' }
  async req(method, url, body, { headers = {}, raw = false } = {}) {
    const h = { ...headers }
    if (this.cookie) h.cookie = this.cookie
    if (!['GET', 'HEAD'].includes(method) && !('x-cmg' in headers)) h['x-cmg'] = '1'
    let payload
    if (raw) payload = body
    else if (body !== undefined) { h['content-type'] = 'application/json'; payload = JSON.stringify(body) }
    const r = await fetch(url.startsWith('http') ? url : BASE + url, { method, headers: h, body: payload, redirect: 'manual' })
    const set = r.headers.get('set-cookie')
    if (set) this.cookie = set.split(';')[0]
    const text = await r.text()
    let json = null
    try { json = JSON.parse(text) } catch {}
    return { status: r.status, json, text }
  }
  get(u) { return this.req('GET', u) }
  post(u, b, o) { return this.req('POST', u, b, o) }
  patch(u, b) { return this.req('PATCH', u, b) }
  put(u, b) { return this.req('PUT', u, b) }
  async upload(kind, file, contentType) {
    const buf = fs.readFileSync(path.join(FIX, file))
    const a = await this.post('/api/uploads', { kind, size: buf.length, contentType })
    if (a.status !== 201) return a
    const put = await this.req('PUT', a.json.uploadUrl, buf, { raw: true, headers: { ...a.json.headers, 'content-type': contentType } })
    if (put.status !== 200) return put
    return this.post(`/api/uploads/${a.json.fileId}/finalize`)
  }
}

console.log('auth')
const anon = new Client()
ok((await anon.get('/api/me')).status === 401, 'signed-out /me is 401')
const artist = new Client()
ok((await artist.post('/api/auth/dev', { name: 'Nova Static' })).status === 200, 'dev login')
const me = await artist.get('/api/me')
ok(me.status === 200 && me.json.credits === 3, 'welcome credits granted', JSON.stringify(me.json?.credits))
ok((await artist.post('/api/me/wallets/link', {}, { headers: { 'x-cmg': '0' } })).status === 403, 'CSRF: missing header blocked')
ok((await artist.req('PATCH', '/api/me', { bio: 'x' }, { headers: { 'x-cmg': '1', origin: 'https://evil.example' } })).status === 403, 'CSRF: foreign origin blocked')

console.log('uploads (sandboxed inspector)')
const cover = await artist.upload('cover', 'cover.png', 'image/png')
ok(cover.status === 200 && cover.json.file.status === 'ready' && cover.json.file.contentType === 'image/jpeg', 'cover accepted + re-encoded to JPEG', cover.text.slice(0, 200))
const audio = await artist.upload('audio', 'good.wav', 'audio/wav')
ok(audio.status === 200 && audio.json.file.meta.durationMs > 60000, 'audio accepted', audio.text.slice(0, 200))
const evil = await artist.upload('audio', 'evil.wav', 'audio/wav')
ok(evil.status === 422, 'HTML disguised as WAV rejected', evil.text.slice(0, 200))
const exe = await artist.post('/api/uploads', { kind: 'audio', size: 1000, contentType: 'application/x-msdownload' })
ok(exe.status === 415, 'executable content-type refused')
const big = await artist.post('/api/uploads', { kind: 'cover', size: 999_000_000, contentType: 'image/png' })
ok(big.status === 413, 'oversize refused')
const url = await artist.get(`/api/files/${audio.json.file.id}/url`)
const media = await fetch(BASE + url.json.url, { headers: { range: 'bytes=0-99' } })
ok(media.status === 206 && media.headers.get('x-content-type-options') === 'nosniff' && /sandbox/.test(media.headers.get('content-security-policy')), 'signed media URL: range + nosniff + sandbox CSP')

console.log('release')
const rel = await artist.post('/api/releases', { multi: false })
ok(rel.status === 201, 'create single')
const rid = rel.json.release.id
const full = await artist.get(`/api/releases/${rid}`)
const tid = full.json.release.tracks[0].id
let v = await artist.post(`/api/releases/${rid}/validate`)
ok(v.json.report.ready === false && v.json.report.errors > 0, `empty release has errors (${v.json.report.errors})`)
ok((await artist.patch(`/api/releases/${rid}`, { title: 'CHUCK KNOLL 🔥 (Official)' })).status === 200, 'patch title')
v = await artist.post(`/api/releases/${rid}/validate`)
ok(v.json.report.issues.some((i) => /emoji/.test(i.message)) && v.json.report.issues.some((i) => /promotional/.test(i.message)), 'lint catches emoji + promo words')
const date = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10)
const rp = await artist.patch(`/api/releases/${rid}`, { title: 'Chuck Knoll', primaryGenre: 'Hip Hop/Rap', coverFileId: cover.json.file.id, releaseDate: date, aiArtwork: { aiGenerated: false } })
ok(rp.status === 200, 'patch release metadata', rp.text.slice(0, 200))
const tp = await artist.patch(`/api/tracks/${tid}`, {
  title: 'Chuck Knoll', audioFileId: audio.json.file.id, explicit: false, previewStart: 23,
  writers: [{ name: 'Tarin Terry', role: 'composer_lyricist', publisher: 'LEVEL' }],
  aiDisclosure: { level: 'ai_assisted', tools: [{ name: 'Suno', plan: 'paid' }], elements: ['instrumentation'], humanContribution: 'I wrote and performed the lyrics.', voiceOfRealPerson: false, aiTraining: 'opt_out',
    confirmations: { ownsRights: true, noUnlicensedSamples: true, notElsewhere: true, consentScans: true } },
})
ok(tp.status === 200, 'patch track + AI disclosure', tp.text.slice(0, 300))
ok((await artist.patch(`/api/tracks/${tid}`, { audioFileId: evil.json.file.id })).status === 400, 'cannot attach a rejected file')
const consent = await artist.upload('consent', 'consent.pdf', 'application/pdf')
ok(consent.status === 200 && consent.json.file.contentType === 'application/pdf', 'consent PDF accepted', consent.text.slice(0, 200))
ok((await artist.patch(`/api/tracks/${tid}`, { aiDisclosure: { voiceOfRealPerson: true, voiceAuthorizationFileId: cover.json.file.id } })).status === 400, 'cover image not accepted as consent')
await artist.patch(`/api/tracks/${tid}`, { aiDisclosure: { voiceOfRealPerson: true } })
v = await artist.post(`/api/releases/${rid}/validate`)
ok(v.json.report.issues.some((i) => /voice clones/i.test(i.message)), 'voice clone without consent blocked')
ok((await artist.patch(`/api/tracks/${tid}`, { aiDisclosure: { voiceOfRealPerson: true, voiceAuthorizationFileId: consent.json.file.id } })).status === 200, 'consent attached')
v = await artist.post(`/api/releases/${rid}/validate`)
ok(!v.json.report.issues.some((i) => /voice clones/i.test(i.message)), 'voice clone with consent passes lint')
await artist.patch(`/api/tracks/${tid}`, { aiDisclosure: { voiceOfRealPerson: false } })
v = await artist.post(`/api/releases/${rid}/validate`)
ok(v.json.report.ready === true, 'release ready', JSON.stringify(v.json.report.issues.filter((i) => i.level === 'error')))
const splits = await artist.put(`/api/releases/${rid}/splits`, { splits: [{ name: 'Tarin Terry', share: 70 }, { name: 'Co-writer', share: 20 }] })
ok(splits.status === 400, 'splits must total 100')
ok((await artist.put(`/api/releases/${rid}/splits`, { splits: [{ name: 'Tarin Terry', share: 70 }, { name: 'Co-writer', share: 30 }] })).status === 200, 'splits saved')

console.log('isolation')
const other = new Client()
await other.post('/api/auth/dev', { name: 'Intruder' })
ok((await other.get(`/api/releases/${rid}`)).status === 404, "other user can't read release")
ok((await other.patch(`/api/tracks/${tid}`, { title: 'pwned' })).status === 404, "other user can't edit track")
ok((await other.get(`/api/files/${audio.json.file.id}/url`)).status === 404, "other user can't get file URL")
const dup = await other.upload('audio', 'good.wav', 'audio/wav')
ok(dup.status === 422 && /another account/.test(dup.json?.error || ''), 'duplicate audio from another account rejected')
const steal = await other.post(`/api/releases`, {})
ok((await other.patch(`/api/releases/${steal.json.release.id}`, { coverFileId: cover.json.file.id })).status === 400, "can't attach someone else's file")

console.log('boosts & submit')
const boosts = await artist.get('/api/boosts')
ok(boosts.json.boosts.length >= 8, 'boost catalog')
const poor = await artist.post('/api/boosts/purchase', { boostId: 'fast-track', releaseId: rid })
ok(poor.status === 402, 'insufficient credits refused (3 < 5)')
const aiBoost = await artist.post('/api/boosts/purchase', { boostId: 'cover-concepts', releaseId: rid })
ok(aiBoost.status === 201 || aiBoost.status === 503, 'agent boost: bought, or refused up front when AI is off')
const before = (await artist.get('/api/me')).json.credits
const link = await artist.post('/api/boosts/purchase', { boostId: 'smartlink-pro', releaseId: rid })
ok(link.status === 201 && link.json.credits === before - 3 && link.json.order.status === 'done', '3-credit boost purchased + ledger debited', link.text.slice(0, 200))
const sub = await artist.post(`/api/releases/${rid}/submit`)
ok(sub.status === 200 && sub.json.release.status === 'in_review', 'submitted for review', sub.text.slice(0, 300))
ok((await artist.patch(`/api/releases/${rid}`, { title: 'Changed' })).status === 409, 'locked while in review')

console.log('admin')
ok((await artist.get('/api/admin/queue')).status === 403, 'non-admin blocked from admin')
const admin = new Client()
await admin.post('/api/auth/dev', { name: 'admin' })
await new Promise((r) => setTimeout(r, 500))
const q = await admin.get('/api/admin/queue')
ok(q.status === 200 && q.json.releases.some((r) => r.id === rid), 'release in review queue')
const detail = await admin.get(`/api/admin/releases/${rid}`)
ok(detail.json.release.reviewReport?.lint?.errors === 0, 'compliance report generated', JSON.stringify(detail.json.release.reviewReport)?.slice(0, 200))
ok((await admin.post(`/api/admin/releases/${rid}/decision`, { decision: 'approve' })).status === 200, 'approve')
const pkg = await admin.get(`/api/admin/releases/${rid}/package`)
ok(pkg.json.resourceList.soundRecordings[0].aiDisclosure.level === 'ai_assisted', 'delivery package carries AI disclosure')
ok((await admin.post(`/api/admin/releases/${rid}/platforms`, { platforms: ['spotify', 'apple'], status: 'live' })).status === 200, 'mark live on 2 stores')
const after = await artist.get(`/api/releases/${rid}`)
ok(after.json.release.status === 'live', 'release now live')
const slug = after.json.release.smartlinkSlug
const pub = await anon.get(`/api/public/r/${slug}`)
ok(pub.status === 200 && pub.json.platforms.length === 2, 'public smart link lists live stores')

console.log('analytics')
const csv = `date,platform,isrc,streams,revenue,country\n${new Date().toISOString().slice(0, 10)},Spotify,ZZZZZ2600001,10,0.04,US`
const imp = await artist.post('/api/analytics/import', { csv })
ok(imp.status === 200 && imp.json.skipped === 1, "foreign ISRC rows skipped (can't inject into others' stats)")

console.log('wallet sign-in (SIWS)')
const priv = ed25519.utils.randomSecretKey()
const pub58 = bs58.encode(ed25519.getPublicKey(priv))
const w = new Client()
const n = await w.post('/api/auth/wallet/nonce', { address: pub58 })
ok(n.status === 200 && n.json.message.includes(pub58), 'nonce issued')
const badSig = bs58.encode(ed25519.sign(new TextEncoder().encode(n.json.message + 'x'), priv))
ok((await w.post('/api/auth/wallet/verify', { address: pub58, message: n.json.message, signature: badSig })).status === 401, 'wrong signature rejected (and nonce burned)')
const n2 = await w.post('/api/auth/wallet/nonce', { address: pub58 })
const sig = bs58.encode(ed25519.sign(new TextEncoder().encode(n2.json.message), priv))
ok((await w.post('/api/auth/wallet/verify', { address: pub58, message: n2.json.message, signature: sig })).status === 200, 'valid signature signs in')
ok((await w.get('/api/me')).json.wallets[0].address === pub58, 'wallet user created')
const replay = new Client()
ok((await replay.post('/api/auth/wallet/verify', { address: pub58, message: n2.json.message, signature: sig })).status === 401, 'replayed signature rejected')

console.log('agents')
const ag = await artist.get('/api/agents')
ok(ag.json.agents.length === 3, 'three agents listed')
const th = await artist.post('/api/agents/threads', { agent: 'release', releaseId: rid })
ok(th.status === 201, 'thread created')

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed ? 1 : 0)
