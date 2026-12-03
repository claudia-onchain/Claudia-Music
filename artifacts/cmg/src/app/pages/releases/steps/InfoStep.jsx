import React, { useState } from 'react'
import { Info } from 'lucide-react'
import { Callout, Field, Input, RadioGroup, Section, Segmented, Select, Toggle } from '../../../../components/index.js'
import { checkUpc } from '../../../../lib/identifiers.js'
import ArtistsEditor from '../ArtistsEditor.jsx'
import { fieldDomId } from '../shared.jsx'

const yearOpts = () => {
  const y = new Date().getFullYear() + 1
  return Array.from({ length: 60 }, (_, i) => String(y - i))
}

export default function InfoStep({ ed, options, locked }) {
  const { release: r, issues, updateRelease } = ed
  const [upcDraft, setUpcDraft] = useState(r.upc || '')
  const years = yearOpts()
  const mains = (r.artists || []).filter((a) => (a.role || 'main') === 'main')
  const upcCheck = upcDraft ? checkUpc(upcDraft) : null
  const id = (p) => fieldDomId(p)
  const e = (p) => issues.msg(p)

  return (
    <>
      <Section title="Basics">
        <Field label="Metadata Language" required id={id('release.language')} error={e('release.language')}>
          <Select value={r.language || ''} disabled={locked} placeholder="Select language" options={options?.languages ?? [r.language].filter(Boolean)} onChange={(ev) => updateRelease({ language: ev.target.value })} />
        </Field>
        <div className="ui-field" id={id('release.type')}>
          <span className="ui-label">Release type</span>
          <Segmented
            aria-label="Release type"
            value={r.type}
            onChange={(v) => !locked && updateRelease({ type: v })}
            options={[{ value: 'single', label: 'Single' }, { value: 'ep', label: 'EP' }, { value: 'album', label: 'Album' }]}
          />
          <div className="ui-hint">{e('release.type') || 'Single: 1–3 tracks under 30 min · EP: 4–6 tracks under 30 min · Album: everything longer.'}</div>
        </div>
        <div className="wiz-two">
          <Field label="Release Title" required id={id('release.title')} error={e('release.title')}>
            <Input value={r.title} disabled={locked} maxLength={200} placeholder="e.g. Chuck Knoll" onChange={(ev) => updateRelease({ title: ev.target.value })} />
          </Field>
          <Field label="Title Version" id={id('release.title_version')} error={e('release.title_version')} hint="Only if it's a version, like Live or Remix.">
            <Input value={r.titleVersion} disabled={locked} maxLength={100} placeholder="e.g. Live, Remix, Remastered" onChange={(ev) => updateRelease({ titleVersion: ev.target.value })} />
          </Field>
          <Field label="Primary Genre" required id={id('release.primary_genre')} error={e('release.primary_genre')}>
            <Select value={r.primaryGenre} disabled={locked} placeholder="Select genre" options={options?.genres ?? []} onChange={(ev) => updateRelease({ primaryGenre: ev.target.value })} />
          </Field>
          <Field label="Secondary Genre">
            <Select value={r.secondaryGenre} disabled={locked} placeholder="Select genre" options={(options?.genres ?? []).filter((g) => g !== r.primaryGenre)} onChange={(ev) => updateRelease({ secondaryGenre: ev.target.value })} />
          </Field>
        </div>
      </Section>

      <Section title="Artist & Label">
        <div className="ui-field">
          <span className="ui-label">Are there 4 or more Main Artists on this release?<span className="ui-label__req" aria-hidden="true">*</span></span>
          <RadioGroup
            name="various"
            value={mains.length >= 4 ? 'yes' : 'no'}
            onChange={() => {}}
            options={[
              { value: 'no', label: 'No', disabled: mains.length >= 4 },
              { value: 'yes', label: 'Yes (Various Artists will be the release artist)', disabled: mains.length < 4 },
            ]}
          />
          <div className="ui-hint">Set automatically from the artists below ({mains.length} main artist{mains.length === 1 ? '' : 's'}).</div>
        </div>
        <p className="wiz-note">Apple does not allow changes to Artist Name and Artist ID after initial submission. Make sure these are correct before you save.</p>
        <ArtistsEditor id={id('release.artists')} artists={r.artists} disabled={locked} error={e('release.artists')} onChange={(list) => updateRelease({ artists: list })} />
        <div className="ui-stack" style={{ '--gap': '12px' }} id={id('release.label_name')}>
          <span className="ui-label">Label<span className="ui-label__req" aria-hidden="true">*</span></span>
          <Toggle
            checked={r.independent}
            disabled={locked}
            onChange={(v) => updateRelease({ independent: v })}
            label="I'm an independent artist. (The first Main Artist name will be used as the Label name.)"
          />
          {!r.independent && (
            <Field label="Label name" error={e('release.label_name')}>
              <Input value={r.labelName} disabled={locked} maxLength={100} placeholder="e.g. Level LLC" onChange={(ev) => updateRelease({ labelName: ev.target.value })} />
            </Field>
          )}
        </div>
      </Section>

      <Section title="Others">
        <Field
          label="UPC/EAN/JAN"
          id={id('release.upc')}
          error={upcCheck && !upcCheck.ok ? upcCheck.reason : null}
          hint="If you have your own UPC, please enter it. If not, it will be generated when you distribute your work."
        >
          <Input
            value={upcDraft}
            disabled={locked}
            inputMode="numeric"
            maxLength={14}
            placeholder="Optional"
            onChange={(ev) => {
              const v = ev.target.value.replace(/\D/g, '')
              setUpcDraft(v)
              if (!v || checkUpc(v).ok) updateRelease({ upc: v })
            }}
          />
        </Field>
        <div className="ui-field" id={id('release.c_line')}>
          <span className="ui-label">© Copyright<span className="ui-label__req" aria-hidden="true">*</span></span>
          <div className="wiz-three">
            <Select aria-label="© year" value={r.cLineYear ? String(r.cLineYear) : ''} disabled={locked} placeholder="Year" options={years} onChange={(ev) => updateRelease({ cLineYear: ev.target.value ? Number(ev.target.value) : null })} />
            <Input aria-label="© owner" value={r.cLine} disabled={locked} maxLength={200} placeholder="Who owns the artwork & release package, e.g. Level LLC" onChange={(ev) => updateRelease({ cLine: ev.target.value })} />
          </div>
          {e('release.c_line') && <div className="ui-error">{e('release.c_line')}</div>}
        </div>
        <div className="ui-field" id={id('release.p_line')}>
          <span className="ui-label">℗ Copyright<span className="ui-label__req" aria-hidden="true">*</span></span>
          <div className="wiz-three">
            <Select aria-label="℗ year" value={r.pLineYear ? String(r.pLineYear) : ''} disabled={locked} placeholder="Year" options={years} onChange={(ev) => updateRelease({ pLineYear: ev.target.value ? Number(ev.target.value) : null })} />
            <Input aria-label="℗ owner" value={r.pLine} disabled={locked} maxLength={200} placeholder="Who owns the sound recordings" onChange={(ev) => updateRelease({ pLine: ev.target.value })} />
          </div>
          {e('release.p_line') && <div className="ui-error">{e('release.p_line')}</div>}
        </div>
        <Field label="Original release date" hint="Only if this was released before (e.g. on another distributor). Leave empty for new music.">
          <Input type="date" value={r.originalReleaseDate || ''} disabled={locked} max={new Date().toISOString().slice(0, 10)} onChange={(ev) => updateRelease({ originalReleaseDate: ev.target.value || null })} />
        </Field>
        <Callout tone="info" icon={<Info aria-hidden="true" />}>
          © covers the release package and artwork; ℗ covers the sound recordings. For your own music, both are usually your artist or legal name.
        </Callout>
      </Section>
    </>
  )
}
