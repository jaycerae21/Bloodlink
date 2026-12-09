import { Card } from '@/components/ui/Card'
import { Skeleton, SkeletonText } from '@/components/ui/Skeleton'

export default function AdminSmsLoading() {
  return (
    <section className="space-y-6">
      <div className="space-y-2 border-b border-border pb-5">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80" />
      </div>

      <Card className="max-w-2xl space-y-5" padding="lg">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-32 w-full" />
        <SkeletonText lines={1} />
      </Card>
    </section>
  )
}
