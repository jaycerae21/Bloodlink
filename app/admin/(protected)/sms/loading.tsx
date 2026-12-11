import { Card } from '@/components/ui/Card'
import { Skeleton, SkeletonCard, SkeletonText } from '@/components/ui/Skeleton'

export default function AdminSmsLoading() {
  return (
    <section className="space-y-6">
      <div className="space-y-2 border-b border-border pb-5">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-8 w-56 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="space-y-5 lg:col-span-8" padding="lg">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-32 w-full" />
          <SkeletonText lines={1} />
        </Card>
        <div className="lg:col-span-4">
          <SkeletonCard />
        </div>
      </div>
    </section>
  )
}
