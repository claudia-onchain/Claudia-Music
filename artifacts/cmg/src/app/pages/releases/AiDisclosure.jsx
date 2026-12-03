import React from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Bot, Check, Mic2, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import { Button, Callout, Card, Checkbox, Dropzone, Field, IconButton, Input, RadioGroup, Select, Textarea, Toggle, useToast } from '../../../components/index.js'
import { fileUrl, uploadFile } from '../../../lib/api.js'
import { bare, fieldDomId } from './shared.jsx'

const PLANS = [
  { value: 'paid', label: 'Paid plan' },
  { value: 'free', label: 'Free plan' },
  { value: 'enterprise', label: 'Enterprise / licence' },
  { value: 'own_model', label: 'My own model' },
]
const CONFIRMS = [
  ['ownsRights', 'I own or control all rights to this recording, including the AI output under my generator plan.'],
  ['noUnlicensedSamples', "There are no uncleared samples, lyrics or melodies from other people's work."],
  ['notElsewhere', 'This recording is not already distributed by me or anyone else.'],
  ['consentScans', 'CMG may run fingerprint and AI-provenance scans on this track.'],
]

// Per-track AI disclosure, mapped to Spotify DDEX AI credits and Apple Music Transparency Tags.
export default function AiDisclosure({ track, options, issues, locked, onChange }) {
  const toast = useToast()
  const [consentProgress, setConsentProgress] = React.useState(null)
  const d = track.aiDisclosure || {}
  const P = `track:${track.id}.ai_disclosure`
  const set = (patch) => onChange({ ...d, ...patch })
  const tools = d.tools?.length ? d.tools : []
  const elements = new Set(d.elements || [])
  const c = d.confirmations || {}
  const levels = options?.aiLevels ?? []
  const err = (p) => bare(issues.msg(`${P}.${p}`))

  return (
    <Card className="ai-card" id={fieldDomId(P)}>
      <div className="ai-card__head">
        <span className="ai-card__badge"><Bot size={20} aria-hidden="true" /></span>
        <div>
          <h3 className="ui-h3">AI disclosure</h3>
          <div className="ui-small ui-muted">Required on every CMG track. Sent to stores as Spotify AI credits and Apple Music Transparency Tags.</div>
        </div>
      </div>

      <div className="ui-stack" style={{ '--gap': '26px', marginTop: 22 }}>
        <div className="ui-field" id={fieldDomId(`${P}.level`)}>
          <span className="ui-label">How was AI used?<span className="ui-label__req" aria-hidden="true">*</span></span>
          <div className="ai-levels" role="radiogroup" aria-label="How was AI used">
            {levels.map((l) => {
              const on = d.level === l.id
              return (
                <motion.button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  className="ai-level"
                  disabled={locked}
                  onClick={() => set({ level: l.id })}
                  whileTap={{ scale: 0.98 }}
                >
                  <b>{l.label}</b>
                  <span>{l.help}</span>
                  <AnimatePresence>
                    {on && (
                      <motion.i className="ai-level__check" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                        <Check strokeWidth={3} />
                      </motion.i>
                    )}
                  </AnimatePresence>
                </motion.button>
              )
            })}
          </div>
          {err('level') && <div className={issues.get(`${P}.level`)?.level === 'error' ? 'ui-error' : 'ui-hint'}>{err('level')}</div>}
          {d.level === 'fully_generated' && (
            <Callout tone="warning">Deezer tags fully AI-generated tracks and keeps them out of recommendations and editorial playlists. Adding your own lyrics, vocals or edits changes that.</Callout>
          )}
        </div>

        <div className="ui-field" id={fieldDomId(`${P}.tools`)}>
          <span className="ui-label">AI tools used<span className="ui-label__req" aria-hidden="true">*</span></span>
          <div className="ui-stack" style={{ '--gap': '10px' }}>
            <AnimatePresence initial={false}>
              {tools.map((t, i) => {
                const upd = (patch) => set({ tools: tools.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
                const known = (options?.aiTools ?? []).filter((x) => x !== 'Other')
                const isOther = !known.includes(t.name)
                return (
                  <motion.div key={i} layout className={`ai-tool${t.plan === 'free' ? ' ai-tool--free' : ''}${isOther ? ' ai-tool--other' : ''}`} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                    <Field label="Tool">
                      <Select value={isOther ? 'Other' : t.name} disabled={locked} options={options?.aiTools ?? []} onChange={(e) => upd({ name: e.target.value === 'Other' ? '' : e.target.value })} />
                    </Field>
                    {isOther && (
                      <Field label="Tool name"><Input value={t.name || ''} disabled={locked} maxLength={60} placeholder="Name of the tool" onChange={(e) => upd({ name: e.target.value })} /></Field>
                    )}
                    <Field label="Plan when generated"><Select value={t.plan || ''} disabled={locked} placeholder="Choose plan" options={PLANS} onChange={(e) => upd({ plan: e.target.value })} /></Field>
                    <Field label="Version"><Input value={t.version || ''} disabled={locked} maxLength={40} placeholder="e.g. v5" onChange={(e) => upd({ version: e.target.value })} /></Field>
                    <Field label="Link to the generation"><Input value={t.songUrl || ''} disabled={locked} maxLength={300} placeholder="https://…" onChange={(e) => upd({ songUrl: e.target.value })} /></Field>
                    {!locked && <IconButton label="Remove tool" variant="ghost" onClick={() => set({ tools: tools.filter((_, j) => j !== i) })}><Trash2 size={17} /></IconButton>}
                    {t.plan === 'free' && (
                      <div style={{ gridColumn: '1 / -1' }}>
                        <Callout tone="danger" title="Free-plan output can't be distributed.">Most generators keep ownership of free-tier songs (Suno's free plan gives ownership to Suno). Regenerate or export on a paid plan, then update this.</Callout>
                      </div>
                    )}
                  </motion.div>
                )
              })}
            </AnimatePresence>
            {!locked && (
              <div><Button variant="soft" size="sm" icon={<Plus size={16} />} onClick={() => set({ tools: [...tools, { name: 'Suno', plan: 'paid' }] })}>Add a tool</Button></div>
            )}
          </div>
          {err('tools') && <div className="ui-error">{err('tools')}</div>}
        </div>

        <div className="ui-field" id={fieldDomId(`${P}.elements`)}>
          <span className="ui-label">Which parts involved AI?<span className="ui-label__req" aria-hidden="true">*</span></span>
          <div className="chip-set">
            {(options?.aiElements ?? []).map((el) => {
              const on = elements.has(el.id)
              return (
                <motion.button
                  key={el.id}
                  type="button"
                  className="chip"
                  aria-pressed={on}
                  disabled={locked}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    const next = new Set(elements)
                    on ? next.delete(el.id) : next.add(el.id)
                    set({ elements: [...next] })
                  }}
                >
                  {on && <Check strokeWidth={3} />}
                  {el.label}
                </motion.button>
              )
            })}
          </div>
          {err('elements') && <div className="ui-error">{err('elements')}</div>}
        </div>

        <Field
          label="What did you make yourself?"
          id={fieldDomId(`${P}.humanContribution`)}
          hint={err('humanContribution') || 'Lyrics you wrote, vocals you performed, stems you edited, arrangement choices. It strengthens your rights and unlocks Content ID.'}
        >
          <Textarea value={d.humanContribution || ''} disabled={locked} maxLength={2000} rows={3} placeholder="I wrote the lyrics and recorded the lead vocal; the beat started in Suno and I re-arranged the drums…" onChange={(e) => set({ humanContribution: e.target.value })} />
        </Field>

        <div className="ui-field" id={fieldDomId(`${P}.voiceOfRealPerson`)}>
          <div className="ui-row" style={{ '--gap': '10px' }}><Mic2 size={18} aria-hidden="true" /><span className="ui-label">Do the vocals imitate a real, identifiable person?</span></div>
          <Toggle checked={Boolean(d.voiceOfRealPerson)} disabled={locked} onChange={(v) => set({ voiceOfRealPerson: v })} label={d.voiceOfRealPerson ? 'Yes, they sound like a specific real person' : 'No'} />
          {d.voiceOfRealPerson && (
            <>
              <Callout tone="warning" title="Voice clones need written consent.">
                Stores remove vocals that imitate a real person unless that person authorized it. Upload their signed consent (PDF or photo). Only you and CMG moderators can see it, and the release gets a manual review.
              </Callout>
              {d.voiceAuthorizationFileId ? (
                <div className="ui-row" style={{ '--gap': '10px', marginTop: 10 }}>
                  <ShieldCheck size={18} aria-hidden="true" />
                  <span className="ui-small">Signed consent uploaded.</span>
                  <Button size="sm" variant="ghost" onClick={async () => { try { window.open(await fileUrl(d.voiceAuthorizationFileId), '_blank', 'noopener') } catch (e) { toast.error(e) } }}>View</Button>
                  {!locked && <Button size="sm" variant="ghost" onClick={() => set({ voiceAuthorizationFileId: null })}>Replace</Button>}
                </div>
              ) : !locked && (
                <div style={{ marginTop: 10 }} id={fieldDomId(`${P}.voiceAuthorizationFileId`)}>
                  <Dropzone
                    accept="application/pdf,image/jpeg,image/png"
                    title="Upload signed consent"
                    hint="PDF, JPG or PNG · up to 10 MB"
                    progress={consentProgress ?? undefined}
                    status={consentProgress !== null ? 'Checking file…' : undefined}
                    onFile={async (file) => {
                      setConsentProgress(0)
                      try {
                        const f = await uploadFile('consent', file, (p) => setConsentProgress(p))
                        set({ voiceAuthorizationFileId: f.id })
                        toast.success('Consent uploaded')
                      } catch (e) {
                        toast.error(e)
                      } finally {
                        setConsentProgress(null)
                      }
                    }}
                  />
                </div>
              )}
            </>
          )}
        </div>

        <div className="ui-field" id={fieldDomId(`${P}.aiTraining`)}>
          <span className="ui-label">Can stores use this recording to train AI?<span className="ui-label__req" aria-hidden="true">*</span></span>
          <RadioGroup
            name={`train-${track.id}`}
            value={d.aiTraining || ''}
            onChange={(v) => !locked && set({ aiTraining: v })}
            options={[
              { value: 'opt_out', label: 'No, opt out of AI training', hint: 'Recommended. Sent as the DDEX AI-training flag.' },
              { value: 'opt_in', label: 'Yes, allow AI training' },
            ]}
          />
          {err('aiTraining') && <div className="ui-error">{err('aiTraining')}</div>}
        </div>

        <div className="ai-confirm" id={fieldDomId(`${P}.confirmations`)}>
          <div className="ui-row" style={{ '--gap': '10px' }}><ShieldCheck size={18} color="var(--success)" aria-hidden="true" /><b>Your confirmations</b></div>
          <div className="ui-small ui-muted">Only you can tick these. Agents never confirm rights on your behalf.</div>
          {CONFIRMS.map(([k, label]) => (
            <div key={k} id={fieldDomId(`${P}.confirmations.${k}`)}>
              <Checkbox checked={Boolean(c[k])} disabled={locked} onChange={(v) => set({ confirmations: { ...c, [k]: v } })}>{label}</Checkbox>
            </div>
          ))}
          {issues.under(`${P}.confirmations`).length > 0 && (
            <div className="ui-error">{issues.under(`${P}.confirmations`).length} confirmation{issues.under(`${P}.confirmations`).length > 1 ? 's' : ''} still needed.</div>
          )}
        </div>
      </div>
    </Card>
  )
}
