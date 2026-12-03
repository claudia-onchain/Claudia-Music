import React, { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft, ChevronRight, Plus, UserRound, X } from 'lucide-react'
import { Button, Field, IconButton, Input, Modal, Select } from '../../../components/index.js'

const ROLES = [
  { value: 'main', label: 'Main Artist' },
  { value: 'featuring', label: 'Featuring' },
  { value: 'remixer', label: 'Remixer' },
  { value: 'producer', label: 'Producer' },
]
const roleLabel = (r) => ROLES.find((x) => x.value === r)?.label ?? 'Main Artist'

// <ArtistsEditor artists={[{name, role}]} onChange={(list)=>…} disabled />
export default function ArtistsEditor({ artists = [], onChange, disabled, error, id }) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [role, setRole] = useState('main')
  const [nameErr, setNameErr] = useState(null)

  const move = (i, d) => {
    const next = [...artists]
    const j = i + d
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }
  const add = (e) => {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setNameErr('Enter the artist name exactly as it should appear in stores.')
    if (/\b(feat\.?|ft\.?|featuring)\s|[,&]| x /i.test(n)) return setNameErr('Add one artist at a time. Use the role "Featuring" for featured artists.')
    onChange([...artists, { name: n, role }])
    setAdding(false)
    setName('')
    setRole('main')
    setNameErr(null)
  }

  return (
    <div id={id}>
      <div className="art-list">
        <AnimatePresence initial={false}>
          {artists.map((a, i) => (
            <motion.div
              key={`${a.name}-${i}`}
              layout
              className="art-card"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            >
              <div className="art-card__row">
                <UserRound size={16} color="var(--text-3)" aria-hidden="true" />
                <span className="art-card__name" title={a.name}>{a.name}</span>
                {!disabled && (
                  <IconButton label={`Remove ${a.name}`} variant="ghost" size="sm" onClick={() => onChange(artists.filter((_, j) => j !== i))}>
                    <X size={16} color="var(--danger)" />
                  </IconButton>
                )}
              </div>
              <Select
                aria-label={`Role for ${a.name}`}
                value={a.role || 'main'}
                disabled={disabled}
                options={ROLES}
                onChange={(e) => onChange(artists.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)))}
              />
              {!disabled && artists.length > 1 && (
                <div className="art-card__row" style={{ justifyContent: 'space-between' }}>
                  <IconButton label="Move left" variant="ghost" size="sm" disabled={i === 0} onClick={() => move(i, -1)}><ChevronLeft size={16} /></IconButton>
                  <span className="ui-tiny ui-faint">{i === 0 ? 'Primary' : `#${i + 1}`}</span>
                  <IconButton label="Move right" variant="ghost" size="sm" disabled={i === artists.length - 1} onClick={() => move(i, 1)}><ChevronRight size={16} /></IconButton>
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
        {!disabled && (
          <motion.button type="button" className="art-add" onClick={() => setAdding(true)} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
            <Plus size={20} aria-hidden="true" />
            Add Artist
          </motion.button>
        )}
      </div>
      {error && <div className="ui-error" style={{ marginTop: 10 }}>{error}</div>}
      <Modal
        open={adding}
        onClose={() => setAdding(false)}
        title="Add artist"
        description="Use the exact spelling of the artist's profile on Spotify and Apple Music. One artist per entry."
      >
        <form className="ui-stack" style={{ '--gap': '16px' }} onSubmit={add}>
          <Field label="Artist name" required error={nameErr}>
            <Input data-autofocus value={name} maxLength={100} onChange={(e) => { setName(e.target.value); setNameErr(null) }} placeholder="e.g. Big TJT" />
          </Field>
          <Field label="Role">
            <Select value={role} options={ROLES} onChange={(e) => setRole(e.target.value)} />
          </Field>
          <div className="ui-row" style={{ justifyContent: 'flex-end' }}>
            <Button variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
            <Button type="submit">Add {roleLabel(role).toLowerCase()}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
