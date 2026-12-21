'use client'

import { Camera, ImagePlus, Trash2, UploadCloud } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Loader } from '@/components/ui/Loader'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/lib/cn'
import {
  DONOR_CARD_CLIENT_QUALITY,
  DONOR_CARD_MAX_BYTES,
  DONOR_CARD_MAX_DIMENSION_PX,
} from '@/lib/constants'

const ACCEPTED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

async function compressImageClientSide(file: File): Promise<File> {
  if (typeof document === 'undefined' || typeof createImageBitmap !== 'function') {
    return file
  }

  try {
    const bitmap = await createImageBitmap(file)
    const maxEdge = Math.max(bitmap.width, bitmap.height)
    const scale =
      maxEdge > DONOR_CARD_MAX_DIMENSION_PX
        ? DONOR_CARD_MAX_DIMENSION_PX / maxEdge
        : 1
    const targetWidth = Math.max(1, Math.round(bitmap.width * scale))
    const targetHeight = Math.max(1, Math.round(bitmap.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = targetWidth
    canvas.height = targetHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close()
      return file
    }

    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight)
    bitmap.close()

    const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(
        resolve,
        outMime,
        outMime === 'image/png' ? undefined : DONOR_CARD_CLIENT_QUALITY,
      ),
    )

    if (!blob || (blob.size >= file.size && scale === 1)) {
      return file
    }

    const ext = outMime === 'image/png' ? 'png' : 'jpg'
    return new File([blob], `card.${ext}`, {
      type: outMime,
      lastModified: Date.now(),
    })
  } catch {
    return file
  }
}

type FileDropzoneProps = {
  selectedFile: File | null
  onFileChange: (file: File | null) => void
  disabled?: boolean
  label?: string
  dropPrompt?: string
  previewAlt?: string
}

export function FileDropzone({
  selectedFile,
  onFileChange,
  disabled = false,
  label = 'Donor card image',
  dropPrompt = 'Drag and drop your donor card photo here',
  previewAlt = 'Selected donor card preview',
}: FileDropzoneProps) {
  const inputId = useId()
  const cameraInputId = useId()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const cameraInputRef = useRef<HTMLInputElement | null>(null)

  const { showToast, dismissToast } = useToast()
  const [dragging, setDragging] = useState(false)
  const [compressing, setCompressing] = useState(false)

  const previewUrl = useMemo(
    () => (selectedFile ? URL.createObjectURL(selectedFile) : null),
    [selectedFile],
  )

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const processCandidate = async (candidate: File | null | undefined) => {
    dismissToast('dropzone-file-error')
    if (!candidate) return

    if (!ACCEPTED_MIME_TYPES.has(candidate.type)) {
      showToast({
        id: 'dropzone-file-error',
        variant: 'error',
        title: 'Unsupported file format',
        message: 'Please choose a JPEG, PNG, or WebP image file.',
      })
      return
    }

    if (candidate.size > DONOR_CARD_MAX_BYTES * 3) {
      showToast({
        id: 'dropzone-file-error',
        variant: 'error',
        title: 'File too large',
        message: 'Selected file is too large (over 15 MB before compression).',
      })
      return
    }

    setCompressing(true)
    const processed = await compressImageClientSide(candidate)
    setCompressing(false)

    if (processed.size > DONOR_CARD_MAX_BYTES) {
      showToast({
        id: 'dropzone-file-error',
        variant: 'error',
        title: 'File too large',
        message:
          'Image is still larger than 5 MB after compression. Please use a clearer smaller photo.',
      })
      return
    }

    onFileChange(processed)
  }

  const clearFile = () => {
    dismissToast('dropzone-file-error')
    onFileChange(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (cameraInputRef.current) cameraInputRef.current.value = ''
  }

  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
        {label}
      </p>

      {!selectedFile ? (
        <div
          onDragOver={(event) => {
            event.preventDefault()
            if (!disabled) setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            if (disabled) return
            const file = event.dataTransfer.files?.[0]
            void processCandidate(file)
          }}
          className={cn(
            'flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-5 text-center transition-colors',
            dragging
              ? 'border-primary bg-primary/[0.04]'
              : 'border-border-strong bg-background hover:border-secondary',
            disabled && 'pointer-events-none opacity-60',
          )}
        >
          <input
            id={inputId}
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={disabled}
            onChange={(event) => void processCandidate(event.target.files?.[0])}
            className="sr-only"
          />
          <input
            id={cameraInputId}
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            disabled={disabled}
            onChange={(event) => void processCandidate(event.target.files?.[0])}
            className="sr-only"
          />

          <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-primary">
            {compressing ? (
              <Loader size="sm" />
            ) : (
              <UploadCloud className="h-5 w-5" aria-hidden="true" />
            )}
          </div>

          <div className="space-y-1">
            <p className="text-sm font-semibold text-foreground">
              {compressing ? 'Optimizing photo...' : dropPrompt}
            </p>
            <p className="text-xs text-muted">
              JPEG, PNG, or WebP up to 5 MB. Metadata and GPS tags are stripped on save.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<ImagePlus />}
              disabled={disabled || compressing}
              onClick={() => fileInputRef.current?.click()}
            >
              Choose photo
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Camera />}
              disabled={disabled || compressing}
              onClick={() => cameraInputRef.current?.click()}
            >
              Take photo
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3 rounded-lg border border-border bg-background p-4">
          {previewUrl && (
            <div className="aspect-[16/10] w-full overflow-hidden rounded-lg border border-border bg-surface">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt={previewAlt}
                className="h-full w-full object-contain"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono text-muted">
              Ready to upload ({Math.max(1, Math.round(selectedFile.size / 1024))} KB)
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Trash2 />}
              disabled={disabled}
              onClick={clearFile}
            >
              Retake / remove
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
