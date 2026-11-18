import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react'
import { cn } from './utils'

type ToastKind = 'success' | 'error' | 'info'
interface ToastItem {
  id: number
  message: string
  kind: ToastKind
}

type Notify = (message: string, kind?: ToastKind) => void

const ToastContext = createContext<Notify>(() => undefined)

export function useToast(): Notify {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const [items, setItems] = useState<ToastItem[]>([])
  const idRef = useRef(0)

  const notify = useCallback<Notify>((message, kind = 'info') => {
    const id = ++idRef.current
    setItems((current) => [...current, { id, message, kind }])
    window.setTimeout(() => {
      setItems((current) => current.filter((item) => item.id !== id))
    }, 4200)
  }, [])

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className={cn('toast', `toast-${item.kind}`)}>
            {item.kind === 'success' ? (
              <CheckCircle2 size={17} />
            ) : item.kind === 'error' ? (
              <AlertCircle size={17} />
            ) : (
              <span className="toast-dot" />
            )}
            <span>{item.message}</span>
            <button
              className="toast-close"
              onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}
              aria-label="关闭提示"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: React.ReactNode
}

export function Button({
  variant = 'secondary',
  size = 'md',
  loading,
  icon,
  children,
  className,
  disabled,
  ...props
}: ButtonProps): React.ReactElement {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={cn('btn', `btn-${variant}`, `btn-${size}`, className)}
    >
      {loading ? <Loader2 size={16} className="spin" /> : icon}
      {children}
    </button>
  )
}

export function IconButton({
  label,
  children,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }): React.ReactElement {
  return (
    <button {...props} className={cn('icon-btn', className)} title={label} aria-label={label}>
      {children}
    </button>
  )
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
  width = 520
}: {
  open: boolean
  title: string
  subtitle?: string
  onClose: () => void
  children: React.ReactNode
  footer?: React.ReactNode
  width?: number
}): React.ReactElement | null {
  useEffect(() => {
    if (!open) return
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal" style={{ width }} role="dialog" aria-modal="true">
        <div className="modal-head">
          <div>
            <h3>{title}</h3>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <IconButton label="关闭" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-foot">{footer}</div> : null}
      </div>
    </div>,
    document.body
  )
}

export function Field({
  label,
  hint,
  required,
  children,
  className
}: {
  label: string
  hint?: string
  required?: boolean
  children: React.ReactNode
  className?: string
}): React.ReactElement {
  return (
    <div className={cn('field', className)}>
      <label>
        {label}
        {required ? <span className="required"> *</span> : null}
      </label>
      {children}
      {hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  )
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>): React.ReactElement {
  return (
    <div className="select-wrap">
      <select {...props} className={cn('input select', className)}>
        {children}
      </select>
    </div>
  )
}

export function Spinner({ label }: { label?: string }): React.ReactElement {
  return (
    <div className="spinner-block">
      <Loader2 size={22} className="spin" />
      {label ? <span>{label}</span> : null}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action
}: {
  icon: React.ReactNode
  title: string
  description: string
  action?: React.ReactNode
}): React.ReactElement {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}

export function SectionTitle({
  eyebrow,
  title,
  action
}: {
  eyebrow?: string
  title: string
  action?: React.ReactNode
}): React.ReactElement {
  return (
    <div className="section-title">
      <div>
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h2>{title}</h2>
      </div>
      {action}
    </div>
  )
}

export function StatusPill({
  status,
  label
}: {
  status: 'success' | 'warning' | 'neutral' | 'running' | 'error'
  label: string
}): React.ReactElement {
  return (
    <span className={cn('status-pill', `status-${status}`)}>
      <span className="status-dot" />
      {label}
    </span>
  )
}

export function PromptBox({
  value,
  onChange,
  rows = 5,
  placeholder
}: {
  value: string
  onChange: (value: string) => void
  rows?: number
  placeholder?: string
}): React.ReactElement {
  return (
    <textarea
      className="input textarea prompt-box"
      rows={rows}
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

export function CopyButton({ text }: { text: string }): React.ReactElement {
  const [copied, setCopied] = useState(false)
  return (
    <button
      className="copy-button"
      onClick={async () => {
        await navigator.clipboard.writeText(text)
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1400)
      }}
    >
      {copied ? '已复制' : '复制'}
    </button>
  )
}
