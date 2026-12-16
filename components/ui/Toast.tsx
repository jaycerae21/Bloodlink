'use client'

import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { cn } from '@/lib/cn'

export type ToastVariant = 'success' | 'error' | 'warning' | 'info'

export type ToastAction = {
  label: string
  onClick: () => void
}

export type ToastInput = {
  id?: string
  variant: ToastVariant
  title?: string
  message: React.ReactNode
  durationMs?: number
  action?: ToastAction
}

type ToastRecord = {
  id: string
  variant: ToastVariant
  title: string
  message: React.ReactNode
  durationMs: number
  action?: ToastAction
}

type ToastContextValue = {
  showToast: (toast: ToastInput) => string
  dismissToast: (id: string) => void
  clearToasts: () => void
}

const DEFAULT_TITLES: Record<ToastVariant, string> = {
  success: 'Success',
  error: 'Action failed',
  warning: 'Attention',
  info: 'Notice',
}

const VARIANT_STYLES: Record<
  ToastVariant,
  {
    border: string
    stripe: string
    iconWrap: string
    Icon: typeof CheckCircle2
  }
> = {
  success: {
    border: 'border-success-border',
    stripe: 'bg-success-border',
    iconWrap: 'bg-success/20 text-success-ink',
    Icon: CheckCircle2,
  },
  error: {
    border: 'border-primary/40',
    stripe: 'bg-primary',
    iconWrap: 'bg-primary/10 text-primary',
    Icon: AlertCircle,
  },
  warning: {
    border: 'border-pending-border',
    stripe: 'bg-pending-border',
    iconWrap: 'bg-pending-bg text-pending-ink',
    Icon: AlertTriangle,
  },
  info: {
    border: 'border-secondary/40',
    stripe: 'bg-secondary',
    iconWrap: 'bg-secondary/10 text-secondary',
    Icon: Info,
  },
}

const DEFAULT_AUTO_DISMISS_MS = 6500
const MAX_VISIBLE_TOASTS = 4

const ToastContext = createContext<ToastContextValue | null>(null)

function ToastCard({
  toast,
  onDismiss,
}: {
  toast: ToastRecord
  onDismiss: (id: string) => void
}) {
  const [paused, setPaused] = useState(false)
  const style = VARIANT_STYLES[toast.variant]
  const Icon = style.Icon

  useEffect(() => {
    if (toast.durationMs <= 0 || paused) return
    const timer = window.setTimeout(() => onDismiss(toast.id), toast.durationMs)
    return () => window.clearTimeout(timer)
  }, [toast.id, toast.durationMs, paused, onDismiss])

  return (
    <div
      role={toast.variant === 'error' ? 'alert' : 'status'}
      aria-live={toast.variant === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={cn(
        'pointer-events-auto relative flex overflow-hidden rounded-lg border bg-surface shadow-lg animate-toast-in',
        style.border,
      )}
    >
      <span aria-hidden="true" className={cn('w-1 shrink-0', style.stripe)} />
      <div className="flex min-w-0 flex-1 items-start gap-3 px-3.5 py-3">
        <span
          aria-hidden="true"
          className={cn(
            'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md',
            style.iconWrap,
          )}
        >
          <Icon className="h-4 w-4" />
        </span>

        <div className="min-w-0 flex-1 space-y-0.5 pt-0.5 text-left">
          <p className="font-display text-sm font-bold leading-snug tracking-[-0.01em] text-foreground">
            {toast.title}
          </p>
          <div className="text-xs leading-relaxed text-muted break-words">
            {toast.message}
          </div>
          {toast.action && (
            <div className="pt-1.5">
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick()
                  onDismiss(toast.id)
                }}
                className="inline-flex min-h-[32px] items-center rounded-md border border-border bg-background px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary cursor-pointer"
              >
                {toast.action.label}
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          aria-label="Dismiss notification"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([])
  const seqRef = useRef(0)

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const clearToasts = useCallback(() => {
    setToasts([])
  }, [])

  const showToast = useCallback((input: ToastInput) => {
    const id = input.id ?? `toast-${++seqRef.current}`
    const defaultDuration =
      input.variant === 'error' || input.variant === 'warning'
        ? 0
        : DEFAULT_AUTO_DISMISS_MS

    const record: ToastRecord = {
      id,
      variant: input.variant,
      title: input.title ?? DEFAULT_TITLES[input.variant],
      message: input.message,
      durationMs: input.durationMs ?? defaultDuration,
      action: input.action,
    }

    setToasts((prev) => {
      const filtered = prev.filter((item) => item.id !== id)
      return [...filtered, record].slice(-MAX_VISIBLE_TOASTS)
    })

    return id
  }, [])

  useEffect(() => {
    if (toasts.length === 0) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setToasts((prev) => prev.slice(0, -1))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toasts.length])

  const value = useMemo(
    () => ({ showToast, dismissToast, clearToasts }),
    [showToast, dismissToast, clearToasts],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="region"
        aria-label="Notifications"
        className="bloodlink-toast-viewport pointer-events-none fixed right-4 bottom-4 left-4 z-[90] flex max-w-[420px] flex-col gap-2.5 sm:top-5 sm:right-5 sm:bottom-auto sm:left-auto sm:w-[calc(100vw-2.5rem)]"
      >
        {toasts.map((toast) => (
          <ToastCard key={toast.id} toast={toast} onDismiss={dismissToast} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    return {
      showToast: () => '',
      dismissToast: () => {},
      clearToasts: () => {},
    }
  }
  return ctx
}

export type RouteToastItem = {
  id: string
  variant: ToastVariant
  title?: string
  message: string
}

export function RouteToast({ items }: { items: RouteToastItem[] }) {
  const { showToast } = useToast()
  const signature = JSON.stringify(items)

  useEffect(() => {
    const parsed = JSON.parse(signature) as RouteToastItem[]
    for (const item of parsed) {
      if (!item.message) continue
      showToast({
        id: item.id,
        variant: item.variant,
        title: item.title,
        message: item.message,
      })
    }
  }, [signature, showToast])

  return null
}
