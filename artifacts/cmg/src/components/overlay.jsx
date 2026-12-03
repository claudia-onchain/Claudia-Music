import React, { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { IconButton, cx } from './ui.jsx'

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

function useDialog(open, onClose, ref) {
  useEffect(() => {
    if (!open) return undefined
    const prev = document.activeElement
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = setTimeout(() => {
      const el = ref.current?.querySelector('[data-autofocus]') || ref.current?.querySelector(FOCUSABLE)
      el?.focus()
    }, 30)
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose?.()
      }
      if (e.key === 'Tab' && ref.current) {
        const nodes = [...ref.current.querySelectorAll(FOCUSABLE)]
        if (!nodes.length) return
        const first = nodes[0]
        const last = nodes[nodes.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t)
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      prev?.focus?.()
    }
  }, [open, onClose, ref])
}

// <Modal open onClose title description wide footer={<…/>}>body</Modal>
export function Modal({ open, onClose, title, description, wide, footer, children, dismissable = true }) {
  const ref = useRef(null)
  const titleId = useId()
  useDialog(open, dismissable ? onClose : undefined, ref)
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="ui-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => dismissable && e.target === e.currentTarget && onClose?.()}
        >
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            className={cx('ui-modal', wide && 'ui-modal--wide')}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          >
            {dismissable && (
              <IconButton label="Close" variant="ghost" className="ui-modal__close" onClick={onClose}><X /></IconButton>
            )}
            {title && <h2 className="ui-modal__title" id={titleId}>{title}</h2>}
            {description && <p className="ui-modal__desc">{description}</p>}
            {children}
            {footer && <div className="ui-modal__foot">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

// Bottom sheet for mobile menus. <Sheet open onClose title>…</Sheet>
export function Sheet({ open, onClose, title, children }) {
  const ref = useRef(null)
  const titleId = useId()
  useDialog(open, onClose, ref)
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="ui-overlay ui-sheet-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
        >
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            className="ui-sheet"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => info.offset.y > 120 && onClose?.()}
          >
            <div className="ui-sheet__grabber" aria-hidden="true" />
            {title && <h2 className="ui-h3" id={titleId} style={{ margin: '0 0 12px' }}>{title}</h2>}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

// <Menu trigger={(props)=> <button {...props}/>} align="right" items={[{label, icon, onClick, danger, separator}]} />
export function Menu({ trigger, items, align = 'right', width = 240 }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)
  const menuId = useId()
  useEffect(() => {
    if (!open) return undefined
    const onDoc = (e) => !wrap.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  return (
    <div ref={wrap} style={{ position: 'relative' }}>
      {trigger({ onClick: () => setOpen((o) => !o), 'aria-expanded': open, 'aria-haspopup': 'menu', 'aria-controls': menuId })}
      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            role="menu"
            className="ui-menu"
            style={{ [align]: 0, top: 'calc(100% + 8px)', width }}
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.16 }}
          >
            {items.filter(Boolean).map((it, i) =>
              it.separator ? (
                <div key={`s${i}`} className="ui-menu__sep" role="separator" />
              ) : it.content ? (
                <div key={`c${i}`}>{it.content}</div>
              ) : (
                <button
                  key={it.label}
                  role="menuitem"
                  type="button"
                  className={cx('ui-menu__item', it.danger && 'ui-menu__item--danger')}
                  onClick={() => {
                    setOpen(false)
                    it.onClick?.()
                  }}
                >
                  {it.icon}
                  {it.label}
                </button>
              ),
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
