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
        className="bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors select-none"
        aria-label="Search"
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Search className="h-4 w-4" />
        <span className="hidden sm:inline">Search...</span>
        <Kbd>⌘K</Kbd>
      </button>
      {open &&
        (Dialog ? (
          <Dialog onClose={close} />
        ) : (
          <div
            role={failed ? 'alert' : 'status'}
            className="bg-background fixed top-20 right-4 z-50 rounded-lg border p-3 text-sm shadow-sm"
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
