'use client'

import { Search, X } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { Loader, LoadingStatus } from '@/components/ui/Loader'
import { useReportPending } from '@/components/ui/NavigationPendingContext'
import { useDelayedPending } from '@/hooks/useDelayedPending'
import { cn } from '@/lib/cn'

type SearchInputProps = {
  paramName?: string
  resetParams?: string[]
  placeholder?: string
  ariaLabel?: string
  debounceMs?: number
  className?: string
}

export function SearchInput({
  paramName = 'q',
  resetParams = ['page'],
  placeholder = 'Search...',
  ariaLabel = 'Search',
  debounceMs = 300,
  className,
}: SearchInputProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const urlValue = searchParams.get(paramName) ?? ''

  const [value, setValue] = useState(urlValue)
  const [prevUrlValue, setPrevUrlValue] = useState(urlValue)
  const [isPending, startTransition] = useTransition()
  const showInlineLoader = useDelayedPending(isPending)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const debounceTimerRef = useRef<number | null>(null)

  useReportPending(isPending)

  if (urlValue !== prevUrlValue) {
    setPrevUrlValue(urlValue)
    setValue(urlValue)
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }
      const target = event.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable
      ) {
        return
      }
      event.preventDefault()
      inputRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current)
      }
    }
  }, [])

  const pushSearch = (nextRaw: string) => {
    const trimmed = nextRaw.trim()
    const params = new URLSearchParams(searchParams.toString())
    const current = params.get(paramName) ?? ''
    if (trimmed === current) return

    if (trimmed) {
      params.set(paramName, trimmed)
    } else {
      params.delete(paramName)
    }
    for (const key of resetParams) {
      params.delete(key)
    }

    const qs = params.toString()
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
    })
  }

  const handleChange = (nextValue: string) => {
    setValue(nextValue)
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current)
    }
    debounceTimerRef.current = window.setTimeout(() => {
      pushSearch(nextValue)
    }, debounceMs)
  }

  const handleClear = () => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current)
    }
    setValue('')
    pushSearch('')
    inputRef.current?.focus()
  }

  return (
    <div className={cn('relative w-full', className)}>
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(event) => handleChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            if (debounceTimerRef.current !== null) {
              window.clearTimeout(debounceTimerRef.current)
            }
            pushSearch(value)
          } else if (event.key === 'Escape' && value) {
            event.preventDefault()
            handleClear()
          }
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        maxLength={80}
        className="min-h-[46px] w-full rounded-lg border border-border-strong bg-surface py-2.5 pl-10 pr-20 text-base text-foreground placeholder:text-muted-subtle transition-[border-color,box-shadow] duration-150 focus:border-secondary focus:outline-none focus:ring-2 focus:ring-secondary/30 [&::-webkit-search-cancel-button]:hidden"
      />
      <div className="absolute inset-y-0 right-2 flex items-center gap-1.5">
        {showInlineLoader && <Loader size="xs" />}
        <LoadingStatus active={isPending} message="Updating search results" />
        {value ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-secondary cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            className="hidden rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[11px] font-semibold text-muted sm:inline-block"
          >
            /
          </kbd>
        )}
      </div>
    </div>
  )
}
