import { AuthShell } from '@/components/ui/AuthShell'

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const params = await searchParams

  return <AuthShell initialMode="signup" error={params.error} />
}
