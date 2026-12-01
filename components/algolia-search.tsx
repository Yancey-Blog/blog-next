'use client'

import { Search } from 'lucide-react'
import { usePathname } from 'next/navigation'
import {
  type ComponentType,
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react'

import { Kbd } from './ui/kbd'

const loadSearch = () => import('./algolia-search-dialog')

export function AlgoliaSearch() {
  // A route change closes the modal and restores body scrolling by unmounting it.
  const pathname = usePathname()
  return <SearchTrigger key={pathname} />
}

function SearchTrigger() {
  const [open, setOpen] = useState(false)
  const [Dialog, setDialog] = useState<ComponentType<{
    onClose: () => void
  }> | null>(null)
  const [failed, setFailed] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => {
    setOpen(false)
    trigger.current?.focus()
  }, [])

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open) {
        close()
        return
      }
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [close, open])

  useEffect(() => {
    if (!open || Dialog) return
    let active = true
    setFailed(false)
    loadSearch().then(
      (module) => {
        if (active) setDialog(() => module.AlgoliaSearchDialog)
      },
      () => {
        if (active) setFailed(true)
      }
    )
    return () => {
      active = false
    }
  }, [open, Dialog])

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(true)}
        onPointerEnter={() => {
          void loadSearch().catch(() => {})
        }}
        onFocus={() => {
          void loadSearch().catch(() => {})
        }}
        className="frontend-search-trigger lg:bg-muted/40 lg:text-muted-foreground lg:hover:bg-muted lg:hover:text-foreground flex shrink-0 items-center justify-center rounded-full text-sm select-none lg:gap-2 lg:border lg:px-3 lg:py-1.5 lg:transition-colors"
        aria-label="Search"
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Search className="size-5 lg:size-4" aria-hidden />
        <span className="hidden lg:inline">Search...</span>
        <Kbd className="hidden lg:inline-flex">⌘K</Kbd>
      </button>
      {open &&
        (Dialog ? (
          <Dialog onClose={close} />
        ) : (
          <div
            role={failed ? 'alert' : 'status'}
            className="bg-background pointer-events-auto fixed right-4 bottom-(--mobile-navigation-space) left-4 z-50 rounded-lg border p-3 text-sm shadow-sm lg:top-20 lg:bottom-auto lg:left-auto"
          >
            {failed
              ? 'Search could not load. Close and try again.'
              : 'Loading search…'}
            <button type="button" onClick={close} className="ml-3 underline">
              Close
            </button>
          </div>
        ))}
    </>
  )
}
