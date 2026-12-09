'use client'

import { useFormStatus } from 'react-dom'
import {
  buttonStyles,
  type ButtonSize,
  type ButtonVariant,
} from '@/components/ui/button-styles'
import { Loader, LoadingStatus } from '@/components/ui/Loader'
import { useDelayedPending } from '@/hooks/useDelayedPending'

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
        <Loader size="xs" />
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
  const showLoader = useDelayedPending(pending, 120, 400)

  return (
    <>
      <Button
        type="submit"
        loading={showLoader}
        disabled={disabled || pending}
        aria-busy={pending || undefined}
        {...props}
      >
        {pending && pendingText ? pendingText : children}
      </Button>
      <LoadingStatus active={pending} message={pendingText ?? 'Submitting'} />
    </>
  )
}
