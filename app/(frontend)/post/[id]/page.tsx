import { dehydrate, HydrationBoundary } from '@tanstack/react-query'
import { Calendar, Clock, Eye } from 'lucide-react'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import { BlogAdjacentNav } from '@/components/blog-adjacent-nav'
import { BlogComments } from '@/components/blog-comments'
import { BlogContentImages } from '@/components/blog-content-images'
import { BlogToc } from '@/components/blog-toc'
import { LazyLoadImage } from '@/components/lazy-load-image'
import { PostActions } from '@/components/post-actions'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { extractToc } from '@/lib/blocknote/extract-toc'
import { wrapPostTables } from '@/lib/blocknote/wrap-post-tables'
import { transformContentImages } from '@/lib/images/transform-html'
import { getQueryClient, trpc } from '@/lib/trpc/server'
import { cn } from '@/lib/utils'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL

export default async function BlogDetailPage({
  params
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const queryClient = getQueryClient()

  const blog = await queryClient.query(trpc.blog.byId.queryOptions({ id }))

  if (!blog || !blog.published) {
    notFound()
  }

  const storedContent = blog.highlightedContent || blog.content
  // Extract the outline on the server so the TOC renders during SSR.
  const tocItems = extractToc(storedContent)
  const content = wrapPostTables(transformContentImages(storedContent))
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <div className="frontend-page container mx-auto pb-8 lg:pt-24">
        <div
          className={cn(
            'relative grid grid-cols-1 gap-8 xl:items-start',
            tocItems.length > 0 && 'xl:grid-cols-[minmax(0,1fr)_16rem]'
          )}
        >
          <article className="mx-auto w-full max-w-4xl min-w-0">
            {blog.coverImage && (
              <div className="relative mb-8 aspect-video w-full overflow-hidden rounded-lg shadow-lg">
                <LazyLoadImage
                  src={blog.coverImage}
                  alt={blog.title}
                  priority
                  sizes="(min-width: 896px) 896px, 100vw"
                />
              </div>
            )}
            <h1 className="mb-6 text-4xl font-bold tracking-tight md:text-5xl">
              {blog.title}
            </h1>

            <div className="border-border mb-8 border-y py-4">
              <div className="text-muted-foreground flex flex-wrap items-center gap-4 text-sm">
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4" />
                  <time>
                    {new Date(blog.createdAt).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric'
                    })}
                  </time>
                </div>

                {new Date(blog.updatedAt).getTime() !==
                  new Date(blog.createdAt).getTime() && (
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4" />
                    <time>
                      Updated{' '}
                      {new Date(blog.updatedAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric'
                      })}
                    </time>
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <Eye className="h-4 w-4" />
                  <span>{blog.pv.toLocaleString()} views</span>
                </div>

                {blog.tags && blog.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {blog.tags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}

                <div className="ml-auto">
                  <PostActions
                    blogId={blog.id}
                    initialLikes={blog.like}
                    title={blog.title}
                    url={`${APP_URL}/post/${blog.id}`}
                  />
                </div>
              </div>
            </div>

            <div className="border-primary/50 bg-muted/30 mb-6 rounded-r-lg border-l-4 p-4">
              <p className="text-muted-foreground text-lg leading-relaxed italic">
                {blog.summary}
              </p>
            </div>

            <div
              id="blog-content"
              className="blog-content"
              dangerouslySetInnerHTML={{ __html: content }}
            />
            <BlogContentImages containerId="blog-content" />

            <Suspense fallback={<AdjacentNavSkeleton />}>
              <AdjacentPosts id={blog.id} />
            </Suspense>

            <BlogComments
              identifier={blog.id}
              title={blog.title}
              url={`${APP_URL}/post/${blog.id}`}
            />
          </article>

          <BlogToc items={tocItems} />
        </div>
      </div>
    </HydrationBoundary>
  )
}

async function AdjacentPosts({ id }: { id: string }) {
  const queryClient = getQueryClient()
  const { prev, next } = await queryClient.query(
    trpc.blog.adjacent.queryOptions({ id })
  )
  return <BlogAdjacentNav prev={prev} next={next} />
}

function AdjacentNavSkeleton() {
  return (
    <nav
      aria-label="More posts"
      aria-busy="true"
      className="my-10 grid grid-cols-1 gap-4 border-y py-6 sm:grid-cols-2"
    >
      {[0, 1].map((item) => (
        <div
          key={item}
          className="flex items-center gap-4 rounded-xl border p-4"
        >
          <Skeleton className="aspect-video w-24 shrink-0 rounded-lg sm:w-28" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-4 w-full" />
          </div>
        </div>
      ))}
    </nav>
  )
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const queryClient = getQueryClient()

  const blog = await queryClient.query(trpc.blog.byId.queryOptions({ id }))

  if (!blog) {
    return {
      title: 'Blog not found'
    }
  }

  const postUrl = `${APP_URL}/post/${blog.id}`

  return {
    title: blog.title,
    description: blog.summary,
    alternates: {
      types: {
        'text/markdown': `${postUrl}.md`
      }
    },
    openGraph: {
      title: blog.title,
      description: blog.summary ?? undefined,
      url: postUrl,
      images: blog.coverImage ? [{ url: blog.coverImage }] : []
    },
    twitter: {
      card: 'summary_large_image',
      site: '@YanceyOfficial',
      creator: '@YanceyOfficial',
      title: blog.title,
      description: blog.summary ?? undefined,
      images: blog.coverImage ? [blog.coverImage] : []
    }
  }
}
