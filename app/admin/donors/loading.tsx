import { Card } from '@/components/ui/Card'
import { Skeleton, SkeletonCard, SkeletonTableRow } from '@/components/ui/Skeleton'

export default function AdminDonorsLoading() {
  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-8 w-52 max-w-full" />
        </div>
        <Skeleton className="h-6 w-24" />
      </div>

      <SkeletonCard />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:hidden">
        {Array.from({ length: 4 }).map((_, idx) => (
          <SkeletonCard key={idx} />
        ))}
      </div>

      <Card padding="none" className="hidden overflow-hidden lg:block">
        <table className="min-w-full">
          <tbody>
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonTableRow key={idx} columns={5} />
            ))}
          </tbody>
        </table>
      </Card>
    </section>
  )
}
