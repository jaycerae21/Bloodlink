import { Logo } from '@/components/ui/Logo'
import { cn } from '@/lib/cn'

type EmptyStateProps = {
  icon?: React.ReactNode
  title: string
  description: string
  action?: React.ReactNode
  className?: string
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-start gap-4 rounded-lg border border-dashed border-border-strong bg-surface p-6 sm:p-8',
        className,
      )}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-background text-primary">
        {icon ?? <Logo variant="icon" size="sm" />}
      </div>
      <div className="max-w-md space-y-1.5">
        <h3 className="text-base font-semibold tracking-tight text-foreground">
          {title}
        </h3>
        <p className="text-sm leading-relaxed text-muted">{description}</p>
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  )
}
