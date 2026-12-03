import React, { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Download, FileSpreadsheet } from 'lucide-react'
import { api } from '../../../lib/api.js'
import { Button, Callout, Dropzone, Segmented, Textarea } from '../../../components/index.js'

const TEMPLATE = 'date,platform,isrc,streams,revenue,country\n2026-09-01,Spotify,QZWBE2600001,120,0.48,US\n2026-09-01,Apple Music,QZWBE2600001,34,0.27,GB\n'

export function downloadTemplate() {
  const blob = new Blob([TEMPLATE], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'cmg-streams-template.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// Import a distributor sales/streams report. Only rows with the artist's own ISRCs are kept (server-side).
export default function ImportPanel({ onImported }) {
  const [mode, setMode] = useState('file')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  const send = async (csv) => {
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      const r = await api.post('/api/analytics/import', { csv })
      setResult(r)
      onImported?.(r)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const onFile = async (file) => {
    if (file.size > 10 * 1024 * 1024) return setError('CSV must be under 10 MB.')
    if (!/\.(csv|tsv|txt)$/i.test(file.name) && !/csv|text/.test(file.type)) return setError('Please choose a CSV file.')
    send(await file.text())
  }

  return (
    <div className="ui-stack" style={{ '--gap': '14px' }}>
      <div className="ui-row" style={{ justifyContent: 'space-between' }}>
        <Segmented value={mode} onChange={setMode} aria-label="Import method" options={[{ value: 'file', label: 'Upload CSV' }, { value: 'paste', label: 'Paste' }]} />
        <Button size="sm" variant="ghost" icon={<Download />} onClick={downloadTemplate}>Template</Button>
      </div>
      {mode === 'file' ? (
        <Dropzone
          accept=".csv,.tsv,text/csv"
          onFile={onFile}
          icon={<FileSpreadsheet />}
          title={<>Drop a CSV or <b>browse</b></>}
          hint="Columns: date, platform, isrc, streams, revenue, country"
          progress={busy ? 100 : null}
          status={busy ? 'Importing…' : undefined}
        />
      ) : (
        <>
          <Textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={TEMPLATE} aria-label="CSV text" style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }} />
          <div><Button onClick={() => send(text)} loading={busy} disabled={!text.trim()}>Import</Button></div>
        </>
      )}
      <AnimatePresence>
        {result && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Callout tone={result.imported ? 'success' : 'warning'} title={`${result.imported.toLocaleString()} rows imported.`}>
              {result.skipped ? `${result.skipped.toLocaleString()} rows skipped (bad dates, or ISRCs that aren’t yours).` : 'Nothing skipped.'}
            </Callout>
          </motion.div>
        )}
      </AnimatePresence>
      {error && <Callout tone="danger">{error}</Callout>}
      <p className="ui-hint" style={{ margin: 0 }}>Use the streams/sales report from your distributor statement. Rows only count for ISRCs on your own releases.</p>
    </div>
  )
}
