'use client'

import { useId } from 'react'
import { cn } from '@/lib/cn'

type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label?: string
  hint?: string
  error?: string
}

export function Textarea({
  label,
  hint,
  error,
  id,
  className,
  ...props
}: TextareaProps) {
  const generatedId = useId()
  const textareaId = id ?? generatedId

  return (
    <div className="space-y-1.5 text-left">
      {label && (
        <label
          htmlFor={textareaId}
          className="block text-xs font-semibold uppercase tracking-[0.12em] text-muted"
        >
          {label}
        </label>
      )}
      <textarea
        id={textareaId}
        aria-invalid={error ? 'true' : undefined}
        className={cn(
          'min-h-[46px] w-full rounded-lg border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-muted-subtle transition-[border-color,box-shadow,background-color] duration-150 focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/30 disabled:cursor-not-allowed disabled:bg-surface-muted',
          error
            ? 'border-primary focus:border-primary focus:ring-primary/25'
            : 'border-border-strong',
          className,
        )}
        {...props}
      />
      {hint && !error && <p className="text-xs leading-relaxed text-muted">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-primary">
          {error}
        </p>
      )}
    </div>
  )
}
