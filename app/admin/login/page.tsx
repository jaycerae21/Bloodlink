import { adminLogin } from '@/app/auth/actions'
import Link from 'next/link'

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const params = await searchParams

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-lg bg-white p-8 shadow">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-red-600">Admin access</p>
        <h1 className="mt-2 text-2xl font-bold text-gray-900">Admin login</h1>
        <p className="mt-2 text-sm text-gray-500">Sign in with an account whose role is set to admin.</p>

        {params.error && (
          <div className="mt-5 rounded bg-red-100 p-3 text-sm text-red-700">{params.error}</div>
        )}

        <form action={adminLogin} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-gray-700">Email</span>
            <input name="email" type="email" required className="w-full rounded border px-3 py-2" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-gray-700">Password</span>
            <input name="password" type="password" required className="w-full rounded border px-3 py-2" />
          </label>
          <button type="submit" className="w-full rounded bg-red-600 py-2 font-medium text-white hover:bg-red-700">
            Admin login
          </button>
        </form>

        <Link href="/login" className="mt-4 block text-center text-sm font-medium text-red-600">
          Donor login
        </Link>
      </div>
    </main>
  )
}
