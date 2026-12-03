import React, { useId } from 'react'
import { Link } from 'react-router-dom'
import './logo.css'

// The CMG mark: a record whose groove opens into a "C", lit with Claudia's stage-light gradient.
export function LogoMark({ size = 32 }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className="cmg-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`g${id}`} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#c9b8ff" />
          <stop offset=".45" stopColor="#ff5cc8" />
          <stop offset="1" stopColor="#7ef0d6" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="#0b0a10" />
      <path d="M22.6 10.2A9 9 0 1 0 22.6 21.8" fill="none" stroke={`url(#g${id})`} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M19.4 13a4.6 4.6 0 1 0 0 6" fill="none" stroke="#f1eff7" strokeOpacity=".55" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="16" cy="16" r="1.6" fill="#f1eff7" />
    </svg>
  )
}

// <Logo to="/" inverse compact />
export default function Logo({ to = '/', inverse, compact, onClick }) {
  return (
    <Link to={to} onClick={onClick} className={`sa-logo cmg-logo ${inverse ? 'sa-logo--inverse cmg-logo--inverse' : ''}`} aria-label="Claudia Music Group home">
      <LogoMark />
      {!compact && (
        <span className="sa-logo__word cmg-logo__word">
          <b>CMG</b>
          <small>Claudia Music Group</small>
        </span>
      )}
    </Link>
  )
}
