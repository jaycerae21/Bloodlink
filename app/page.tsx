import Link from 'next/link'

export default function Home() {
  return (
    <main className="min-h-screen bg-red-50 px-6 py-16 text-gray-900">
      <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-5xl flex-col justify-between">
        <header className="flex items-center justify-between">
          <Link href="/" className="text-lg font-bold text-red-700">
            Blood Donor System
          </Link>
        </header>

        <section className="max-w-2xl py-20">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.2em] text-red-600">
            Manolo Fortich, Bukidnon
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
            Connect willing donors with people who need blood.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-gray-600">
            Register as a donor, keep your information available, and help make
            blood donation coordination faster in our community.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/signup"
              className="rounded bg-red-600 px-5 py-3 font-medium text-white hover:bg-red-700"
            >
              Become a donor
            </Link>
            <Link
              href="/login"
              className="rounded border border-red-200 bg-white px-5 py-3 font-medium text-red-700 hover:bg-red-100"
            >
              Open donor login
            </Link>
          </div>
        </section>

        <footer className="border-t border-red-200 pt-5 text-sm text-gray-500">
          A community blood donation platform for Manolo Fortich.
        </footer>
      </div>
    </main>
  )
}
