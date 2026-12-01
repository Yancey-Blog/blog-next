'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

const MobileNavigationContext = createContext<{
  slot: HTMLDivElement | null
  setSlot: (slot: HTMLDivElement | null) => void
} | null>(null)

export function MobileNavigationProvider({
  children
}: {
  children: ReactNode
}) {
  const [slot, setSlot] = useState<HTMLDivElement | null>(null)

  return (
    <MobileNavigationContext.Provider value={{ slot, setSlot }}>
      {children}
    </MobileNavigationContext.Provider>
  )
}

export function MobileNavigationSlot() {
  const navigation = useContext(MobileNavigationContext)
  return <div ref={navigation?.setSlot} className="contents" />
}

export function MobileNavigationAction({ children }: { children: ReactNode }) {
  const slot = useContext(MobileNavigationContext)?.slot
  return slot ? createPortal(children, slot) : null
}
