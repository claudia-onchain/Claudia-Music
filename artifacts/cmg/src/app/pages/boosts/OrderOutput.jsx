import React from 'react'
import { motion } from 'motion/react'
import { ClipboardCopy, ListChecks } from 'lucide-react'
import { Button, Callout, Modal, useToast } from '../../../components/index.js'
import Markdown, { markdownToText } from '../academy/Markdown.jsx'

// Viewer for agent-made boost documents: { title, sections: [{ heading, body }], tasks }.
export default function OrderOutput({ order, boostName, onClose }) {
  const toast = useToast()
  if (!order) return null
  const doc = order.output || {}
  const copy = async (text, label = 'Copied') => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(label)
    } catch {
      toast.error('Couldn’t copy. Select the text instead.')
    }
  }
  const all = (doc.sections || []).map((s) => `${s.heading}\n\n${markdownToText(s.body)}`).join('\n\n')
  return (
    <Modal open={Boolean(order)} onClose={onClose} wide title={doc.title || boostName} description={boostName && doc.title ? boostName : undefined}>
      {doc.sections?.length ? (
        <div className="ui-stack" style={{ '--gap': '14px' }}>
          <div className="ui-row" style={{ justifyContent: 'flex-end' }}>
            <Button size="sm" variant="secondary" icon={<ClipboardCopy />} onClick={() => copy(all, 'Whole document copied')}>Copy all</Button>
          </div>
          {doc.sections.map((s, i) => (
            <motion.section key={i} className="bst-doc" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i * 0.05, 0.4) }}>
              <header>
                <h3 className="ui-h3">{s.heading}</h3>
                <Button size="sm" variant="ghost" icon={<ClipboardCopy />} onClick={() => copy(markdownToText(s.body), `“${s.heading}” copied`)} aria-label={`Copy ${s.heading}`}>Copy</Button>
              </header>
              <Markdown compact>{s.body}</Markdown>
            </motion.section>
          ))}
          {doc.tasks?.length > 0 && (
            <Callout tone="success" icon={<ListChecks />} title={`${doc.tasks.length} tasks were added to your plan.`}>You’ll find them on your home page.</Callout>
          )}
        </div>
      ) : doc.note ? (
        <Callout tone="info">{doc.note}</Callout>
      ) : doc.error ? (
        <Callout tone="warning" title="Refunded.">{doc.error}</Callout>
      ) : (
        <p className="ui-muted">Nothing to show yet.</p>
      )}
    </Modal>
  )
}
