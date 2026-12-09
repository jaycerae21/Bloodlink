import { Logo } from '@/components/ui/Logo'
import { cn } from '@/lib/cn'

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-shimmer rounded-lg bg-surface-muted', className)}
      {...props}
    />
  )
}

export function SkeletonText({
  lines = 3,
  className,
}: {
  lines?: number
  className?: string
}) {
  return (
    <div className={cn('space-y-2.5', className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={cn('h-3.5', idx === lines - 1 ? 'w-2/3' : 'w-full')}
        />
      ))}
    </div>
  )
}

export function SkeletonAvatar({ className }: { className?: string }) {
  return <Skeleton className={cn('h-10 w-10 rounded-full', className)} />
}

export function SkeletonCard({
  className,
  hasHeader = true,
}: {
  className?: string
  hasHeader?: boolean
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'rounded-lg border border-border bg-surface p-5 sm:p-6',
        className,
      )}
    >
      {hasHeader && (
        <div className="mb-4 flex items-center justify-between gap-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-5 w-16 rounded-md" />
        </div>
      )}
      <Skeleton className="mb-3 h-8 w-28" />
      <SkeletonText lines={2} />
    </div>
  )
}

export function SkeletonTableRow({ columns = 5 }: { columns?: number }) {
  return (
    <tr className="border-b border-border last:border-0" aria-hidden="true">
      {Array.from({ length: columns }).map((_, idx) => (
        <td key={idx} className="p-3.5">
          <Skeleton className={cn('h-4', idx === 0 ? 'w-32' : 'w-20')} />
        </td>
      ))}
    </tr>
  )
}

export function SkeletonMap({
  heightClass = 'h-[420px]',
  label = 'Loading interactive map...',
}: {
  heightClass?: string
  label?: string
}) {
  return (
    <div
      role="status"
      aria-label={label}
      className={cn(
        'relative flex w-full flex-col items-center justify-center overflow-hidden rounded-lg border border-border bg-surface-muted',
        heightClass,
      )}
    >
      <div className="animate-shimmer absolute inset-0 opacity-60" />
      <div className="relative z-10 flex flex-col items-center gap-3 rounded-lg border border-border bg-surface/90 px-5 py-4 shadow-sm backdrop-blur-xs">
        <div className="animate-pulse">
          <Logo variant="icon" size="sm" />
        </div>
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">
          {label}
        </p>
      </div>
    </div>
  )
}
