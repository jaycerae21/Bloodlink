import { Card } from '@/components/ui/Card'
import { cn } from '@/lib/cn'

type DataTableProps = {
  children: React.ReactNode
  caption?: string
  className?: string
}

export function DataTable({ children, caption, className }: DataTableProps) {
  return (
    <Card padding="none" className={cn('overflow-hidden', className)}>
      <div className="relative overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          {children}
        </table>
      </div>
    </Card>
  )
}

export function DataTableHead({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <thead
      className={cn(
        'border-b border-border bg-background font-display text-[11px] font-semibold uppercase tracking-[0.12em] text-muted',
        className,
      )}
    >
      {children}
    </thead>
  )
}

export function DataTableBody({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return <tbody className={cn('divide-y divide-border', className)}>{children}</tbody>
}
