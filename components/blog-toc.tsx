'use client'

import { useReducedMotion } from 'framer-motion'
import { ListTree, X } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { FluidToc, type TocItem } from 'react-fluid-toc'

import { MobileNavigationAction } from './mobile-navigation-slot'
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger
} from './ui/popover'

const tocStyle = {
  '--fluid-toc-rail': 'var(--border)',
  '--fluid-toc-accent': 'var(--primary)',
  '--fluid-toc-muted': 'var(--muted-foreground)',
  '--fluid-toc-active': 'var(--primary)'
} as CSSProperties

export function BlogToc({ items }: { items: TocItem[] }) {
  const [open, setOpen] = useState(false)
  const reduceMotion = useReducedMotion()

  if (items.length === 0) return null

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <MobileNavigationAction>
          <PopoverTrigger
            className="mobile-navigation-tab lg:hidden"
            aria-label="Table of contents"
          >
            <ListTree className="size-5" aria-hidden />
            Contents
          </PopoverTrigger>
        </MobileNavigationAction>

        <PopoverTrigger
          className="bg-card fixed top-20 right-4 z-40 hidden size-11 place-items-center rounded-lg border shadow-lg lg:grid xl:hidden"
          aria-label="Table of contents"
        >
          <ListTree className="size-5" aria-hidden />
        </PopoverTrigger>

        <PopoverContent
          side="top"
          sideOffset={14}
          align="end"
          className="max-h-[min(65dvh,var(--available-height))] w-[min(22rem,var(--available-width))] gap-0 rounded-2xl px-4 pt-1 pb-3 motion-reduce:animate-none xl:hidden"
        >
          <div className="flex shrink-0 items-center justify-between">
            <PopoverTitle className="font-semibold">On this page</PopoverTitle>
            <button
              type="button"
              className="text-muted-foreground active:bg-muted grid size-11 place-items-center rounded-full"
              aria-label="Close table of contents"
              onClick={() => setOpen(false)}
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <FluidToc
            items={items}
            scrollOffset={24}
            onItemClick={() => setOpen(false)}
            smoothScroll={!reduceMotion}
            style={tocStyle}
            className="no-scrollbar min-h-0 overflow-y-auto overscroll-contain"
          />
        </PopoverContent>
      </Popover>

      <aside className="hidden xl:sticky xl:top-24 xl:block xl:self-start">
        <h3 className="text-foreground mb-3 text-sm font-semibold tracking-wide uppercase">
          On this page
        </h3>
        <FluidToc
          items={items}
          scrollOffset={96}
          smoothScroll={!reduceMotion}
          className="no-scrollbar max-h-[calc(100dvh-10rem)] overflow-y-auto"
          style={tocStyle}
        />
      </aside>
    </>
  )
}
