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
  pending: 'border-amber-300 bg-amber-100 text-amber-950',
  approved: 'border-[#00B4B7] bg-success text-[#062E2F]',
  available: 'border-[#00B4B7] bg-success text-[#062E2F]',
  rejected: 'border-[#961B1B] bg-primary text-white',
  fulfilled: 'border-[#3A6D99] bg-secondary text-white',
  secondary: 'border-[#3A6D99] bg-secondary text-white',
  urgent: 'border-[#CC0000] bg-critical text-white',
  accent: 'border-[#D93B00] bg-accent text-white',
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
        'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold tracking-wide',
        variantStyles[variant],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}
