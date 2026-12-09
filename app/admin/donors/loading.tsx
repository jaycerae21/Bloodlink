import { Card } from '@/components/ui/Card'
import { Skeleton, SkeletonTableRow } from '@/components/ui/Skeleton'

export default function AdminDonorsLoading() {
  return (
    <section className="space-y-6">
      <div className="flex items-end justify-between border-b border-border pb-5">
        <div className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-8 w-52" />
        </div>
        <Skeleton className="h-6 w-24" />
      </div>

      <Card padding="none" className="overflow-hidden">
        <table className="min-w-full">
          <tbody>
            {Array.from({ length: 6 }).map((_, idx) => (
              <SkeletonTableRow key={idx} columns={8} />
            ))}
          </tbody>
        </table>
      </Card>
    </section>
  )
}
