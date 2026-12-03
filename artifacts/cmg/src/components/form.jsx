import React, { cloneElement, forwardRef, isValidElement, useId } from 'react'
import { AlertCircle, Check, ChevronDown } from 'lucide-react'
import { cx } from './ui.jsx'

// <Field label="Release title" required hint="…" error="…">{<Input …/>}</Field>
// Wires id / aria-describedby / aria-invalid onto the single child control.
export function Field({ label, required, hint, error, children, className, id: idProp }) {
  const auto = useId()
  const id = idProp ?? `f-${auto}`
  const hintId = hint ? `${id}-hint` : undefined
  const errId = error ? `${id}-err` : undefined
  const control = isValidElement(children)
    ? cloneElement(children, {
        id: children.props.id ?? id,
        'aria-describedby': [hintId, errId].filter(Boolean).join(' ') || undefined,
        'aria-invalid': error ? true : undefined,
        required: children.props.required ?? required,
      })
    : children
  return (
    <div className={cx('ui-field', className)}>
      {label && (
        <label className="ui-label" htmlFor={id}>
          {label}
          {required && <span className="ui-label__req" aria-hidden="true">*</span>}
        </label>
      )}
      {control}
      {hint && !error && <div className="ui-hint" id={hintId}>{hint}</div>}
      {error && <div className="ui-error" id={errId}><AlertCircle size={14} aria-hidden="true" />{error}</div>}
    </div>
  )
}

// <Input icon={<Search/>} …native props />
export const Input = forwardRef(function Input({ icon, className, ...rest }, ref) {
  if (icon) {
    return (
      <div className="ui-input-wrap">
        {icon}
        <input ref={ref} className={cx('ui-input', className)} {...rest} />
      </div>
    )
  }
  return <input ref={ref} className={cx('ui-input', className)} {...rest} />
})

export const Textarea = forwardRef(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cx('ui-textarea', className)} {...rest} />
})

// <Select options={[{value,label}] | ['a','b']} placeholder="Select genre" value onChange />
export const Select = forwardRef(function Select({ options = [], placeholder, className, children, ...rest }, ref) {
  return (
    <div className="ui-select-wrap">
      <select ref={ref} className={cx('ui-select', className)} {...rest}>
        {placeholder != null && <option value="">{placeholder}</option>}
        {options.map((o) => {
          const opt = typeof o === 'string' ? { value: o, label: o } : o
          return <option key={opt.value} value={opt.value} disabled={opt.disabled}>{opt.label}</option>
        })}
        {children}
      </select>
      <ChevronDown aria-hidden="true" />
    </div>
  )
})

// <Toggle checked onChange={(bool)=>…} label="…" />
export function Toggle({ checked, onChange, label, disabled, id }) {
  return (
    <label className="ui-toggle" htmlFor={id}>
      <input id={id} type="checkbox" role="switch" checked={Boolean(checked)} disabled={disabled} onChange={(e) => onChange?.(e.target.checked)} />
      <span className="ui-toggle__track"><span className="ui-toggle__thumb" /></span>
      {label && <span>{label}</span>}
    </label>
  )
}

// <Checkbox checked onChange={(bool)=>…}>Label</Checkbox>
export function Checkbox({ checked, onChange, children, disabled, id, required }) {
  return (
    <label className="ui-check">
      <input id={id} type="checkbox" checked={Boolean(checked)} disabled={disabled} required={required} onChange={(e) => onChange?.(e.target.checked)} />
      <span className="ui-check__box"><Check strokeWidth={3} aria-hidden="true" /></span>
      <span>{children}</span>
    </label>
  )
}

// <Radio name value checked onChange={(value)=>…}>Label</Radio>
export function Radio({ name, value, checked, onChange, children, disabled }) {
  return (
    <label className="ui-check ui-radio">
      <input type="radio" name={name} value={value} checked={Boolean(checked)} disabled={disabled} onChange={() => onChange?.(value)} />
      <span className="ui-check__box" />
      <span>{children}</span>
    </label>
  )
}

// <RadioGroup name value onChange options={[{value,label,hint?}]} direction="column|row" />
export function RadioGroup({ name, value, onChange, options, direction = 'column', label }) {
  return (
    <div role="radiogroup" aria-label={label} className="ui-stack" style={{ '--gap': '14px', flexDirection: direction }}>
      {options.map((o) => (
        <Radio key={o.value} name={name} value={o.value} checked={value === o.value} onChange={onChange} disabled={o.disabled}>
          {o.label}
          {o.hint && <div className="ui-hint" style={{ marginTop: 2 }}>{o.hint}</div>}
        </Radio>
      ))}
    </div>
  )
}
