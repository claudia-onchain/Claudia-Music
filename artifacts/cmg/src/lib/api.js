// CMG API client. All mutating requests carry the CSRF header the server requires.

export class ApiError extends Error {
  constructor(status, message, data) {
    super(message || `Request failed (${status})`)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

async function request(method, url, body, { signal, headers } = {}) {
  const init = {
    method,
    credentials: 'same-origin',
    signal,
    headers: { Accept: 'application/json', ...(MUTATING.has(method) ? { 'X-CMG': '1' } : {}), ...headers },
  }
  if (body !== undefined) {
    if (typeof body === 'string') {
      init.body = body
      init.headers['Content-Type'] ??= 'text/plain'
    } else {
      init.body = JSON.stringify(body)
      init.headers['Content-Type'] = 'application/json'
    }
  }
  let res
  try {
    res = await fetch(url, init)
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    throw new ApiError(0, 'Network error. Check your connection and try again.')
  }
  const type = res.headers.get('content-type') || ''
  const data = type.includes('application/json') ? await res.json().catch(() => null) : await res.text().catch(() => null)
  if (!res.ok) {
    const msg = (data && typeof data === 'object' && (data.error || data.message)) || (typeof data === 'string' && data.length < 200 ? data : '') || res.statusText
    throw new ApiError(res.status, msg, data)
  }
  return data
}

// api.get('/api/me'), api.post(url, body), api.patch, api.put, api.del(url, body?)
export const api = {
  get: (url, opts) => request('GET', url, undefined, opts),
  post: (url, body = {}, opts) => request('POST', url, body, opts),
  patch: (url, body = {}, opts) => request('PATCH', url, body, opts),
  put: (url, body = {}, opts) => request('PUT', url, body, opts),
  del: (url, body, opts) => request('DELETE', url, body, opts),
}

const EXT_TYPES = { wav: 'audio/wav', wave: 'audio/wav', flac: 'audio/flac', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' }
export function guessType(file) {
  if (file.type) return file.type
  const ext = file.name.split('.').pop()?.toLowerCase()
  return EXT_TYPES[ext] ?? ''
}

function putWithProgress(url, method, headers, file, onProgress, signal) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(method || 'PUT', url)
    for (const [k, v] of Object.entries(headers || {})) xhr.setRequestHeader(k, v)
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100))
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new ApiError(xhr.status, 'Upload failed. Please try again.')))
    xhr.onerror = () => reject(new ApiError(0, 'Upload failed. Check your connection.'))
    xhr.onabort = () => reject(Object.assign(new Error('Upload cancelled'), { name: 'AbortError' }))
    signal?.addEventListener('abort', () => xhr.abort())
    xhr.send(file)
  })
}

// Direct-to-storage upload: reserve → PUT to signed URL (with progress) → server inspects & promotes.
// onProgress(percent, phase) where phase is 'uploading' | 'checking'. Resolves to the finalized file object.
export async function uploadFile(kind, file, onProgress, { signal } = {}) {
  const contentType = guessType(file)
  const reserve = await api.post('/api/uploads', { kind, size: file.size, contentType }, { signal })
  await putWithProgress(reserve.uploadUrl, reserve.method, reserve.headers, file, (p) => onProgress?.(p, 'uploading'), signal)
  onProgress?.(100, 'checking')
  const out = await api.post(`/api/uploads/${reserve.fileId}/finalize`, {}, { signal })
  const f = out?.file ?? out
  if (f?.status === 'rejected') throw new ApiError(422, f.rejectReason || 'File rejected', f)
  return f
}

// POST that streams Server-Sent Events back. onEvent(name, data). Resolves when the stream ends.
export async function streamSSE(url, body, onEvent, { signal } = {}) {
  let res
  try {
    res = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      signal,
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', 'X-CMG': '1' },
      body: JSON.stringify(body ?? {}),
    })
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    throw new ApiError(0, 'Network error. Check your connection and try again.')
  }
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => null)
    throw new ApiError(res.status, data?.error || res.statusText, data)
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    let idx
    while ((idx = buf.indexOf('\n\n')) !== -1) {
      const chunk = buf.slice(0, idx)
      buf = buf.slice(idx + 2)
      let event = 'message'
      const dataLines = []
      for (const line of chunk.split('\n')) {
        if (line.startsWith(':')) continue
        if (line.startsWith('event:')) event = line.slice(6).trim()
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).replace(/^ /, ''))
      }
      if (!dataLines.length) continue
      const raw = dataLines.join('\n')
      let data = raw
      try {
        data = JSON.parse(raw)
      } catch {}
      onEvent?.(event, data)
    }
  }
}

export const fileUrl = (fileId, variant) => api.get(`/api/files/${fileId}/url${variant ? `?variant=${variant}` : ''}`).then((r) => r.url)
