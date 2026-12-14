import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { AlertTriangle, Check, Copy, Loader2, X, ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import Toast from './Toast'

/**
 * Small shared primitives for the audience + campaign screens, styled with
 * the editorial tokens (paper / surface / ink / line / accent).
 */

export const inputClass =
  'w-full h-10 px-3 bg-surface border border-line rounded-md text-[13.5px] text-ink placeholder:text-ink-subtle focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 hover:border-line-strong transition-colors disabled:opacity-60 disabled:cursor-not-allowed'

export const labelClass = 'block text-[12px] font-medium text-ink mb-1.5'

export const primaryBtn =
  'inline-flex items-center justify-center gap-1.5 h-9 px-3.5 bg-accent hover:bg-accent-hover text-white rounded-md font-medium text-[13px] transition-colors disabled:opacity-40 disabled:cursor-not-allowed'

export const secondaryBtn =
  'inline-flex items-center justify-center gap-1.5 h-9 px-3 bg-surface border border-line text-ink rounded-md font-medium text-[13px] hover:border-line-strong hover:bg-surface-sunken/40 transition-colors disabled:opacity-40 disabled:cursor-not-allowed'

export const ghostBtn =
  'inline-flex items-center justify-center gap-1.5 h-9 px-3 text-ink-muted hover:text-ink hover:bg-surface-sunken rounded-md font-medium text-[13px] transition-colors disabled:opacity-40 disabled:cursor-not-allowed'

export function errMsg(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback
}

// ── Toast hook ─────────────────────────────────────────────────────────────

type ToastState = { message: string; type: 'success' | 'error'; id: number } | null

export function useToast() {
  const [toast, setToast] = useState<ToastState>(null)
  const show = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type, id: Date.now() })
  }, [])
  const close = useCallback(() => setToast(null), [])
  const node = toast ? <Toast key={toast.id} message={toast.message} type={toast.type} onClose={close} duration={3500} /> : null
  return { show, node }
}

// ── Banners / states ───────────────────────────────────────────────────────

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="mb-4 px-4 py-3 rounded-md bg-error/5 border border-error/25 flex items-center gap-3" role="alert">
      <AlertTriangle className="w-4 h-4 text-error flex-shrink-0" strokeWidth={2} />
      <span className="text-[13px] text-error">{message}</span>
      {onRetry && (
        <button onClick={onRetry} className="ml-auto text-[12px] font-medium text-error hover:underline">
          Retry
        </button>
      )}
    </div>
  )
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center py-14 text-ink-muted">
      <Loader2 className="w-4 h-4 animate-spin mr-2" strokeWidth={1.75} />
      <span className="text-[13px]">{label}</span>
    </div>
  )
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  actions,
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-surface-sunken/30 p-10 text-center">
      <div className="w-11 h-11 rounded-md bg-surface border border-line flex items-center justify-center mx-auto mb-3">
        <Icon className="w-5 h-5 text-ink-muted" strokeWidth={1.5} />
      </div>
      <h3 className="font-serif text-[18px] font-semibold text-ink mb-1">{title}</h3>
      {children && <div className="text-[13px] text-ink-muted max-w-md mx-auto leading-relaxed">{children}</div>}
      {actions && <div className="mt-5 flex items-center justify-center gap-2 flex-wrap">{actions}</div>}
    </div>
  )
}

// ── Modal / dialogs ────────────────────────────────────────────────────────

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  width = 'max-w-lg',
}: {
  title: string
  subtitle?: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  width?: string
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={`bg-surface rounded-xl w-full ${width} max-h-[90vh] flex flex-col border border-line shadow-[0_24px_60px_-24px_rgba(20,20,20,0.25)]`}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-line">
          <div className="min-w-0">
            <h2 className="font-serif text-[20px] font-semibold text-ink tracking-tight">{title}</h2>
            {subtitle && <p className="text-[12.5px] text-ink-muted mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="w-8 h-8 -mr-2 rounded-md flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-sunken" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-line flex items-center justify-end gap-2">{footer}</div>}
      </div>
    </div>
  )
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Delete',
  danger = true,
  busy,
  onConfirm,
  onCancel,
}: {
  title: string
  message: ReactNode
  confirmLabel?: string
  danger?: boolean
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      width="max-w-sm"
      footer={
        <>
          <button onClick={onCancel} className={ghostBtn}>
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className={danger ? 'inline-flex items-center gap-1.5 h-9 px-3.5 text-[13px] font-medium bg-error text-white hover:bg-error/90 rounded-md transition-colors disabled:opacity-50' : primaryBtn}
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="text-[13.5px] text-ink leading-relaxed">{message}</div>
    </Modal>
  )
}

// ── Misc ───────────────────────────────────────────────────────────────────

export function Pagination({
  page,
  pages,
  total,
  onChange,
  noun = 'items',
}: {
  page: number
  pages: number
  total: number
  onChange: (p: number) => void
  noun?: string
}) {
  return (
    <div className="flex items-center justify-between gap-3 pt-4 text-[12.5px] text-ink-muted">
      <span>
        {total.toLocaleString()} {noun}
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-1.5">
          <button className={`${secondaryBtn} h-8 w-8 px-0`} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-1.5">
            Page {page} of {pages}
          </span>
          <button className={`${secondaryBtn} h-8 w-8 px-0`} disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  )
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

export function CopyButton({ text, label = 'Copy', className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copyText(text)) {
          setDone(true)
          setTimeout(() => setDone(false), 1500)
        }
      }}
      className={className ?? secondaryBtn}
    >
      {done ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
      {done ? 'Copied' : label}
    </button>
  )
}

const TONE: Record<string, string> = {
  neutral: 'bg-surface-sunken text-ink-muted border-line',
  success: 'bg-success/10 text-success border-success/25',
  warning: 'bg-warning/10 text-warning border-warning/25',
  error: 'bg-error/10 text-error border-error/25',
  accent: 'bg-accent-soft text-accent border-accent/25',
}

export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof TONE; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-wide border px-1.5 py-0.5 rounded ${TONE[tone]}`}>
      {children}
    </span>
  )
}

export function Toggle({ checked, onChange, disabled, label }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 flex-shrink-0 rounded-full transition-colors disabled:opacity-50 ${checked ? 'bg-accent' : 'bg-line-strong'}`}
    >
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
    </button>
  )
}
