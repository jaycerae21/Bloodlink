import { Logo } from '@/components/ui/Logo'
import { Skeleton, SkeletonCard } from '@/components/ui/Skeleton'

export default function AdminOverviewLoading() {
  return (
    <section className="space-y-6">
      <div className="flex items-end justify-between border-b border-border pb-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="animate-pulse">
              <Logo variant="icon" size="sm" />
            </div>
            <Skeleton className="h-3 w-28" />
          </div>
          <Skeleton className="h-8 w-56" />
        </div>
        <Skeleton className="h-8 w-28" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
        <SkeletonCard className="lg:col-span-3" />
        <SkeletonCard className="lg:col-span-3" />
        <SkeletonCard className="lg:col-span-2" />
        <SkeletonCard className="lg:col-span-2" />
        <SkeletonCard className="lg:col-span-2" />
        <SkeletonCard className="sm:col-span-2 lg:col-span-6" />
        <SkeletonCard className="lg:col-span-3" />
        <SkeletonCard className="lg:col-span-3" />
      </div>
    </section>
  )
}
