import { Logo } from '@/components/ui/Logo'
import { Skeleton, SkeletonCard } from '@/components/ui/Skeleton'

export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="animate-pulse">
              <Logo variant="icon" size="sm" />
            </div>
            <Skeleton className="h-5 w-32" />
          </div>
          <Skeleton className="h-8 w-24" />
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:px-8">
        <aside className="lg:col-span-3">
          <div className="space-y-3 rounded-lg border border-border bg-surface p-4">
            <Skeleton className="h-3 w-20" />
            {Array.from({ length: 5 }).map((_, idx) => (
              <Skeleton key={idx} className="h-10 w-full" />
            ))}
          </div>
        </aside>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-12 lg:col-span-9">
          <SkeletonCard className="md:col-span-4" />
          <SkeletonCard className="md:col-span-4" />
          <SkeletonCard className="md:col-span-4" />
          <SkeletonCard className="md:col-span-7" />
          <SkeletonCard className="md:col-span-5" />
          <SkeletonCard className="md:col-span-6" />
          <SkeletonCard className="md:col-span-6" />
        </section>
      </div>
    </div>
  )
}
