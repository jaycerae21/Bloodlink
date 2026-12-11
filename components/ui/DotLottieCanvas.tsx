'use client'

import {
  DotLottieReact,
  setWasmUrl,
  type DotLottie,
} from '@lottiefiles/dotlottie-react'
import { useEffect, useState } from 'react'

// Self-host WASM so zero external CDN calls are made at runtime.
setWasmUrl('/wasm/dotlottie-player.wasm')

let cachedLottieBuffer: ArrayBuffer | null = null
let lottieFetchPromise: Promise<ArrayBuffer | null> | null = null

function loadLottieBuffer(): Promise<ArrayBuffer | null> {
  if (cachedLottieBuffer) return Promise.resolve(cachedLottieBuffer)
  if (typeof window === 'undefined') return Promise.resolve(null)
  if (!lottieFetchPromise) {
    lottieFetchPromise = fetch('/animations/loader.lottie', { cache: 'force-cache' })
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => {
        if (buf && buf.byteLength > 0) {
          cachedLottieBuffer = buf
          return buf
        }
        lottieFetchPromise = null
        return null
      })
      .catch(() => {
        lottieFetchPromise = null
        return null
      })
  }
  return lottieFetchPromise
}

export function warmLottieAsset() {
  void loadLottieBuffer()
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
  const [animationData, setAnimationData] = useState<ArrayBuffer | null>(() =>
    cachedLottieBuffer ? cachedLottieBuffer.slice(0) : null,
  )

  useEffect(() => {
    if (animationData) return
    let active = true
    void loadLottieBuffer().then((buf) => {
      if (!active) return
      if (buf) {
        setAnimationData(buf.slice(0))
      } else {
        onError()
      }
    })
    return () => {
      active = false
    }
  }, [animationData, onError])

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

  if (!animationData) {
    return null
  }

  return (
    <DotLottieReact
      data={animationData}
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
