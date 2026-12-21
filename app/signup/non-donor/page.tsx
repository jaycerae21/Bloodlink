import { redirect } from 'next/navigation'
import { AuthShell } from '@/components/ui/AuthShell'
import { getOptionalSessionContext } from '@/lib/auth'
import { UNDETERMINED_ROLE_ERROR } from '@/lib/roles'

export default async function NonDonorSignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>
}) {
  const ctx = await getOptionalSessionContext({ checkMfa: true })
  if (ctx?.destination) {
    redirect(ctx.destination)
  }

  const params = await searchParams
  const resolvedError =
    params.error ?? (ctx && ctx.role === null ? UNDETERMINED_ROLE_ERROR : undefined)

  return (
    <AuthShell
      initialMode="non_donor"
      error={resolvedError}
      success={params.success}
    />
  )
}
