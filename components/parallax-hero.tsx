'use client'

import { useEffect, useRef } from 'react'

import { LazyLoadImage } from '@/components/lazy-load-image'

interface ParallaxHeroProps {
  imageUrl: string
  children: React.ReactNode
}

export function ParallaxHero({ imageUrl, children }: ParallaxHeroProps) {
  const bgRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = bgRef.current
    if (!el) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0

    const update = () => {
      frame = 0
      el.style.transform = reducedMotion.matches
        ? ''
        : `translateY(${Math.min(window.scrollY, window.innerHeight) * 0.4}px)`
    }

    const handleScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }

    update()
    window.addEventListener('scroll', handleScroll, { passive: true })
    reducedMotion.addEventListener('change', handleScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', handleScroll)
      reducedMotion.removeEventListener('change', handleScroll)
    }
  }, [])

  return (
    <section className="relative flex min-h-svh items-center justify-center overflow-hidden pt-[max(1.5rem,env(safe-area-inset-top,0px))] pb-[calc(var(--mobile-navigation-space)+2rem)] lg:min-h-screen lg:py-0">
      <div className="absolute inset-0 -z-10">
        {/* An <img> instead of a CSS background so the hero gets AVIF/WebP
            tiers and the blur-up placeholder. It is the LCP element. */}
        <div
          ref={bgRef}
          className="absolute inset-0 -top-[20%] h-[120%] w-full will-change-transform"
        >
          <LazyLoadImage src={imageUrl} alt="" priority sizes="100vw" />
        </div>
        <div className="absolute inset-0 bg-black/50" />
      </div>

      {children}
    </section>
  )
}
