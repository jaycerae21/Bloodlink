import Link from 'next/link'
import { redirect } from 'next/navigation'
import { AdminNav } from '@/app/admin/AdminNav'
import { logout } from '@/app/auth/actions'
import { Badge } from '@/components/ui/Badge'
import { SubmitButton } from '@/components/ui/Button'
import { Logo } from '@/components/ui/Logo'
import { SectionLabel } from '@/components/ui/SectionLabel'
import { createClient } from '@/utils/supabase/server'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getUser()

  if (error || !data.user || data.user.user_metadata?.role !== 'admin') {
    redirect('/login')
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-[1440px] flex-col lg:flex-row">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-border bg-surface p-5 lg:flex">
          <div className="space-y-6">
            <div className="border-b border-border pb-4">
              <Link href="/admin" className="inline-flex items-center">
                <Logo variant="full" size="sm" priority />
              </Link>
              <SectionLabel className="mt-3">Admin console</SectionLabel>
            </div>

            <AdminNav orientation="vertical" />
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <div className="space-y-1">
              <Badge variant="secondary">Administrator</Badge>
              <p className="truncate text-xs text-muted">{data.user.email}</p>
            </div>
            <form action={logout}>
              <SubmitButton
                variant="outline"
                size="sm"
                className="w-full"
                pendingText="Logging out..."
              >
                Log out
              </SubmitButton>
            </form>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header */}
          <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-xs">
            <div className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
              <div className="flex items-center gap-3">
                <Link href="/admin" className="inline-flex items-center lg:hidden">
                  <Logo variant="full" size="sm" priority />
                </Link>
                <div className="hidden lg:block">
                  <SectionLabel>Manolo Fortich Operations</SectionLabel>
                  <p className="text-sm font-semibold text-foreground">
                    Blood Donor System
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Badge variant="neutral" className="hidden sm:inline-flex">
                  {data.user.email}
                </Badge>
                <form action={logout} className="lg:hidden">
                  <SubmitButton size="sm" pendingText="Logging out...">
                    Log out
                  </SubmitButton>
                </form>
              </div>
            </div>

            {/* Mobile horizontal nav */}
            <div className="border-t border-border px-4 py-2 lg:hidden">
              <AdminNav orientation="horizontal" />
            </div>
          </header>

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  )
}
