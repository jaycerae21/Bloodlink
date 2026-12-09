import { Badge } from '@/components/ui/Badge'
import { getStatusMeta } from '@/lib/status'

type StatusBadgeProps = {
  status: string | null | undefined
  label?: string
  className?: string
}

export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  const meta = getStatusMeta(status)
  return (
    <Badge variant={meta.variant} className={className}>
      {label ?? meta.label}
    </Badge>
  )
}
