import fs from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { Transform } from 'node:stream'
import { Storage } from '@google-cloud/storage'
import { config } from '../config.js'

// Replit App Storage = a private GCS bucket reached through the Repl's local sidecar.
// URLs must be signed by the sidecar (external_account credentials hold no private key).
const SIDECAR = 'http://127.0.0.1:1106'

const gcs = new Storage({
  projectId: '',
  credentials: {
    audience: 'replit',
    subject_token_type: 'access_token',
    token_url: `${SIDECAR}/token`,
    type: 'external_account',
    universe_domain: 'googleapis.com',
    credential_source: { url: `${SIDECAR}/credential`, format: { type: 'json', subject_token_field_name: 'access_token' } },
  },
})

function resolveRoot() {
  // PRIVATE_OBJECT_DIR looks like "/<bucket>/.private"
  if (config.storage.privateDir) {
    const parts = config.storage.privateDir.replace(/^\/+/, '').split('/')
    return { bucket: parts[0], prefix: parts.slice(1).join('/') }
  }
  return { bucket: config.storage.bucketId, prefix: '.private' }
}
const root = resolveRoot()
const objectName = (key) => [root.prefix, key].filter(Boolean).join('/')
const file = (key) => gcs.bucket(root.bucket).file(objectName(key))

async function sign(key, method, ttlSec) {
  const r = await fetch(`${SIDECAR}/object-storage/signed-object-url`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      bucket_name: root.bucket,
      object_name: objectName(key),
      method,
      expires_at: new Date(Date.now() + ttlSec * 1000).toISOString(),
    }),
  })
  if (!r.ok) throw new Error(`Storage signing failed (${r.status})`)
  return (await r.json()).signed_url
}

export const replitStorage = {
  name: 'replit',
  async signedPutUrl(key, ttlSec = 900) {
    return { url: await sign(key, 'PUT', ttlSec), method: 'PUT', headers: {} }
  },
  async signedGetUrl(key, ttlSec = 300) {
    return sign(key, 'GET', ttlSec)
  },
  async stat(key) {
    const [exists] = await file(key).exists()
    if (!exists) return null
    const [meta] = await file(key).getMetadata()
    return { size: Number(meta.size) }
  },
  async downloadToFile(key, dest, maxBytes) {
    let seen = 0
    const limiter = new Transform({
      transform(chunk, _enc, cb) {
        seen += chunk.length
        if (seen > maxBytes) return cb(new Error('Object exceeds size limit'))
        cb(null, chunk)
      },
    })
    await pipeline(file(key).createReadStream(), limiter, fs.createWriteStream(dest, { mode: 0o600 }))
    return seen
  },
  async putFile(key, src, contentType) {
    // PDFs (consent documents) are always downloaded, never rendered inline.
    const contentDisposition = contentType === 'application/pdf' ? 'attachment' : 'inline'
    await gcs.bucket(root.bucket).upload(src, { destination: objectName(key), contentType, resumable: false, metadata: { contentDisposition } })
  },
  async putBuffer(key, buf, contentType) {
    await file(key).save(buf, { contentType, resumable: false, metadata: { contentDisposition: 'inline' } })
  },
  async delete(key) {
    await file(key).delete({ ignoreNotFound: true })
  },
}
