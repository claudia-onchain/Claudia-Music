// ITU-R BS.1770-4 integrated loudness, sample peak and (approximate) 4x-oversampled true peak.
// Runs off the main thread. Input: { channels: Float32Array[], sampleRate }.

function biquad(x, b0, b1, b2, a1, a2) {
  const y = new Float32Array(x.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) {
    const xi = x[i]
    const yi = b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
    x2 = x1; x1 = xi; y2 = y1; y1 = yi
    y[i] = yi
  }
  return y
}

// K-weighting coefficients derived for any sample rate (same design as pyloudnorm).
function kWeight(x, fs) {
  let f0 = 1681.974450955533
  const G = 3.999843853973347
  let Q = 0.7071752369554196
  let K = Math.tan((Math.PI * f0) / fs)
  const Vh = Math.pow(10, G / 20)
  const Vb = Math.pow(Vh, 0.4996667741545416)
  let a0 = 1 + K / Q + K * K
  const s1 = biquad(x, (Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0)
  f0 = 38.13547087602444
  Q = 0.5003270373238773
  K = Math.tan((Math.PI * f0) / fs)
  a0 = 1 + K / Q + K * K
  return biquad(s1, 1, -2, 1, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0)
}

function integratedLoudness(channels, fs, progress) {
  const weights = channels.length >= 5 ? [1, 1, 1, 1.41, 1.41] : channels.map(() => 1)
  const filtered = channels.slice(0, 5).map((c, i) => {
    progress(0.1 + 0.3 * (i / channels.length))
    return kWeight(c, fs)
  })
  const block = Math.round(0.4 * fs)
  const step = Math.round(0.1 * fs)
  const n = filtered[0].length
  const z = []
  for (let start = 0; start + block <= n; start += step) {
    let sum = 0
    for (let c = 0; c < filtered.length; c++) {
      const ch = filtered[c]
      let ms = 0
      for (let i = start; i < start + block; i++) ms += ch[i] * ch[i]
      sum += weights[c] * (ms / block)
    }
    z.push(sum)
  }
  progress(0.6)
  const L = (v) => -0.691 + 10 * Math.log10(v)
  const abs = z.filter((v) => v > 0 && L(v) > -70)
  if (!abs.length) return { integrated: -Infinity, shortTermMax: -Infinity }
  const meanAbs = abs.reduce((a, b) => a + b, 0) / abs.length
  const relGate = L(meanAbs) - 10
  const rel = abs.filter((v) => L(v) > relGate)
  const integrated = L(rel.reduce((a, b) => a + b, 0) / rel.length)

  // Loudness range-ish: max momentary (400 ms) loudness.
  const momentaryMax = L(Math.max(...abs))
  return { integrated, momentaryMax }
}

function peaks(channels, progress) {
  let sample = 0
  for (const ch of channels) for (let i = 0; i < ch.length; i++) {
    const a = Math.abs(ch[i])
    if (a > sample) sample = a
  }
  // 4x polyphase windowed-sinc interpolation, evaluated only near loud samples.
  const taps = 12
  const phases = [0.25, 0.5, 0.75]
  const kernels = phases.map((p) => {
    const k = []
    for (let t = -taps + 1; t <= taps; t++) {
      const x = t - p
      const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)
      const w = 0.5 + 0.5 * Math.cos((Math.PI * x) / (taps + 1))
      k.push(sinc * w)
    }
    return k
  })
  const threshold = sample * 0.5
  let truePeak = sample
  channels.forEach((ch, ci) => {
    for (let i = taps; i < ch.length - taps; i++) {
      if (Math.abs(ch[i]) < threshold) continue
      for (const k of kernels) {
        let acc = 0
        for (let t = 0; t < k.length; t++) acc += ch[i - taps + 1 + t] * k[t]
        const a = Math.abs(acc)
        if (a > truePeak) truePeak = a
      }
    }
    progress(0.65 + 0.3 * ((ci + 1) / channels.length))
  })
  return { sample, truePeak }
}

const db = (v) => (v > 0 ? 20 * Math.log10(v) : -Infinity)

self.onmessage = (e) => {
  const { channels, sampleRate } = e.data
  const progress = (p) => self.postMessage({ type: 'progress', value: p })
  try {
    const loud = integratedLoudness(channels, sampleRate, progress)
    const pk = peaks(channels, progress)
    let sumSq = 0
    let count = 0
    for (const ch of channels) for (let i = 0; i < ch.length; i += 4) { sumSq += ch[i] * ch[i]; count++ }
    self.postMessage({
      type: 'done',
      result: {
        integratedLufs: loud.integrated,
        momentaryMaxLufs: loud.momentaryMax,
        samplePeakDb: db(pk.sample),
        truePeakDb: db(pk.truePeak),
        rmsDb: db(Math.sqrt(sumSq / Math.max(1, count))),
      },
    })
  } catch (err) {
    self.postMessage({ type: 'error', message: String(err?.message || err) })
  }
}
