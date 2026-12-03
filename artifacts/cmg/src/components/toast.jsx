import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CheckCircle2, Info, X, XCircle } from 'lucide-react'

const ToastCtx = createContext(null)
const ICONS = { success: CheckCircle2, error: XCircle, info: Info }

// const toast = useToast(); toast.success('Saved'); toast.error(err); toast.info('…', { body, duration })
export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const seq = useRef(0)
  const dismiss = useCallback((id) => setItems((xs) => xs.filter((x) => x.id !== id)), [])
  const push = useCallback((tone, title, opts = {}) => {
    const id = ++seq.current
    const text = title instanceof Error ? title.message : String(title ?? '')
    setItems((xs) => [...xs.slice(-3), { id, tone, title: text, body: opts.body }])
    const duration = opts.duration ?? (tone === 'error' ? 6000 : 3800)
    if (duration > 0) setTimeout(() => dismiss(id), duration)
    return id
  }, [dismiss])
  const api = useMemo(() => ({
    success: (t, o) => push('success', t, o),
    error: (t, o) => push('error', t, o),
    info: (t, o) => push('info', t, o),
    dismiss,
  }), [push, dismiss])
  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="ui-toasts" aria-live="polite" aria-relevant="additions">
        <AnimatePresence initial={false}>
          {items.map((t) => {
            const Icon = ICONS[t.tone] ?? Info
            return (
              <motion.div
                key={t.id}
                layout
                className={`ui-toast ui-toast--${t.tone}`}
                role={t.tone === 'error' ? 'alert' : 'status'}
                initial={{ opacity: 0, y: 20, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 40, transition: { duration: 0.18 } }}
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              >
                <Icon aria-hidden="true" />
                <div>
                  <div className="ui-toast__title">{t.title}</div>
                  {t.body && <div className="ui-toast__body">{t.body}</div>}
                </div>
                <button type="button" aria-label="Dismiss" onClick={() => dismiss(t.id)}><X size={16} /></button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastCtx)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}
