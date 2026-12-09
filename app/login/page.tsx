import { AuthShell } from '@/components/ui/AuthShell'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>
}) {
  const params = await searchParams

  return <AuthShell initialMode="login" error={params.error} success={params.success} />
}
