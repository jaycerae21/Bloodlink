import { Card } from '@/components/ui/Card'
import { Skeleton, SkeletonCard, SkeletonMap } from '@/components/ui/Skeleton'

export default function AdminMapLoading() {
  return (
    <section className="space-y-6">
      <div className="flex items-end justify-between border-b border-border pb-5">
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-8 w-64" />
        </div>
        <Skeleton className="h-6 w-32" />
      </div>

      <Card padding="sm">
        <SkeletonMap heightClass="h-[420px]" label="Loading barangay coverage map..." />
      </Card>

      <SkeletonCard />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <Skeleton key={idx} className="h-20 w-full" />
        ))}
      </div>
    </section>
  )
}
