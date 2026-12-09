import { Card } from '@/components/ui/Card'
import { Skeleton, SkeletonCard, SkeletonTableRow } from '@/components/ui/Skeleton'

export default function AdminRequestsLoading() {
  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-8 w-48 max-w-full" />
        </div>
        <Skeleton className="h-9 w-28" />
      </div>

      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 5 }).map((_, idx) => (
          <Skeleton key={idx} className="h-9 w-24" />
        ))}
      </div>

      <div className="space-y-3 md:hidden">
        {Array.from({ length: 4 }).map((_, idx) => (
          <SkeletonCard key={idx} />
        ))}
      </div>

      <Card padding="none" className="hidden overflow-hidden md:block">
        <table className="min-w-full">
          <tbody>
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonTableRow key={idx} columns={7} />
            ))}
          </tbody>
        </table>
      </Card>
    </section>
  )
}
