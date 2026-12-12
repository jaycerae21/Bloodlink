'use client'

import { Eye, EyeOff } from 'lucide-react'
import { useId, useState } from 'react'
import { cn } from '@/lib/cn'

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string
  labelAction?: React.ReactNode
  hint?: string
  error?: string
}

export function Input({
  label,
  labelAction,
  hint,
  error,
  type = 'text',
  id,
  className,
  ...props
}: InputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const [showPassword, setShowPassword] = useState(false)
  const isPassword = type === 'password'
  const resolvedType = isPassword ? (showPassword ? 'text' : 'password') : type

  return (
    <div className="space-y-1.5 text-left">
      {(label || labelAction) && (
        <div className="flex items-center justify-between gap-2">
          {label ? (
            <label
              htmlFor={inputId}
              className="block text-xs font-semibold uppercase tracking-[0.12em] text-muted"
            >
              {label}
            </label>
          ) : (
            <span />
          )}
          {labelAction}
        </div>
      )}
      <div className="relative">
        <input
          id={inputId}
          type={resolvedType}
          aria-invalid={error ? 'true' : undefined}
          className={cn(
            'min-h-[46px] w-full rounded-lg border bg-surface px-3.5 py-2.5 text-base text-foreground placeholder:text-muted-subtle transition-[border-color,box-shadow,background-color] duration-150 focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/30 disabled:cursor-not-allowed disabled:bg-surface-muted read-only:bg-surface-muted read-only:text-muted',
            error
              ? 'border-primary focus:border-primary focus:ring-primary/25'
              : 'border-border-strong',
            isPassword && 'pr-12',
            className,
          )}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute inset-y-0 right-0 flex min-w-[44px] items-center justify-center rounded-r-lg px-3 text-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-secondary cursor-pointer"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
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
