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
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonStyles({ variant, size, className })}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />}
      <span className="leading-5">{children}</span>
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
