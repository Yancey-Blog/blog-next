import type { Metadata } from 'next'
import { Suspense } from 'react'
import { cache } from 'react'

import { HomeArticles } from '@/components/home-articles'
import { HomeHero } from '@/components/home-hero'
import { HomeOpenSource } from '@/components/home-open-source'
import {
  HomeArticlesSkeleton,
  HomeHeroSkeleton,
  HomeOpenSourceSkeleton
} from '@/components/home-skeletons'
import { getHomeData } from '@/lib/services/home.service'

// This page contains only public data. Avoid session-aware tRPC context so
// Workers Cache can reuse the document and RSC response for a minute.
export const revalidate = 60

export const metadata: Metadata = {
  title: 'Home | Yancey Blog - Thoughts, Stories & Ideas',
  description:
    'Welcome to Yancey blog. Discover articles about technology, design, and everything in between. Fresh perspectives and insights from our community.'
}

const getHome = cache(getHomeData)

export default function Home() {
  return (
    <div className="min-h-screen">
      <Suspense fallback={<HomeHeroSkeleton />}>
        <HomeHeroSection />
      </Suspense>
      <Suspense fallback={<HomeOpenSourceSkeleton />}>
        <HomeOpenSourceSection />
      </Suspense>
      <Suspense fallback={<HomeArticlesSkeleton />}>
        <HomeArticlesSection />
      </Suspense>
    </div>
  )
}

async function HomeHeroSection() {
  const { totalArticles, heroImage } = await getHome()

  return <HomeHero totalArticles={totalArticles} heroImage={heroImage} />
}

async function HomeOpenSourceSection() {
  const { projects } = await getHome()
  return <HomeOpenSource projects={projects} />
}

async function HomeArticlesSection() {
  const { posts } = await getHome()
  return <HomeArticles blogs={posts} />
}
