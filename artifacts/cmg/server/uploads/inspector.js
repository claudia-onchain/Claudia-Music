// Untrusted-file inspector. Runs in a separate Node process started by pipeline.js with:
//   --permission (read access to this file, the upload and node_modules only; no writes,
//   no child processes, no workers), an EMPTY environment (no secrets to steal),
//   a 256 MB heap cap and a hard timeout.
// It only parses and re-encodes; results go back over IPC. It never touches storage or the DB.
import { fileTypeFromFile } from 'file-type'
import { parseFile } from 'music-metadata'

const [file, kind] = process.argv.slice(2)

const AUDIO = {
  containers: { wav: 'audio/wav', flac: 'audio/flac' },
  minSampleRate: 44100,
  maxSampleRate: 192000,
  bitDepths: [16, 24],
  minSeconds: 60,
  maxSeconds: 30 * 60,
}
const COVER = { minPx: 3000, maxPx: 10000 }

function fail(error) {
  process.send({ ok: false, error }, () => process.exit(0))
}

async function inspectAudio() {
  const ft = await fileTypeFromFile(file)
  if (!ft || !AUDIO.containers[ft.ext]) return fail('Audio must be a WAV or FLAC file (MP3/AAC and other lossy formats are not accepted by stores).')
  const { format } = await parseFile(file, { duration: true, skipCovers: true })
  const warnings = []
  if (!format.lossless) return fail('Audio must be lossless PCM.')
  if (!format.sampleRate || format.sampleRate < AUDIO.minSampleRate || format.sampleRate > AUDIO.maxSampleRate) {
    return fail(`Sample rate must be between 44.1 kHz and 192 kHz (found ${format.sampleRate ?? 'unknown'} Hz).`)
  }
  if (!AUDIO.bitDepths.includes(format.bitsPerSample)) return fail(`Bit depth must be 16 or 24-bit (found ${format.bitsPerSample ?? 'unknown'}).`)
  if (format.numberOfChannels !== 2) return fail(`Audio must be stereo (found ${format.numberOfChannels ?? 'unknown'} channel(s)).`)
  const seconds = format.duration ?? 0
  if (seconds < AUDIO.minSeconds) return fail(`Tracks must be at least ${AUDIO.minSeconds} seconds long. Very short tracks are treated as spam by stores.`)
  if (seconds > AUDIO.maxSeconds) return fail('Tracks longer than 30 minutes need manual review. Contact support.')
  if (ft.ext === 'wav' && /65534|extensible/i.test(String(format.codec))) {
    warnings.push('WAV uses the EXTENSIBLE header; it will be normalized to plain PCM on delivery.')
  }
  if (format.sampleRate > 96000) warnings.push('Sample rates above 96 kHz are downsampled by most stores.')
  process.send({
    ok: true,
    contentType: AUDIO.containers[ft.ext],
    ext: ft.ext,
    meta: {
      container: ft.ext,
      sampleRate: format.sampleRate,
      bitDepth: format.bitsPerSample,
      channels: format.numberOfChannels,
      durationMs: Math.round(seconds * 1000),
    },
    warnings,
  }, () => process.exit(0))
}

async function inspectCover() {
  const ft = await fileTypeFromFile(file)
  if (!ft || !['jpg', 'png'].includes(ft.ext)) return fail('Cover art must be a JPG or PNG image.')
  const { default: sharp } = await import('sharp')
  sharp.cache(false)
  sharp.concurrency(1)
  const img = sharp(file, { limitInputPixels: COVER.maxPx * COVER.maxPx, failOn: 'error' })
  const meta = await img.metadata()
  if (!meta.width || !meta.height) return fail('Could not read image dimensions.')
  if (meta.width !== meta.height) return fail(`Cover art must be square (found ${meta.width}×${meta.height}).`)
  if (meta.width < COVER.minPx) return fail(`Cover art must be at least ${COVER.minPx}×${COVER.minPx}px (found ${meta.width}×${meta.height}).`)
  if (meta.width > COVER.maxPx) return fail(`Cover art must be at most ${COVER.maxPx}px wide.`)
  // Re-encode from decoded pixels: drops EXIF/XMP/ICC payloads, trailing data and polyglot tricks.
  const clean = await sharp(file, { limitInputPixels: COVER.maxPx * COVER.maxPx })
    .rotate()
    .toColorspace('srgb')
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 92, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toBuffer()
  const preview = await sharp(clean).resize(768, 768).jpeg({ quality: 82 }).toBuffer()
  const stats = await sharp(clean).resize(64, 64).stats()
  process.send({
    ok: true,
    contentType: 'image/jpeg',
    ext: 'jpg',
    meta: { width: meta.width, height: meta.height, sourceFormat: ft.ext, dominant: stats.dominant },
    warnings: meta.space && meta.space !== 'srgb' ? [`Converted from ${meta.space} to sRGB.`] : [],
    outputs: { clean, preview },
  }, () => process.exit(0))
}

// Signed consent from a person whose voice/likeness is used. Only magic bytes are trusted; the file is
// stored as-is (never rendered by CMG) and only the owner and moderators can fetch it.
async function inspectConsent() {
  const ft = await fileTypeFromFile(file)
  const types = { pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png' }
  if (!ft || !types[ft.ext]) return fail('Consent must be a PDF, JPG or PNG.')
  process.send({ ok: true, contentType: types[ft.ext], ext: ft.ext, meta: { format: ft.ext }, warnings: [] }, () => process.exit(0))
}

process.on('uncaughtException', () => fail('The file could not be read. It may be corrupt.'))
process.on('unhandledRejection', () => fail('The file could not be read. It may be corrupt.'))

if (kind === 'audio') await inspectAudio()
else if (kind === 'cover') await inspectCover()
else if (kind === 'consent') await inspectConsent()
else fail('Unknown file kind')
