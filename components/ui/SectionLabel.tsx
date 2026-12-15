import { cn } from '@/lib/cn'

type SectionLabelProps = {
  children: React.ReactNode
  tone?: 'primary' | 'muted' | 'secondary' | 'critical' | 'white'
  className?: string
}

const toneStyles: Record<NonNullable<SectionLabelProps['tone']>, string> = {
  primary: 'text-primary',
  muted: 'text-muted',
  secondary: 'text-secondary',
  critical: 'text-critical',
  white: 'text-white',
}

export function SectionLabel({
  children,
  tone = 'primary',
  className,
}: SectionLabelProps) {
  return (
    <p
      className={cn(
        'font-display text-[11px] font-semibold uppercase tracking-[0.14em]',
        toneStyles[tone],
        className,
      )}
    >
      {children}
    </p>
  )
}
