import dns from 'node:dns'
import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
import { config } from '../config.js'

// Outbound HTTP for URLs that agents give us (file ingest, webhooks). Guards against SSRF:
// https only (http allowed in dev), no credentials in URLs, and every resolved address is checked
// inside the socket's own DNS lookup, so a hostname can't be re-pointed at a private IP between
// check and connect. Redirects are followed manually and each hop is re-validated.

// Separate lists per family: a single BlockList treats IPv4 and IPv4-mapped IPv6 as the same space,
// so an IPv6 rule like ::/128 would also swallow every IPv4 address.
const blocked4 = new net.BlockList()
for (const [addr, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) blocked4.addSubnet(addr, prefix, 'ipv4')
const blocked6 = new net.BlockList()
for (const [addr, prefix] of [
  ['::', 128], ['::1', 128], ['64:ff9b::', 96], ['100::', 64], ['2001::', 23],
  ['2001:db8::', 32], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8],
]) blocked6.addSubnet(addr, prefix, 'ipv6')

const allowPrivate = () => !config.isProd && process.env.ALLOW_PRIVATE_FETCH === '1'

export function isPublicAddress(ip) {
  if (net.isIPv4(ip)) return !blocked4.check(ip, 'ipv4')
  if (!net.isIPv6(ip)) return false
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)
  if (mapped) return !blocked4.check(mapped[1], 'ipv4')
  if (/^::ffff:/i.test(ip)) return false // hex-form mapped address: refuse rather than decode
  return !blocked6.check(ip, 'ipv6')
}

export class FetchError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

export function checkUrl(raw) {
  let u
  try {
    u = new URL(String(raw))
  } catch {
    throw new FetchError('Not a valid URL')
  }
  const devHttp = !config.isProd && u.protocol === 'http:'
  if (u.protocol !== 'https:' && !devHttp) throw new FetchError('URL must use https')
  if (u.username || u.password) throw new FetchError('URLs with credentials are not allowed')
  if (u.port && !['443', '80', ''].includes(u.port) && !allowPrivate()) throw new FetchError('Only standard ports (443) are allowed')
  if (net.isIP(u.hostname.replace(/^\[|\]$/g, '')) && !allowPrivate() && !isPublicAddress(u.hostname.replace(/^\[|\]$/g, ''))) {
    throw new FetchError('That address is not reachable from CMG')
  }
  return u
}

function guardedLookup(hostname, options, cb) {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return cb(err)
    const list = Array.isArray(addresses) ? addresses : [{ address: addresses, family: options.family || 4 }]
    const bad = list.find((a) => !isPublicAddress(a.address))
    if (bad && !allowPrivate()) return cb(new FetchError('That host resolves to a private address', 400))
    if (options.all) return cb(null, list)
    cb(null, list[0].address, list[0].family)
  })
}

function once(u, { method, headers, body, timeoutMs, maxBytes, toFile }) {
  const lib = u.protocol === 'https:' ? https : http
  return new Promise((resolve, reject) => {
    const req = lib.request(u, {
      method,
      headers: { 'User-Agent': 'CMG/1.0 (+https://music.useclaudia.xyz)', ...headers },
      lookup: guardedLookup,
      timeout: timeoutMs,
      agent: false,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume()
        return resolve({ redirect: new URL(res.headers.location, u), status: res.statusCode })
      }
      const declared = Number(res.headers['content-length'] || 0)
      if (declared && declared > maxBytes) {
        res.destroy()
        return reject(new FetchError('Remote file is larger than allowed', 413))
      }
      let seen = 0
      const chunks = []
      const out = toFile ? fs.createWriteStream(toFile, { mode: 0o600 }) : null
      res.on('data', (c) => {
        seen += c.length
        if (seen > maxBytes) {
          res.destroy(new FetchError('Remote file is larger than allowed', 413))
          return
        }
        if (out) out.write(c)
        else chunks.push(c)
      })
      res.on('error', (e) => { out?.destroy(); reject(e) })
      res.on('end', () => {
        const done = () => resolve({ status: res.statusCode, headers: res.headers, size: seen, body: out ? null : Buffer.concat(chunks) })
        if (out) out.end(done)
        else done()
      })
    })
    req.on('timeout', () => req.destroy(new FetchError('Remote server took too long', 504)))
    req.on('error', (e) => reject(e instanceof FetchError ? e : new FetchError(`Could not reach the URL (${e.code || e.message})`, 502)))
    if (body) req.write(body)
    req.end()
  })
}

export async function safeRequest(rawUrl, { method = 'GET', headers = {}, body, timeoutMs = 15_000, maxBytes = 1024 * 1024, toFile, maxRedirects = 3 } = {}) {
  let u = checkUrl(rawUrl)
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const r = await once(u, { method, headers, body, timeoutMs, maxBytes, toFile })
    if (!r.redirect) return r
    if (method !== 'GET') return { status: r.status, headers: {}, size: 0, body: Buffer.alloc(0) }
    u = checkUrl(r.redirect.href)
  }
  throw new FetchError('Too many redirects')
}
