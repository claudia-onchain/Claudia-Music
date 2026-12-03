import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { Transform } from 'node:stream'
import { config } from '../config.js'

// Local development stand-in for App Storage. Mimics signed URLs with short-lived HMAC tokens so
// the browser flow (direct PUT, then finalize) is identical to production.
const base = path.join(config.dataDir, 'objects')
fs.mkdirSync(base, { recursive: true })
const secretFile = path.join(config.dataDir, 'local-storage.key')
if (!fs.existsSync(secretFile)) fs.writeFileSync(secretFile, crypto.randomBytes(32).toString('hex'), { mode: 0o600 })
const secret = fs.readFileSync(secretFile, 'utf8')

const safeKey = (key) => {
  if (!/^[a-z0-9/_.-]+$/i.test(key) || key.includes('..')) throw new Error('Bad storage key')
  return key
}
const pathFor = (key) => path.join(base, safeKey(key))

function token(key, method, ttlSec) {
  const payload = Buffer.from(JSON.stringify({ k: key, m: method, e: Date.now() + ttlSec * 1000 })).toString('base64url')
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url')
  return `${payload}.${sig}`
}

export function verifyLocalToken(tok, method) {
  const [payload, sig] = String(tok).split('.')
  if (!payload || !sig) return null
  const expect = crypto.createHmac('sha256', secret).update(payload).digest('base64url')
  if (sig.length !== expect.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null
  const data = JSON.parse(Buffer.from(payload, 'base64url').toString())
  if (data.m !== method || data.e < Date.now()) return null
  return data.k
}

async function streamToFile(stream, dest, maxBytes) {
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  let seen = 0
  const limiter = new Transform({
    transform(chunk, _enc, cb) {
      seen += chunk.length
      if (seen > maxBytes) return cb(Object.assign(new Error('Upload exceeds size limit'), { status: 413 }))
      cb(null, chunk)
    },
  })
  await pipeline(stream, limiter, fs.createWriteStream(dest, { mode: 0o600 }))
  return seen
}

export const localStorage = {
  name: 'local',
  async signedPutUrl(key, ttlSec = 900) {
    return { url: `/api/uploads/local/${token(key, 'PUT', ttlSec)}`, method: 'PUT', headers: { 'X-CMG': '1' } }
  },
  async signedGetUrl(key, ttlSec = 300) {
    return `/api/files/local/${token(key, 'GET', ttlSec)}`
  },
  async receive(key, req, maxBytes) {
    return streamToFile(req, pathFor(key), maxBytes)
  },
  localPath: pathFor,
  async stat(key) {
    try {
      return { size: fs.statSync(pathFor(key)).size }
    } catch {
      return null
    }
  },
  async downloadToFile(key, dest, maxBytes) {
    return streamToFile(fs.createReadStream(pathFor(key)), dest, maxBytes)
  },
  async putFile(key, src) {
    fs.mkdirSync(path.dirname(pathFor(key)), { recursive: true })
    fs.copyFileSync(src, pathFor(key))
  },
  async putBuffer(key, buf) {
    fs.mkdirSync(path.dirname(pathFor(key)), { recursive: true })
    fs.writeFileSync(pathFor(key), buf, { mode: 0o600 })
  },
  async delete(key) {
    fs.rmSync(pathFor(key), { force: true })
  },
}
