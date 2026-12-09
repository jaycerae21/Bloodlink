'use client'

import {
  DotLottieReact,
  setWasmUrl,
  type DotLottie,
} from '@lottiefiles/dotlottie-react'
import { useEffect, useState } from 'react'

// Self-host WASM so zero external CDN calls are made at runtime.
setWasmUrl('/wasm/dotlottie-player.wasm')

let warmedAnimation = false

export function warmLottieAsset() {
  if (warmedAnimation || typeof window === 'undefined') return
  warmedAnimation = true
  void fetch('/animations/loader.lottie', { cache: 'force-cache' }).catch(() => {
    warmedAnimation = false
  })
}

type DotLottieCanvasProps = {
  sizePx: number
  reducedMotion: boolean
  onReady: () => void
  onError: () => void
}

export default function DotLottieCanvas({
  sizePx,
  reducedMotion,
  onReady,
  onError,
}: DotLottieCanvasProps) {
  const [dotLottie, setDotLottie] = useState<DotLottie | null>(null)

  useEffect(() => {
    if (!dotLottie) return

    const handleLoad = () => {
      if (reducedMotion) {
        dotLottie.pause()
      }
      onReady()
    }

    const handleError = () => {
      onError()
    }

    dotLottie.addEventListener('load', handleLoad)
    dotLottie.addEventListener('loadError', handleError)

    if (dotLottie.isLoaded) {
      handleLoad()
    }

    return () => {
      dotLottie.removeEventListener('load', handleLoad)
      dotLottie.removeEventListener('loadError', handleError)
    }
  }, [dotLottie, reducedMotion, onReady, onError])

  return (
    <DotLottieReact
      src="/animations/loader.lottie"
      autoplay={!reducedMotion}
      loop={!reducedMotion}
      backgroundColor="transparent"
      dotLottieRefCallback={setDotLottie}
      width={sizePx}
      height={sizePx}
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: 'transparent',
        display: 'block',
      }}
    />
  )
}
