import { Skeleton, SkeletonCard } from '@/components/ui/Skeleton'

export default function DashboardLoading() {
  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-8 w-52" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-6 w-16 rounded-md" />
          <Skeleton className="h-6 w-28 rounded-md" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
        <SkeletonCard className="lg:col-span-4" />
        <SkeletonCard className="lg:col-span-4" />
        <SkeletonCard className="lg:col-span-4" />
        <SkeletonCard className="sm:col-span-2 lg:col-span-7" />
        <SkeletonCard className="sm:col-span-2 lg:col-span-5" />
        <SkeletonCard className="lg:col-span-6" />
        <SkeletonCard className="lg:col-span-6" />
        <SkeletonCard className="sm:col-span-2 lg:col-span-12" />
      </div>
    </section>
  )
}
