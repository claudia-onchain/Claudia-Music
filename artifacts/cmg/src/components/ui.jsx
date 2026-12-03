import React, { forwardRef, useId } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react'

const cx = (...c) => c.filter(Boolean).join(' ')
export { cx }

/* ---------------- Button ---------------- */
// <Button variant="primary|secondary|ghost|soft|danger|ink|x|lime" size="sm|md|lg" block loading icon={<Icon/>} iconRight to="/path" href="…">
export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', block, loading, icon, iconRight, to, href, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  const reduce = useReducedMotion()
  const classes = cx('ui-btn', `ui-btn--${variant}`, size !== 'md' && `ui-btn--${size}`, block && 'ui-btn--block', className)
  const content = (
    <>
      {loading ? <span className="ui-btn__spinner" aria-hidden="true" /> : icon}
      {children != null && <span>{children}</span>}
      {!loading && iconRight}
    </>
  )
  const tap = reduce ? undefined : { scale: 0.97 }
  if (to) {
    return (
      <motion.span whileTap={tap} style={{ display: block ? 'block' : 'inline-flex' }}>
        <Link ref={ref} to={to} className={classes} {...rest}>{content}</Link>
      </motion.span>
    )
  }
  if (href) {
    return <motion.a ref={ref} href={href} className={classes} whileTap={tap} {...rest}>{content}</motion.a>
  }
  return (
    <motion.button
      ref={ref}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      whileTap={disabled || loading ? undefined : tap}
      {...rest}
    >
      {content}
    </motion.button>
  )
})

// <IconButton label="Close" variant="default|ghost" size="md|sm" badge={3}>{icon}</IconButton>
export const IconButton = forwardRef(function IconButton({ label, variant, size, badge, className, children, ...rest }, ref) {
  return (
    <motion.button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={cx('ui-iconbtn', variant === 'ghost' && 'ui-iconbtn--ghost', size === 'sm' && 'ui-iconbtn--sm', className)}
      whileTap={{ scale: 0.92 }}
      {...rest}
    >
      {children}
      {badge ? <span className="ui-iconbtn__dot">{badge > 99 ? '99+' : badge}</span> : null}
    </motion.button>
  )
})

