'use client'

import { Loader2 } from 'lucide-react'
import { useFormStatus } from 'react-dom'
import {
  buttonStyles,
  type ButtonSize,
  type ButtonVariant,
} from '@/components/ui/button-styles'

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
  ref?: React.Ref<HTMLButtonElement>
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  disabled,
  className,
  children,
  ref,
  ...props
}: ButtonProps) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonStyles({ variant, size, className })}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
      ) : leftIcon ? (
        <span
          className="inline-flex shrink-0 items-center justify-center [&>svg]:h-4 [&>svg]:w-4"
          aria-hidden="true"
        >
          {leftIcon}
        </span>
      ) : null}
      {children != null && (
        <span className="inline-flex items-center justify-center gap-2 leading-none">
          {children}
        </span>
      )}
      {!loading && rightIcon && (
        <span
          className="inline-flex shrink-0 items-center justify-center [&>svg]:h-4 [&>svg]:w-4"
          aria-hidden="true"
        >
          {rightIcon}
        </span>
      )}
    </button>
  )
}

type SubmitButtonProps = Omit<ButtonProps, 'type' | 'loading'> & {
  pendingText?: string
}

export function SubmitButton({
  pendingText,
  disabled,
  children,
  ...props
}: SubmitButtonProps) {
  const { pending } = useFormStatus()

  return (
    <Button type="submit" loading={pending} disabled={disabled || pending} {...props}>
      {pending && pendingText ? pendingText : children}
    </Button>
  )
}
