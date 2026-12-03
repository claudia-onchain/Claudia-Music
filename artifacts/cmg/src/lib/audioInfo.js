// Reads basic format info from WAV / FLAC headers without decoding, so we can report the file's
// true sample rate and bit depth (Web Audio resamples to the context rate).

export async function readHeader(file) {
  const buf = new DataView(await file.slice(0, 256 * 1024).arrayBuffer())
  const tag = (o, n = 4) => String.fromCharCode(...Array.from({ length: n }, (_, i) => buf.getUint8(o + i)))
  try {
    if (tag(0) === 'RIFF' && tag(8) === 'WAVE') {
      let off = 12
      while (off + 8 <= buf.byteLength) {
        const id = tag(off)
        const size = buf.getUint32(off + 4, true)
        if (id === 'fmt ') {
          const format = buf.getUint16(off + 8, true)
          return {
            container: 'WAV',
            format: format === 1 ? 'PCM' : format === 3 ? 'Float' : format === 0xfffe ? 'PCM (Extensible)' : `Format ${format}`,
            channels: buf.getUint16(off + 10, true),
            sampleRate: buf.getUint32(off + 12, true),
            bitDepth: buf.getUint16(off + 22, true),
          }
        }
        off += 8 + size + (size % 2)
      }
      return { container: 'WAV' }
    }
    if (tag(0) === 'fLaC') {
      // STREAMINFO is the first metadata block.
      const o = 8
      const b = (i) => buf.getUint8(o + i)
      const sampleRate = (b(10) << 12) | (b(11) << 4) | (b(12) >> 4)
      const channels = ((b(12) >> 1) & 0x07) + 1
      const bitDepth = (((b(12) & 0x01) << 4) | (b(13) >> 4)) + 1
      return { container: 'FLAC', format: 'Lossless', channels, sampleRate, bitDepth }
    }
    if (tag(0, 3) === 'ID3' || (buf.getUint8(0) === 0xff && (buf.getUint8(1) & 0xe0) === 0xe0)) return { container: 'MP3', format: 'Lossy' }
  } catch {}
  return { container: 'Unknown' }
}

export function analyzeLoudness(audioBuffer, onProgress) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./loudness.worker.js', import.meta.url), { type: 'module' })
    const channels = Array.from({ length: audioBuffer.numberOfChannels }, (_, i) => audioBuffer.getChannelData(i).slice())
    worker.onmessage = (e) => {
      if (e.data.type === 'progress') onProgress?.(e.data.value)
      else if (e.data.type === 'done') {
        worker.terminate()
        resolve(e.data.result)
      } else if (e.data.type === 'error') {
        worker.terminate()
        reject(new Error(e.data.message))
      }
    }
    worker.onerror = (e) => {
      worker.terminate()
      reject(new Error(e.message || 'Analysis failed'))
    }
    worker.postMessage({ channels, sampleRate: audioBuffer.sampleRate }, channels.map((c) => c.buffer))
  })
}

export async function decodeFile(file, sampleRate) {
  const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext
  const bytes = await file.arrayBuffer()
  // A 1-sample offline context is enough to decode at the requested rate.
  const ctx = new Ctx(2, 1, sampleRate && sampleRate >= 8000 && sampleRate <= 384000 ? sampleRate : 44100)
  return ctx.decodeAudioData(bytes)
}
