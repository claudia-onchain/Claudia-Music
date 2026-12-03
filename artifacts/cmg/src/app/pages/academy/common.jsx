import React from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { LineChart, Rocket, Scale, ShieldCheck, Sliders, Sparkles, Wallet, Megaphone, Compass } from 'lucide-react'

const ICONS = { sparkles: Sparkles, sliders: Sliders, scale: Scale, rocket: Rocket, megaphone: Megaphone, 'line-chart': LineChart, 'shield-check': ShieldCheck, wallet: Wallet, compass: Compass }
export const moduleIcon = (name) => ICONS[name] ?? Sparkles

// Lesson relatedTools ids → Tools page ?tool= values
export const TOOL_LINKS = {
  loudness: { tool: 'loudness', label: 'Loudness meter' },
  'cover-checker': { tool: 'cover', label: 'Cover art check' },
  splits: { tool: 'splits', label: 'Split calculator' },
  'date-planner': { tool: 'planner', label: 'Release planner' },
  'isrc-upc': { tool: 'codes', label: 'ISRC / UPC check' },
  'metadata-linter': { tool: 'lint', label: 'Title linter' },
}

// Animated progress ring. value 0..1
export function Ring({ value, size = 56, stroke = 6, children, label }) {
  const reduce = useReducedMotion()
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="ac-ring" style={{ width: size, height: size }} role="img" aria-label={label ?? `${Math.round(value * 100)}% complete`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} className="ac-ring__track" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          className="ac-ring__fill"
          strokeWidth={stroke}
          strokeDasharray={c}
          initial={reduce ? false : { strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.min(1, Math.max(0, value))) }}
          transition={{ duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="ac-ring__label">{children}</span>
    </div>
  )
}
