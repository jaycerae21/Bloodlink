import { AlertCircle, CheckCircle2, Info } from 'lucide-react'
import { cn } from '@/lib/cn'

type AlertBannerProps = {
  variant?: 'error' | 'success' | 'warning' | 'info'
  children: React.ReactNode
  className?: string
}

const variantClasses: Record<NonNullable<AlertBannerProps['variant']>, string> = {
  error: 'border-critical/30 bg-critical/5 text-critical',
  success: 'border-success-border bg-success/20 text-success-ink font-medium',
  warning: 'border-pending-border bg-pending-bg text-pending-ink',
  info: 'border-secondary/30 bg-secondary/10 text-foreground',
}

export function AlertBanner({
  variant = 'info',
  children,
  className,
}: AlertBannerProps) {
  const Icon =
    variant === 'error'
      ? AlertCircle
      : variant === 'success'
        ? CheckCircle2
        : Info

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm',
        variantClasses[variant],
        className,
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 break-words">{children}</span>
    </div>
  )
}
