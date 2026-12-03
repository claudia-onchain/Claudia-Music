import React, { useState } from 'react'
import { Check, Copy } from 'lucide-react'

// Tiny highlighter: strings, flags, keys and placeholders. Purely presentational.
export function highlight(src) {
  const out = []
  const re = /("(?:[^"\\]|\\.)*")(\s*:)?|(\s-{1,2}[a-zA-Z-]+)|(\bcurl\b|\bclaude\b)|(https?:\/\/[^\s'"\\]+)/g
  let last = 0
  let m
  let k = 0
  while ((m = re.exec(src))) {
    if (m.index > last) out.push(src.slice(last, m.index))
    if (m[1]) {
      const cls = m[2] ? 'k' : m[1].includes('<') || m[1].includes('…') ? 'p' : 's'
      out.push(<span key={k++} className={`tok-${cls}`}>{m[1]}</span>)
      if (m[2]) out.push(m[2])
    } else if (m[3]) out.push(<span key={k++} className="tok-f">{m[3]}</span>)
    else if (m[4]) out.push(<span key={k++} className="tok-c">{m[4]}</span>)
    else if (m[5]) out.push(<span key={k++} className="tok-u">{m[5]}</span>)
    last = re.lastIndex
  }
  out.push(src.slice(last))
  return out
}

export function CopyButton({ text }) {
  const [done, setDone] = useState(false)
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setDone(true)
      setTimeout(() => setDone(false), 1600)
    } catch { /* clipboard blocked: nothing to do */ }
  }
  return (
    <button type="button" className="lp-code__copy mono" onClick={onCopy} aria-label="Copy code">
      {done ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />} {done ? 'COPIED' : 'COPY'}
    </button>
  )
}
