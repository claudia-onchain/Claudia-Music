import React, { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ImagePlus, RefreshCw, Sparkles, X } from 'lucide-react'
import { Callout, Card, Dropzone, Field, Input, Toggle } from '../../../../components/index.js'
import { uploadFile } from '../../../../lib/api.js'
import { useFileUrl, fieldDomId } from '../shared.jsx'

const NOT_ALLOWED = [
  'Text other than the release title and/or artist name',
  'Web URLs, social media handles/icons, or contact information',
  'Sexually explicit imagery',
  'Third-party logos or trademarks without express written consent',
  "A real person's likeness you don't have permission to use",
]

export default function CoverStep({ ed, locked }) {
  const { release, issues, updateRelease, setLocal } = ed
  const [progress, setProgress] = useState(null)
  const [phase, setPhase] = useState(null)
  const [error, setError] = useState(null)
  const url = useFileUrl(release.coverFileId, 'preview')
  const cover = release.cover
  const ai = release.aiArtwork || {}

  const onFile = async (file) => {
    setError(null)
    if (file.size > 20 * 1024 * 1024) return setError('That image is larger than 20 MB.')
    setProgress(0)
    try {
      const f = await uploadFile('cover', file, (p, ph) => { setProgress(p); setPhase(ph) })
      setLocal((cur) => ({ ...cur, cover: f }))
      await updateRelease({ coverFileId: f.id }, { now: true })
    } catch (err) {
      setError(err.message || 'Upload failed')
    } finally {
      setProgress(null)
      setPhase(null)
    }
  }

  const status = phase === 'checking' ? 'Checking dimensions and cleaning the file…' : progress != null ? `Uploading… ${progress}%` : null
  const coverErr = issues.error('release.cover_file_id')

  return (
    <Card>
      <div className="wiz-cover" id={fieldDomId('release.cover_file_id')}>
        <h2>Upload<br />Cover Art</h2>
        <div className="ui-stack" style={{ '--gap': '14px' }}>
          <AnimatePresence mode="wait">
            {release.coverFileId && url && progress == null ? (
              <motion.div key="preview" className="wiz-cover__preview" initial={{ opacity: 0, scale: 0.94, rotate: -2 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
                <img src={url} alt="Cover art preview" />
                {!locked && (
                  <label className="wiz-cover__replace">
                    <input type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f) }} />
                    <span className="ui-btn ui-btn--secondary ui-btn--sm" role="button" tabIndex={0}><RefreshCw size={15} /> Replace</span>
                  </label>
                )}
              </motion.div>
            ) : (
              <motion.div key="drop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Dropzone
                  accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                  onFile={onFile}
                  disabled={locked || progress != null}
                  icon={<ImagePlus />}
                  title="Browse or drag and drop image file"
                  hint="We support: JPG, JPEG, PNG"
                  progress={progress}
                  status={status}
                />
              </motion.div>
            )}
          </AnimatePresence>
          {cover?.status === 'ready' && cover.meta && (
            <div className="ui-row ui-small ui-muted" style={{ '--gap': '8px' }}>
              <Check size={15} color="var(--success)" /> {cover.meta.width}×{cover.meta.height}px · re-encoded to sRGB JPEG
            </div>
          )}
          <AnimatePresence>
            {(error || coverErr) && (
              <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <Callout tone={error ? 'danger' : 'warning'} title={error ? 'Cover rejected.' : undefined}>{error || coverErr}</Callout>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <div className="wiz-tips">
          <h3>Tips</h3>
          <p>Please ensure your cover art is <b>square, less than 20 MB and a minimum of 3000px wide</b> (3000×3000 is what Apple Music and most stores require). Files are re-encoded on upload, which strips hidden metadata.</p>
          <p style={{ marginBottom: 12 }}>Your cover art cannot contain:</p>
          <ul>
            {NOT_ALLOWED.map((t) => <li key={t} className="no"><X aria-hidden="true" />{t}</li>)}
          </ul>
          <div className="ui-divider" style={{ margin: '22px 0' }} />
          <div className="ui-stack" style={{ '--gap': '14px' }} id={fieldDomId('release.ai_artwork')}>
            <div className="ui-row" style={{ '--gap': '10px' }}>
              <Sparkles size={18} color="var(--primary)" aria-hidden="true" />
              <b>Was the artwork made with AI?</b>
            </div>
            <Toggle
              checked={Boolean(ai.aiGenerated)}
              disabled={locked}
              onChange={(v) => updateRelease({ aiArtwork: { aiGenerated: v, ...(v && ai.tool ? { tool: ai.tool } : {}) } })}
              label={ai.aiGenerated ? 'Yes, AI-generated or AI-edited' : 'No, made without AI'}
            />
            {ai.aiGenerated && (
              <Field label="Image tool" hint="Disclosed to Apple Music as an artwork Transparency Tag." error={issues.msg('release.ai_artwork')}>
                <Input value={ai.tool || ''} disabled={locked} placeholder="e.g. Midjourney, Firefly, DALL·E" maxLength={60} onChange={(e) => updateRelease({ aiArtwork: { aiGenerated: true, tool: e.target.value } })} />
              </Field>
            )}
          </div>
        </div>
      </div>
    </Card>
  )
}
