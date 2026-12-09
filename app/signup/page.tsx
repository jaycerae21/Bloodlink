import { AuthShell } from '@/components/ui/AuthShell'

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>
}) {
  const params = await searchParams

  return <AuthShell initialMode="signup" error={params.error} success={params.success} />
}
