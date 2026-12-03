import React from 'react'

// Tiny, safe Markdown renderer for agent replies. It only ever builds React elements from text,
// so model output can never inject HTML. Supports headings, paragraphs, lists, block quotes,
// fenced code, inline code, bold, italic and http(s) links. Tolerates half-streamed input.

const INLINE_SRC = /(`[^`\n]+`)|(\*\*(?:[^*\n]|\*(?!\*))+\*\*|(?<!\w)__[^_\n]+__(?!\w))|(\*[^*\n]+\*|(?<!\w)_[^_\n]+_(?!\w))|(\[[^\]\n]+\]\((?:[^()\s]|\([^()\s]*\))+\))|(https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/g

function safeHref(href) {
  try {
    const u = new URL(href, window.location.origin)
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href
  } catch {}
  return null
}

export function renderInline(text, keyBase = 'i') {
  const out = []
  let last = 0
  let m
  let k = 0
  // Fresh regex per call: renderInline recurses (bold/italic), so a shared /g regex's lastIndex would loop forever.
  const INLINE = new RegExp(INLINE_SRC.source, 'g')
  while ((m = INLINE.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const key = `${keyBase}-${k++}`
    const [tok] = m
    if (m[1]) out.push(<code key={key}>{tok.slice(1, -1)}</code>)
    else if (m[2]) out.push(<strong key={key}>{renderInline(tok.slice(2, -2), key)}</strong>)
    else if (m[3]) out.push(<em key={key}>{renderInline(tok.slice(1, -1), key)}</em>)
    else if (m[4]) {
      const label = tok.slice(1, tok.indexOf(']('))
      const href = safeHref(tok.slice(tok.indexOf('](') + 2, -1))
      out.push(href
        ? <a key={key} href={href} target={href.startsWith(window.location.origin) ? undefined : '_blank'} rel="noopener noreferrer">{label}</a>
        : label)
    } else if (m[5]) {
      const href = safeHref(tok)
      out.push(href ? <a key={key} href={href} target="_blank" rel="noopener noreferrer">{tok}</a> : tok)
    }
    last = m.index + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function parseBlocks(src) {
  const lines = String(src ?? '').replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (/^\s*```/.test(line)) {
      const body = []
      i++
      while (i < lines.length && !/^\s*```/.test(lines[i])) body.push(lines[i++])
      i++ // closing fence (may be missing while streaming)
      blocks.push({ type: 'code', text: body.join('\n') })
      continue
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line)
    if (h) { blocks.push({ type: 'heading', level: h[1].length, text: h[2] }); i++; continue }
    if (/^\s*([-*+])\s+/.test(line)) {
      const items = []
      while (i < lines.length && /^\s*([-*+])\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*+]\s+/, ''))
      blocks.push({ type: 'ul', items })
      continue
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items = []
      const start = Number(/^\s*(\d+)/.exec(line)[1])
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ''))
      blocks.push({ type: 'ol', items, start })
      continue
    }
    if (/^\s*>\s?/.test(line)) {
      const body = []
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ''))
      blocks.push({ type: 'quote', text: body.join(' ') })
      continue
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { blocks.push({ type: 'hr' }); i++; continue }
    if (!line.trim()) { i++; continue }
    const para = []
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\s*```|\s*[-*+]\s+|\s*\d+[.)]\s+|\s*>)/.test(lines[i])) para.push(lines[i++])
    blocks.push({ type: 'p', text: para.join('\n') })
  }
  return blocks
}

function withBreaks(text, key) {
  return text.split('\n').flatMap((ln, j, arr) => (j < arr.length - 1 ? [...renderInline(ln, `${key}-${j}`), <br key={`${key}-br${j}`} />] : renderInline(ln, `${key}-${j}`)))
}

export default function Markdown({ text, className }) {
  const blocks = parseBlocks(text)
  return (
    <div className={className ?? 'md'}>
      {blocks.map((b, i) => {
        const key = `b${i}`
        switch (b.type) {
          case 'heading': {
            const Tag = `h${Math.min(6, b.level + 2)}`
            return <Tag key={key}>{renderInline(b.text, key)}</Tag>
          }
          case 'ul': return <ul key={key}>{b.items.map((it, j) => <li key={j}>{renderInline(it, `${key}-${j}`)}</li>)}</ul>
          case 'ol': return <ol key={key} start={b.start}>{b.items.map((it, j) => <li key={j}>{renderInline(it, `${key}-${j}`)}</li>)}</ol>
          case 'quote': return <blockquote key={key}>{renderInline(b.text, key)}</blockquote>
          case 'code': return <pre key={key}><code>{b.text}</code></pre>
          case 'hr': return <hr key={key} />
          default: return <p key={key}>{withBreaks(b.text, key)}</p>
        }
      })}
    </div>
  )
}
