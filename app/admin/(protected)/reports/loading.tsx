import { Card } from '@/components/ui/Card'
import { Skeleton, SkeletonCard, SkeletonTableRow } from '@/components/ui/Skeleton'

export default function AdminReportsLoading() {
  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-8 w-64 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-28" />
        </div>
      </div>

      <SkeletonCard />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <SkeletonCard key={idx} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <SkeletonCard className="lg:col-span-7" />
        <SkeletonCard className="lg:col-span-5" />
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