/* ---------------- Card ---------------- */
// <Card pad interactive as="section" title="…" subtitle="…" actions={<…/>}>
export function Card({ pad = true, interactive, as: As = 'div', title, subtitle, actions, className, children, ...rest }) {
  return (
    <As className={cx('ui-card', pad && 'ui-card--pad', interactive && 'ui-card--interactive', className)} {...rest}>
      {(title || actions) && (
        <div className="ui-card__head">
          <div style={{ minWidth: 0, flex: 1 }}>
            {title && <h3 className="ui-card__title">{title}</h3>}
            {subtitle && <p className="ui-card__sub">{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </As>
  )
}

// Two-column "Basics | fields" section as in the reference forms.
export function Section({ title, children, className, ...rest }) {
  return (
    <Card className={className} {...rest}>
      <div className="ui-section">
        <h2>{title}</h2>
        <div className="ui-stack" style={{ '--gap': '22px', minWidth: 0 }}>{children}</div>
      </div>
    </Card>
  )
}

/* ---------------- Badges & status ---------------- */
// <Badge tone="default|primary|success|warning|danger|accent|lime|ink" dot pulse icon={…}>
export function Badge({ tone = 'default', dot, pulse, icon, className, children }) {
  return (
    <span className={cx('ui-badge', tone !== 'default' && `ui-badge--${tone}`, className)}>
      {dot && <span className={cx('ui-badge__dot', pulse && 'ui-badge__dot--pulse')} />}
      {icon}
      {children}
    </span>
  )
}

const STATUS = {
  // releases
  draft: ['default', 'Draft'],
  in_review: ['warning', 'In review', true],
  changes_requested: ['accent', 'Changes requested'],
  approved: ['primary', 'Approved'],
  delivered: ['primary', 'Delivered'],
  live: ['success', 'Live'],
  takedown_requested: ['warning', 'Takedown requested'],
  taken_down: ['default', 'Taken down'],
  rejected: ['danger', 'Rejected'],
  // platform deliveries
  queued: ['default', 'Queued'],
  submitted: ['warning', 'Submitted', true],
  error: ['danger', 'Error'],
  takedown: ['default', 'Taken down'],
  never: ['default', 'Never distributed'],
  distributed: ['success', 'Distributed'],
  // files
  pending: ['warning', 'Pending', true],
  processing: ['warning', 'Processing', true],
  ready: ['success', 'Ready'],
  // agent actions
  executed: ['success', 'Done'],
  failed: ['danger', 'Failed'],
  expired: ['default', 'Expired'],
  // tasks / orders
  todo: ['default', 'To do'],
  done: ['success', 'Done'],
  skipped: ['default', 'Skipped'],
  in_progress: ['warning', 'In progress', true],
  refunded: ['default', 'Refunded'],
  open: ['warning', 'Open', true],
  paid: ['success', 'Paid'],
}
// <StatusChip status="in_review" label?="override" />
export function StatusChip({ status, label }) {
  const [tone, text, pulse] = STATUS[status] ?? ['default', status]
  return <Badge tone={tone} dot pulse={pulse}>{label ?? text}</Badge>
}
export const statusLabel = (s) => STATUS[s]?.[1] ?? s

// <Pill icon={…} pressed onClick>
export function Pill({ icon, pressed, as, className, children, ...rest }) {
  const As = as ?? (rest.onClick ? 'button' : 'span')
  return (
    <As className={cx('ui-pill', className)} aria-pressed={As === 'button' ? Boolean(pressed) : undefined} type={As === 'button' ? 'button' : undefined} {...rest}>
      {icon}
      {children}
    </As>
  )
}

export const Explicit = () => <span className="ui-explicit" title="Explicit" aria-label="Explicit">E</span>

/* ---------------- Tabs ---------------- */
// <Tabs value onChange items={[{value,label,badge?}]} compact layoutId="tabs-x" />
export function Tabs({ value, onChange, items, compact, layoutId, className, 'aria-label': ariaLabel }) {
  const id = useId()
  return (
    <div className={cx('ui-tabs', compact && 'ui-tabs--compact', className)} role="tablist" aria-label={ariaLabel}>
      {items.map((it) => {
        const selected = it.value === value
        return (
          <button
            key={it.value}
            role="tab"
            type="button"
            aria-selected={selected}
            className="ui-tab"
            onClick={() => onChange(it.value)}
          >
            {selected && (
              <motion.span layoutId={layoutId ?? `tab-${id}`} className="ui-tab__indicator" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
            )}
            {it.label}
            {it.badge != null && <span style={{ marginLeft: 8 }}><Badge tone={selected ? 'primary' : 'default'}>{it.badge}</Badge></span>}
          </button>
        )
      })}
    </div>
  )
}

// <Segmented value onChange options={[{value,label}]} />
export function Segmented({ value, onChange, options, 'aria-label': ariaLabel }) {
  const id = useId()
  return (
    <div className="ui-segment" role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.value === value && <motion.span layoutId={`seg-${id}`} className="ui-segment__thumb" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ---------------- Feedback ---------------- */
// <EmptyState icon={<Icon/>} title description action={<Button/>} />
export function EmptyState({ icon, title, description, action, children }) {
  return (
    <motion.div className="ui-empty" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      {icon && <div className="ui-empty__icon">{icon}</div>}
      {title && <h3>{title}</h3>}
      {description && <p>{description}</p>}
      {action}
      {children}
    </motion.div>
  )
}

// <Skeleton w="100%" h={16} r={10} />
export function Skeleton({ w = '100%', h = 16, r, style, className }) {
  return <div className={cx('ui-skel', className)} style={{ width: w, height: h, borderRadius: r, ...style }} aria-hidden="true" />
}
export function SkeletonText({ lines = 3 }) {
  return (
    <div className="ui-stack" style={{ '--gap': '10px' }}>
      {Array.from({ length: lines }, (_, i) => <Skeleton key={i} w={i === lines - 1 ? '60%' : '100%'} h={12} />)}
    </div>
  )
}

// <Avatar name src size={40} />
export function Avatar({ name = '', src, size = 40, className }) {
  const initials = name.trim().split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || 'A'
  return (
    <span className={cx('ui-avatar', className)} style={{ width: size, height: size, fontSize: Math.max(11, size * 0.42) }} aria-hidden={!name}>
      {src ? <img src={src} alt="" referrerPolicy="no-referrer" /> : initials}
    </span>
  )
}

// <ProgressBar value={0..100} tone="primary|success|warning|danger" indeterminate label="…" />
export function ProgressBar({ value = 0, tone = 'primary', indeterminate, label, height = 8 }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div
      className={cx('ui-progress', tone !== 'primary' && `ui-progress--${tone}`, indeterminate && 'ui-progress--indeterminate')}
      style={{ height }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={indeterminate ? undefined : Math.round(v)}
    >
      <motion.div className="ui-progress__bar" initial={false} animate={{ width: `${v}%` }} transition={{ type: 'spring', stiffness: 120, damping: 22 }} />
    </div>
  )
}

// <Meter label used limit />
export function Meter({ label, used, limit, unit = '' }) {
  const pct = limit ? (used / limit) * 100 : 0
  const tone = pct >= 100 ? 'danger' : pct >= 80 ? 'warning' : 'primary'
  return (
    <div className="ui-meter">
      <div className="ui-meter__row"><span>{label}</span><span><b>{used}</b> / {limit}{unit}</span></div>
      <ProgressBar value={pct} tone={tone} label={label} height={6} />
    </div>
  )
}

const CALLOUT_ICONS = { info: Info, warning: AlertTriangle, danger: XCircle, success: CheckCircle2 }
// <Callout tone="info|warning|danger|success" title>body</Callout>
export function Callout({ tone = 'info', title, children, icon }) {
  const Icon = CALLOUT_ICONS[tone] ?? Info
  return (
    <div className={cx('ui-callout', `ui-callout--${tone}`)} role={tone === 'danger' ? 'alert' : undefined}>
      {icon ?? <Icon aria-hidden="true" />}
      <div>{title && <b>{title} </b>}{children}</div>
    </div>
  )
}

export function Spinner({ size = 18 }) {
  return <span className="ui-btn__spinner" style={{ width: size, height: size }} role="status" aria-label="Loading" />
}
