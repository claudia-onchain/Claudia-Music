import React from 'react'
import { motion, useReducedMotion } from 'motion/react'

export const easeOut = [0.2, 0.8, 0.2, 1]

// Fade-and-rise on mount. <Reveal delay={0.1} y={16} as="section">
export function Reveal({ children, delay = 0, y = 16, as = 'div', className, style, ...rest }) {
  const reduce = useReducedMotion()
  const M = motion[as] ?? motion.div
  return (
    <M
      className={className}
      style={style}
      initial={reduce ? false : { opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: easeOut }}
      {...rest}
    >
      {children}
    </M>
  )
}

// Reveal when scrolled into view. <InView>
export function InView({ children, delay = 0, y = 28, as = 'div', className, style, amount = 0.2, ...rest }) {
  const reduce = useReducedMotion()
  const M = motion[as] ?? motion.div
  return (
    <M
      className={className}
      style={style}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount }}
      transition={{ duration: 0.7, delay, ease: easeOut }}
      {...rest}
    >
      {children}
    </M>
  )
}

// Staggered children: <Stagger><StaggerItem/>…</Stagger>
export function Stagger({ children, gap = 0.06, delay = 0, as = 'div', className, style, inView, ...rest }) {
  const M = motion[as] ?? motion.div
  const trigger = inView ? { whileInView: 'show', viewport: { once: true, amount: 0.15 } } : { animate: 'show' }
  return (
    <M
      className={className}
      style={style}
      initial="hidden"
      {...trigger}
      variants={{ hidden: {}, show: { transition: { staggerChildren: gap, delayChildren: delay } } }}
      {...rest}
    >
      {children}
    </M>
  )
}
export function StaggerItem({ children, as = 'div', className, style, y = 14, ...rest }) {
  const reduce = useReducedMotion()
  const M = motion[as] ?? motion.div
  return (
    <M
      className={className}
      style={style}
      variants={{ hidden: reduce ? { opacity: 1 } : { opacity: 0, y }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: easeOut } } }}
      {...rest}
    >
      {children}
    </M>
  )
}

// Route-level transition wrapper used by the app shell.
export function PageTransition({ children, k }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      key={k}
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? undefined : { opacity: 0, y: -6, transition: { duration: 0.12 } }}
      transition={{ duration: 0.32, ease: easeOut }}
    >
      {children}
    </motion.div>
  )
}

// Animated counter for stats.
export function CountUp({ value, format = (v) => Math.round(v).toLocaleString() }) {
  const [v, setV] = React.useState(0)
  const reduce = useReducedMotion()
  React.useEffect(() => {
    if (reduce) {
      setV(value)
      return undefined
    }
    let raf
    const start = performance.now()
    const from = 0
    const tick = (t) => {
      const p = Math.min(1, (t - start) / 900)
      const e = 1 - Math.pow(1 - p, 3)
      setV(from + (value - from) * e)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, reduce])
  return <>{format(v)}</>
}
