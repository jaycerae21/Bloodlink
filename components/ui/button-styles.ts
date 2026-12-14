import { cn } from '@/lib/cn'

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'critical'
export type ButtonSize = 'sm' | 'md' | 'lg'

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-white border border-primary hover:bg-accent hover:border-accent',
  secondary:
    'bg-secondary text-white border border-secondary hover:bg-secondary-hover hover:border-secondary-hover',
  outline:
    'bg-surface text-foreground border border-border-strong hover:border-primary hover:text-primary',
  ghost:
    'bg-transparent text-foreground border border-transparent hover:bg-surface-muted',
  critical:
    'bg-critical text-white border border-critical hover:bg-critical-hover hover:border-critical-hover',
}

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] sm:min-h-[36px] px-3 text-xs',
  md: 'min-h-[46px] px-4 text-sm',
  lg: 'min-h-[48px] px-5 text-base font-semibold',
}

export function buttonStyles({
  variant = 'primary',
  size = 'md',
  className,
}: {
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
} = {}) {
  return cn(
    'inline-flex items-center justify-center gap-2 rounded-lg font-display font-semibold leading-none transition-all duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:pointer-events-none disabled:opacity-55 cursor-pointer [&>svg]:h-4 [&>svg]:w-4 [&>svg]:shrink-0',
    variantStyles[variant],
    sizeStyles[size],
    className,
  )
}
