import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'

type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string
  hint?: string
  error?: string
  compact?: boolean
}

export function Select({
  label,
  hint,
  error,
  compact = false,
  id,
  className,
  children,
  ...props
}: SelectProps) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-semibold uppercase tracking-[0.12em] text-muted"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={id}
          aria-invalid={error ? 'true' : undefined}
          className={cn(
            'w-full appearance-none rounded-lg border bg-surface pr-9 text-foreground transition-colors duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-surface-muted',
            compact
              ? 'min-h-[44px] px-3 py-2 text-base sm:min-h-[36px] sm:px-2.5 sm:py-1.5 sm:text-xs'
              : 'min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm',
            error ? 'border-critical focus:border-critical focus:ring-critical/15' : 'border-border-strong',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          className={cn(
            'pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted',
            compact ? 'right-2.5 h-3.5 w-3.5' : 'right-3 h-4 w-4',
          )}
          aria-hidden="true"
        />
      </div>
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && <p className="text-xs font-medium text-critical">{error}</p>}
    </div>
  )
}
