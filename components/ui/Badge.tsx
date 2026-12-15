import { cn } from '@/lib/cn'

export type BadgeVariant =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'fulfilled'
  | 'urgent'
  | 'available'
  | 'secondary'
  | 'accent'
  | 'neutral'

type BadgeProps = React.HTMLAttributes<HTMLSpanElement> & {
  variant?: BadgeVariant
}

const variantStyles: Record<BadgeVariant, string> = {
  pending: 'border-pending-border bg-pending-bg text-pending-ink',
  approved: 'border-success-border bg-success text-success-ink',
  available: 'border-success-border bg-success text-success-ink',
  rejected: 'border-primary-hover bg-primary text-white',
  fulfilled: 'border-secondary-hover bg-secondary text-white',
  secondary: 'border-secondary-hover bg-secondary text-white',
  urgent: 'border-critical-hover bg-critical text-white',
  accent: 'border-accent-border bg-accent text-foreground',
  neutral: 'border-border bg-surface-muted text-foreground',
}

export function Badge({
  variant = 'neutral',
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold tracking-wide tabular-nums',
        variantStyles[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}
