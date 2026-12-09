'use client'

import { ImageOff } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/cn'

type ImagePreviewProps = {
  src: string | null
  alt: string
  className?: string
  aspectClass?: string
}

export function ImagePreview({
  src,
  alt,
  className,
  aspectClass = 'aspect-[16/10]',
}: ImagePreviewProps) {
  const [failed, setFailed] = useState(false)

  if (!src || failed) {
    return (
      <div
        className={cn(
          'flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-border bg-surface-muted p-4 text-center text-xs text-muted',
          aspectClass,
          className,
        )}
      >
        <ImageOff className="h-5 w-5 text-muted-subtle" aria-hidden="true" />
        <span>
          {failed
            ? 'Preview could not load (signed link may have expired — refresh page).'
            : 'No donor card preview available.'}
        </span>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'relative w-full overflow-hidden rounded-lg border border-border bg-surface-muted',
        aspectClass,
        className,
      )}
    >
      {/* Signed Storage URLs are short-lived and authenticated per viewer; use standard img cleanly. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        onError={() => setFailed(true)}
        className="h-full w-full object-contain"
      />
    </div>
  )
}
