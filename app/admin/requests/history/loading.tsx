import { Card } from '@/components/ui/Card'
import { Skeleton, SkeletonCard, SkeletonTableRow } from '@/components/ui/Skeleton'

export default function AdminRequestHistoryLoading() {
  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-8 w-72 max-w-full" />
        </div>
        <Skeleton className="h-9 w-28" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>

      <div className="space-y-3 md:hidden">
        {Array.from({ length: 3 }).map((_, idx) => (
          <SkeletonCard key={idx} />
        ))}
      </div>

      <Card padding="none" className="hidden overflow-hidden md:block">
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
