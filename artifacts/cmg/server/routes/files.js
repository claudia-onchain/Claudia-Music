import fs from 'node:fs'
import { Router } from 'express'
import { config } from '../config.js'
import { one } from '../db/index.js'
import { HttpError, asyncRoute, requireUser } from '../auth/middleware.js'
import { createUpload, finalizeUpload, publicFile, signedFileUrl } from '../uploads/pipeline.js'
import { storage } from '../storage/index.js'

export const filesRouter = Router()

filesRouter.post('/uploads', requireUser, asyncRoute(async (req, res) => {
  const { kind, size, contentType } = req.body ?? {}
  res.status(201).json(await createUpload(req.user, { kind, size: Number(size), contentType }))
}))

filesRouter.post('/uploads/:id/finalize', requireUser, asyncRoute(async (req, res) => {
  const f = await finalizeUpload(req.user, req.params.id)
  if (f.status === 'rejected') return res.status(422).json({ error: f.reject_reason, file: publicFile(f) })
  res.json({ file: publicFile(f) })
}))

filesRouter.get('/files/:id', requireUser, asyncRoute(async (req, res) => {
  const f = await one('SELECT * FROM files WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id])
  if (!f) throw new HttpError(404, 'File not found')
  res.json({ file: publicFile(f) })
}))

filesRouter.get('/files/:id/url', requireUser, asyncRoute(async (req, res) => {
  res.json(await signedFileUrl(req.user, req.params.id, req.query.variant))
}))

// ----- local development stand-ins for App Storage signed URLs -----
const TYPES = { wav: 'audio/wav', flac: 'audio/flac', jpg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf' }

filesRouter.put('/uploads/local/:token', asyncRoute(async (req, res) => {
  const s = await storage()
  if (s.name !== 'local') throw new HttpError(404, 'Not found')
  const { verifyLocalToken } = await import('../storage/local.js')
  const key = verifyLocalToken(req.params.token, 'PUT')
  if (!key || !key.startsWith('quarantine/')) throw new HttpError(403, 'Upload link expired')
  await s.receive(key, req, config.limits.audioMaxBytes)
  res.status(200).end()
}))

filesRouter.get('/files/local/:token', asyncRoute(async (req, res) => {
  const s = await storage()
  if (s.name !== 'local') throw new HttpError(404, 'Not found')
  const { verifyLocalToken } = await import('../storage/local.js')
  const key = verifyLocalToken(req.params.token, 'GET')
  if (!key || !key.startsWith('clean/')) throw new HttpError(403, 'Link expired')
  const p = s.localPath(key)
  const size = fs.statSync(p).size
  const type = TYPES[key.split('.').pop()] || 'application/octet-stream'
  // Same hardening a storage origin gives: never sniff, never execute, never frame.
  res.set({
    'Content-Type': type,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Content-Disposition': type === 'application/pdf' ? 'attachment' : 'inline',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=300',
    'Cross-Origin-Resource-Policy': 'same-origin',
  })
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.get('range') || '')
  if (m) {
    const start = m[1] ? Number(m[1]) : size - Number(m[2])
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1
    if (start >= size || start < 0 || end < start) return res.status(416).set('Content-Range', `bytes */${size}`).end()
    res.status(206).set({ 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 })
    return fs.createReadStream(p, { start, end }).pipe(res)
  }
  res.set('Content-Length', size)
  fs.createReadStream(p).pipe(res)
}))
