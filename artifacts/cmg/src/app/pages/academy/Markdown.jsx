import React from 'react'
import './markdown.css'

// Tiny, safe Markdown → React renderer for agent-written docs and Academy lessons.
// Builds React elements only (no innerHTML), so model or content text can never inject markup.
// Supports: #–#### headings, paragraphs, **bold**, *italic*, `code`, [links](http…), - / * / 1. lists,
// > quotes, --- rules, and fenced ``` blocks.

const SAFE_URL = /^(https?:\/\/|\/(?!\/)|#|mailto:)/i

function inline(text, keyBase = 'i') {
  const out = []
  // Order matters: code first so its contents aren't formatted.
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(__[^_]+__)|(\*[^*\s][^*]*\*)|(_[^_\s][^_]*_)|(\[[^\]]+\]\([^)\s]+\))/g
  let last = 0
  let m
  let n = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const tok = m[0]
    const k = `${keyBase}-${n++}`
    if (m[1]) out.push(<code key={k}>{tok.slice(1, -1)}</code>)
    else if (m[2] || m[3]) out.push(<strong key={k}>{inline(tok.slice(2, -2), k)}</strong>)
    else if (m[4] || m[5]) out.push(<em key={k}>{inline(tok.slice(1, -1), k)}</em>)
    else if (m[6]) {
      const [, label, href] = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(tok)
      if (SAFE_URL.test(href)) {
        const external = /^https?:/i.test(href)
        out.push(
          <a key={k} href={href} className="ui-link" {...(external ? { target: '_blank', rel: 'noopener noreferrer nofollow' } : {})}>
            {inline(label, k)}
          </a>,
        )
      } else out.push(label)
    }
    last = m.index + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function parseBlocks(src) {
  const lines = String(src ?? '').replace(/\r\n?/g, '\n').split('\n')
  const blocks = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) { i++; continue }
    if (/^```/.test(line)) {
      const buf = []
      i++
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++])
      i++
      blocks.push({ type: 'code', text: buf.join('\n') })
      continue
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line)
    if (h) { blocks.push({ type: 'h', level: h[1].length, text: h[2].trim() }); i++; continue }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { blocks.push({ type: 'hr' }); i++; continue }
    if (/^\s*>/.test(line)) {
      const buf = []
      while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''))
      blocks.push({ type: 'quote', text: buf.join(' ') })
      continue
    }
    const ul = /^\s*[-*•]\s+/
    const ol = /^\s*\d+[.)]\s+/
    if (ul.test(line) || ol.test(line)) {
      const ordered = ol.test(line)
      const re = ordered ? ol : ul
      const items = []
      while (i < lines.length && (re.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        if (re.test(lines[i])) items.push(lines[i].replace(re, ''))
        else items[items.length - 1] += ` ${lines[i].trim()}`
        i++
      }
      blocks.push({ type: ordered ? 'ol' : 'ul', items })
      continue
    }
    const buf = [line]
    i++
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|```|\s*>|\s*[-*•]\s+|\s*\d+[.)]\s+|\s*-{3,}\s*$)/.test(lines[i])) buf.push(lines[i++])
    blocks.push({ type: 'p', text: buf.join(' ') })
  }
  return blocks
}

export default function Markdown({ children, className = '', compact }) {
  const blocks = parseBlocks(children)
  return (
    <div className={`md ${compact ? 'md--compact' : ''} ${className}`}>
      {blocks.map((b, k) => {
        switch (b.type) {
          case 'h': {
            const Tag = `h${Math.min(6, b.level + 1)}`
            return <Tag key={k}>{inline(b.text, `h${k}`)}</Tag>
          }
          case 'hr': return <hr key={k} />
          case 'quote': return <blockquote key={k}>{inline(b.text, `q${k}`)}</blockquote>
          case 'code': return <pre key={k}><code>{b.text}</code></pre>
          case 'ul': return <ul key={k}>{b.items.map((it, j) => <li key={j}>{inline(it, `u${k}-${j}`)}</li>)}</ul>
          case 'ol': return <ol key={k}>{b.items.map((it, j) => <li key={j}>{inline(it, `o${k}-${j}`)}</li>)}</ol>
          default: return <p key={k}>{inline(b.text, `p${k}`)}</p>
        }
      })}
    </div>
  )
}

// Plain-text version (for copy to clipboard).
export function markdownToText(src) {
  return String(src ?? '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/^#{1,4}\s+/gm, '')
}
