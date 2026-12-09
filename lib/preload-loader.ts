'use client'

let started = false

export function warmLottieAssets() {
  if (started || typeof window === 'undefined') return
  started = true

  void fetch('/animations/loader.lottie', { cache: 'force-cache' }).catch(() => {
    started = false
  })
  void fetch('/wasm/dotlottie-player.wasm', { cache: 'force-cache' }).catch(() => {})
}
