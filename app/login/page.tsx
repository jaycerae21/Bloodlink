import { login } from '@/app/auth/actions'
import Link from 'next/link'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const params = await searchParams

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md bg-white p-8 rounded-lg shadow">
        <h1 className="text-2xl font-bold text-red-600 mb-1">Login</h1>
        <p className="text-sm text-gray-500 mb-6">
          Blood Donor Mapping System — Manolo Fortich
        </p>

        {params.error && (
          <div className="mb-4 p-3 bg-red-100 text-red-700 rounded text-sm">
            {params.error}
          </div>
        )}

        <form action={login} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input
              name="email"
              type="email"
              required
              className="w-full border rounded px-3 py-2"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <input
              name="password"
              type="password"
              required
              className="w-full border rounded px-3 py-2"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-red-600 text-white py-2 rounded font-medium hover:bg-red-700"
          >
            Login
          </button>
        </form>

        <p className="text-sm text-gray-500 mt-4 text-center">
          No account yet?{' '}
          <Link href="/signup" className="text-red-600 font-medium">
            Sign Up
          </Link>
        </p>
      </div>
    </div>
  )
}