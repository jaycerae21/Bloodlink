import { Skeleton, SkeletonCard, SkeletonMap } from '@/components/ui/Skeleton'

export default function AdminMapLoading() {
  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-8 w-64 max-w-full" />
        </div>
        <Skeleton className="h-6 w-32" />
      </div>

      <div className="rounded-lg border border-border bg-surface p-4">
        <SkeletonMap
          heightClass="h-[280px] sm:h-[360px] lg:h-[420px]"
          label="Loading barangay coverage map..."
        />
      </div>

      <SkeletonCard />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <Skeleton key={idx} className="h-20 w-full" />
        ))}
      </div>
    </section>
  )
}
