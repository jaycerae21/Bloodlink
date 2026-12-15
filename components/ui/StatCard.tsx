import { Card } from '@/components/ui/Card'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { cn } from '@/lib/cn'

type StatCardProps = {
  label: string
  value: React.ReactNode
  subtext?: string
  badge?: React.ReactNode
  tone?: 'default' | 'primary' | 'secondary' | 'critical'
  interactive?: boolean
  className?: string
  style?: React.CSSProperties
}

const valueToneStyles: Record<NonNullable<StatCardProps['tone']>, string> = {
  default: 'text-foreground',
  primary: 'text-primary',
  secondary: 'text-secondary',
  critical: 'text-critical',
}

export function StatCard({
  label,
  value,
  subtext,
  badge,
  tone = 'default',
  interactive = true,
  className,
  style,
}: StatCardProps) {
  return (
    <Card
      interactive={interactive}
      className={cn(
        'animate-fade-up',
        tone === 'critical' && 'border-critical/40 bg-critical/[0.03]',
        className,
      )}
      style={style}
    >
      <div className="flex items-center justify-between gap-2">
        <SectionLabel tone={tone === 'critical' ? 'critical' : 'muted'}>
          {label}
        </SectionLabel>
        {badge}
      </div>
      <p
        className={cn(
          'mt-3 font-display text-[clamp(1.75rem,3vw,2.25rem)] font-extrabold leading-none tracking-[-0.025em] tabular-nums',
          valueToneStyles[tone],
        )}
      >
        {value}
      </p>
      {subtext && <p className="mt-2 text-xs text-muted">{subtext}</p>}
    </Card>
  )
}
