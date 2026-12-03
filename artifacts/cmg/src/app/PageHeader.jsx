import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { Reveal } from '../components/motion.jsx'

// <PageHeader title="Releases" subtitle="…" back="/app/releases" | back={true} actions={<Button/>} eyebrow="Catalog" />
export default function PageHeader({ title, subtitle, back, actions, eyebrow, children }) {
  const nav = useNavigate()
  return (
    <Reveal className="page-head">
      {back && (
        <button type="button" className="page-head__back" aria-label="Back" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}>
          <ChevronLeft aria-hidden="true" />
        </button>
      )}
      <div className="page-head__text">
        {eyebrow && <div className="ui-eyebrow">{eyebrow}</div>}
        <h1 className="ui-h1">{title}</h1>
        {subtitle && <p className="page-head__sub">{subtitle}</p>}
      </div>
      {actions && <div className="page-head__actions">{actions}</div>}
      {children}
    </Reveal>
  )
}
