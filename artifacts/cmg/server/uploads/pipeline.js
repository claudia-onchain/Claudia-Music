import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fork } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { config, ROOT } from '../config.js'
import { one, query, audit } from '../db/index.js'
import { storage } from '../storage/index.js'
import { HttpError } from '../auth/middleware.js'
import { safeRequest } from '../lib/safeFetch.js'

const INSPECTOR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'inspector.js')

const KINDS = {
  audio: { maxBytes: () => config.limits.audioMaxBytes, types: ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave', 'audio/flac', 'audio/x-flac', ''] },
  cover: { maxBytes: () => config.limits.coverMaxBytes, types: ['image/jpeg', 'image/png', ''] },
  consent: { maxBytes: () => 10 * 1024 * 1024, types: ['application/pdf', 'image/jpeg', 'image/png', ''] },
}
const MAX_PENDING = 20

const quarantineKey = (f) => `quarantine/${f.user_id}/${f.id}`
const cleanKey = (f, ext) => `clean/${f.user_id}/${f.id}.${ext}`
export const previewKey = (f) => `clean/${f.user_id}/${f.id}-preview.jpg`

// Step 1: reserve a file id and hand the browser a short-lived signed PUT URL into quarantine.
export async function createUpload(user, { kind, size, contentType, agentId = null }) {
  const spec = KINDS[kind]
  if (!spec) throw new HttpError(400, 'Unknown upload kind')
  if (!Number.isInteger(size) || size <= 0) throw new HttpError(400, 'File size required')
  if (size > spec.maxBytes()) throw new HttpError(413, `File is too large (max ${Math.round(spec.maxBytes() / 1048576)} MB)`)
  if (!spec.types.includes(String(contentType ?? '').toLowerCase())) throw new HttpError(415, 'Unsupported file type')
  const pending = await one(
    `SELECT count(*)::int AS n FROM files WHERE user_id = $1 AND status IN ('pending', 'processing') AND created_at > now() - interval '1 day'`,
    [user.id],
  )
  if (pending.n >= MAX_PENDING) throw new HttpError(429, 'Too many unfinished uploads. Finish or wait a bit.')
  const f = await one(`INSERT INTO files (user_id, kind, declared_size, agent_id) VALUES ($1, $2, $3, $4) RETURNING *`, [user.id, kind, size, agentId])
  const s = await storage()
  const put = await s.signedPutUrl(quarantineKey(f), 900)
  return { fileId: f.id, uploadUrl: put.url, method: put.method, headers: put.headers }
}

// Agent ingest: CMG fetches the file from a URL the agent gives (SSRF-guarded), drops it into
// quarantine, then runs the exact same inspection as a browser upload.
export async function ingestFromUrl(user, { kind, sourceUrl, agentId = null }) {
  const spec = KINDS[kind]
  if (!spec) throw new HttpError(400, 'Unknown upload kind')
  const pending = await one(
    `SELECT count(*)::int AS n FROM files WHERE user_id = $1 AND status IN ('pending', 'processing') AND created_at > now() - interval '1 day'`,
    [user.id],
  )
  if (pending.n >= MAX_PENDING) throw new HttpError(429, 'Too many unfinished uploads. Finish or wait a bit.')
  const f = await one(`INSERT INTO files (user_id, kind, declared_size, agent_id, meta) VALUES ($1, $2, 0, $3, $4) RETURNING *`, [user.id, kind, agentId, { sourceUrl: String(sourceUrl).slice(0, 500) }])
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cmg-in-'))
  fs.chmodSync(dir, 0o700)
  const local = path.join(dir, 'download.bin')
  try {
    let r
    try {
      r = await safeRequest(sourceUrl, { toFile: local, maxBytes: spec.maxBytes(), timeoutMs: 120_000 })
    } catch (err) {
      await query(`UPDATE files SET status = 'rejected', reject_reason = $2 WHERE id = $1`, [f.id, err.message])
      throw new HttpError(err.status && err.status < 500 ? err.status : 422, `Could not fetch sourceUrl: ${err.message}`)
    }
    if (r.status !== 200) {
      await query(`UPDATE files SET status = 'rejected', reject_reason = $2 WHERE id = $1`, [f.id, `Source returned HTTP ${r.status}`])
      throw new HttpError(422, `Could not fetch sourceUrl: the server answered HTTP ${r.status}`)
    }
    await query('UPDATE files SET declared_size = $2 WHERE id = $1', [f.id, r.size])
    const s = await storage()
    await s.putFile(quarantineKey(f), local, 'application/octet-stream')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
  return finalizeUpload(user, f.id)
}

let running = 0
const waiters = []
async function slot() {
  if (running < 2) {
    running++
    return
  }
  await new Promise((r) => waiters.push(r))
  running++
}
function release() {
  running--
  waiters.shift()?.()
}

function runInspector(filePath, kind) {
  const args = [
    '--permission',
    `--allow-fs-read=${INSPECTOR}`,
    `--allow-fs-read=${path.join(ROOT, 'package.json')}`,
    `--allow-fs-read=${path.join(ROOT, 'node_modules')}`,
    `--allow-fs-read=${filePath}`,
    '--max-old-space-size=256',
    '--disallow-code-generation-from-strings',
    '--no-warnings',
  ]
  if (kind === 'cover') args.push('--allow-addons') // sharp (libvips) is a native addon
  return new Promise((resolve) => {
    const child = fork(INSPECTOR, [filePath, kind], {
      execArgv: args,
      env: {}, // no secrets, no DATABASE_URL, no API keys
      cwd: os.tmpdir(),
      serialization: 'advanced',
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    })
    let done = false
    const finish = (result) => {
      if (done) return
      done = true
      clearTimeout(timer)
      child.kill('SIGKILL')
      resolve(result)
    }
    const timer = setTimeout(() => finish({ ok: false, error: 'File inspection timed out.' }), config.limits.inspectTimeoutMs)
    child.on('message', (m) => finish(m && typeof m === 'object' ? m : { ok: false, error: 'Bad inspector response' }))
    child.on('exit', () => finish({ ok: false, error: 'The file could not be processed.' }))
    child.on('error', () => finish({ ok: false, error: 'The file could not be processed.' }))
  })
}

async function sha256File(p) {
  const h = crypto.createHash('sha256')
  for await (const chunk of fs.createReadStream(p)) h.update(chunk)
  return h.digest('hex')
}

// Step 2: after the browser PUT completes, pull the object out of quarantine, inspect it in the
// sandbox, and either promote a clean copy or delete it.
export async function finalizeUpload(user, fileId) {
  const f = await one(`UPDATE files SET status = 'processing' WHERE id = $1 AND user_id = $2 AND status = 'pending' RETURNING *`, [fileId, user.id])
  if (!f) throw new HttpError(404, 'Upload not found or already processed')
  const s = await storage()
  const qKey = quarantineKey(f)
  const max = KINDS[f.kind].maxBytes()
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cmg-'))
  fs.chmodSync(dir, 0o700)
  const local = path.join(dir, 'upload.bin')
  const reject = async (reason) => {
    await s.delete(qKey).catch(() => {})
    const row = await one(`UPDATE files SET status = 'rejected', reject_reason = $2 WHERE id = $1 RETURNING *`, [f.id, reason])
    await audit(user.id, 'upload.rejected', { fileId: f.id, kind: f.kind, reason })
    return row
  }
  await slot()
  try {
    const st = await s.stat(qKey)
    if (!st) return await reject('Upload did not arrive. Please try again.')
    if (st.size > max) return await reject('File is larger than allowed.')
    const size = await s.downloadToFile(qKey, local, max)
    const sha = await sha256File(local)
    const result = await runInspector(local, f.kind)
    if (!result.ok) return await reject(result.error || 'File rejected.')

    const flags = []
    if (f.kind === 'audio') {
      const dupe = await one(`SELECT user_id FROM files WHERE sha256 = $1 AND status = 'ready' AND kind = 'audio' AND id <> $2 LIMIT 1`, [sha, f.id])
      if (dupe && dupe.user_id !== user.id) return await reject('This exact audio was already uploaded by another account. Duplicate uploads are not allowed.')
      if (dupe) flags.push('duplicate_in_own_catalog')
    }

    const key = cleanKey(f, result.ext)
    if (result.outputs?.clean) {
      await s.putBuffer(key, Buffer.from(result.outputs.clean), result.contentType)
      if (result.outputs.preview) await s.putBuffer(previewKey(f), Buffer.from(result.outputs.preview), 'image/jpeg')
    } else {
      await s.putFile(key, local, result.contentType)
    }
    await s.delete(qKey).catch(() => {})
    const row = await one(
      `UPDATE files SET status = 'ready', size_bytes = $2, content_type = $3, storage_key = $4, sha256 = $5, meta = $6, flags = $7
       WHERE id = $1 RETURNING *`,
      [f.id, size, result.contentType, key, sha, { ...result.meta, warnings: result.warnings ?? [] }, JSON.stringify(flags)],
    )
    await audit(user.id, 'upload.accepted', { fileId: f.id, kind: f.kind, sha })
    return row
  } catch (err) {
    console.error('finalizeUpload failed', err)
    return await reject('The file could not be processed.')
  } finally {
    release()
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

export function publicFile(f) {
  if (!f) return null
  return {
    id: f.id,
    kind: f.kind,
    status: f.status,
    agentId: f.agent_id ?? null,
    sizeBytes: f.size_bytes ? Number(f.size_bytes) : null,
    contentType: f.content_type,
    meta: f.meta,
    flags: f.flags,
    rejectReason: f.reject_reason,
    createdAt: f.created_at,
  }
}

export async function signedFileUrl(user, fileId, variant) {
  const f = await one('SELECT * FROM files WHERE id = $1', [fileId])
  if (!f || f.status !== 'ready') throw new HttpError(404, 'File not found')
  if (f.user_id !== user.id && user.role !== 'admin') throw new HttpError(404, 'File not found')
  const s = await storage()
  const key = variant === 'preview' && f.kind === 'cover' ? previewKey(f) : f.storage_key
  const ttl = 300
  return { url: await s.signedGetUrl(key, ttl), expiresAt: new Date(Date.now() + ttl * 1000).toISOString() }
}

export async function readPreviewBytes(f) {
  const s = await storage()
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cmg-p-'))
  try {
    const p = path.join(dir, 'p.jpg')
    await s.downloadToFile(previewKey(f), p, 5 * 1024 * 1024)
    return fs.readFileSync(p)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

export async function deleteUserFiles(userId) {
  const s = await storage()
  const files = await query('SELECT * FROM files WHERE user_id = $1', [userId])
  for (const f of files) {
    if (f.storage_key) await s.delete(f.storage_key).catch(() => {})
    if (f.kind === 'cover') await s.delete(previewKey(f)).catch(() => {})
    await s.delete(quarantineKey(f)).catch(() => {})
  }
  await query('DELETE FROM files WHERE user_id = $1', [userId])
}
