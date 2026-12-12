'use client'

import { ChevronDown } from 'lucide-react'
import { useId } from 'react'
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
  const generatedId = useId()
  const selectId = id ?? generatedId

  return (
    <div className="space-y-1.5 text-left">
      {label && (
        <label
          htmlFor={selectId}
          className="block text-xs font-semibold uppercase tracking-[0.12em] text-muted"
        >
          {label}
        </label>
      )}
      <div className={cn('relative w-full', className)}>
        <select
          id={selectId}
          aria-invalid={error ? 'true' : undefined}
          className={cn(
            'w-full appearance-none rounded-lg border bg-surface pr-9 text-foreground transition-[border-color,box-shadow,background-color] duration-150 focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/30 disabled:cursor-not-allowed disabled:bg-surface-muted',
            compact
              ? 'min-h-[44px] px-3 py-2 text-base sm:min-h-[36px] sm:px-2.5 sm:py-1.5 sm:text-xs'
              : 'min-h-[46px] px-3.5 py-2.5 text-base',
            error
              ? 'border-primary focus:border-primary focus:ring-primary/25'
              : 'border-border-strong',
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
      {hint && !error && (
        <p className="text-xs leading-relaxed text-muted text-pretty">{hint}</p>
      )}
      {error && (
        <p role="alert" className="text-xs font-medium text-primary">
          {error}
        </p>
      )}
    </div>
  )
}
