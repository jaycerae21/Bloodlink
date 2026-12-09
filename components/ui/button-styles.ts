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
    'bg-primary text-white border border-primary hover:bg-primary-hover hover:border-primary-hover',
  secondary:
    'bg-secondary text-white border border-secondary hover:bg-[#3A6D99] hover:border-[#3A6D99]',
  outline:
    'bg-surface text-foreground border border-border-strong hover:border-primary hover:text-primary',
  ghost:
    'bg-transparent text-foreground border border-transparent hover:bg-surface-muted',
  critical:
    'bg-critical text-white border border-critical hover:bg-[#D90000] hover:border-[#D90000]',
}

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-10 px-4 text-sm',
  lg: 'h-11 px-5 text-sm',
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
    'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary disabled:pointer-events-none disabled:opacity-55 cursor-pointer',
    variantStyles[variant],
    sizeStyles[size],
    className,
  )
}
