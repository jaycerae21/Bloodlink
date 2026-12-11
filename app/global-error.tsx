'use client'

export default function GlobalErrorPage({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body className="flex min-h-[100dvh] items-center justify-center bg-[#FAFAF8] px-4 text-[#111111]">
        <div className="w-full max-w-md rounded-lg border border-[#E2E0D8] bg-white p-8 shadow-xs">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B22222]">
            System Error
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">
            BloodLink encountered an unexpected error
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#525252]">
            Please reload the page or try again shortly. If an emergency occurs, go to the nearest hospital or call 911.
          </p>
          <div className="mt-6 flex gap-3 border-t border-[#E2E0D8] pt-4">
            <button
              type="button"
              onClick={reset}
              className="min-h-[44px] rounded-lg bg-[#B22222] px-4 py-2 text-sm font-medium text-white hover:bg-[#961B1B]"
            >
              Try again
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
