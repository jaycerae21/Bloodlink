import { Card } from '@/components/ui/Card'
import { Skeleton, SkeletonCard, SkeletonTableRow } from '@/components/ui/Skeleton'

export default function AdminRequestHistoryLoading() {
  return (
    <section className="space-y-6">
      <div className="flex items-end justify-between border-b border-border pb-5">
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-8 w-72" />
        </div>
        <Skeleton className="h-8 w-28" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>

      <Card padding="none" className="overflow-hidden">
        <table className="min-w-full">
          <tbody>
            {Array.from({ length: 5 }).map((_, idx) => (
              <SkeletonTableRow key={idx} columns={6} />
            ))}
          </tbody>
        </table>
      </Card>
    </section>
  )
}
