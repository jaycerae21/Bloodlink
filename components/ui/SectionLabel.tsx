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
  white: 'text-white/80',
}

export function SectionLabel({
  children,
  tone = 'primary',
  className,
}: SectionLabelProps) {
  return (
    <p
      className={cn(
        'text-[11px] font-semibold uppercase tracking-[0.18em]',
        toneStyles[tone],
        className,
      )}
    >
      {children}
    </p>
  )
}
