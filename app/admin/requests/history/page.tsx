import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'

export default async function RequestHistoryRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await requireAdmin()
  const params = await searchParams
  const nextParams = new URLSearchParams()

  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string' && value) {
      nextParams.set(key, value)
    }
  }

  const qs = nextParams.toString()
  redirect(qs ? `/admin/reports?${qs}` : '/admin/reports')
}
