import React from 'react'
import { motion } from 'motion/react'

export default function FullPageLoader({ label = 'Loading' }) {
  return (
    <div className="sa-fullload" role="status" aria-live="polite">
      <motion.div
        className="sa-fullload__disc"
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 1.6, ease: 'linear' }}
        aria-hidden="true"
      >
        <span>A</span>
      </motion.div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>{label}…</motion.p>
    </div>
  )
}
