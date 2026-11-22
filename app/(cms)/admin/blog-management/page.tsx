'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { BlogListTable } from '@/components/blog-list-table'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useTRPC } from '@/lib/trpc/client'

type StatusFilter = 'all' | 'published' | 'draft'

export default function BlogManagementPage() {
  const trpc = useTRPC()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  // Read values directly from URL (single source of truth)
  const requestedPage = Number(searchParams.get('page'))
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1
  const requestedPageSize = Number(searchParams.get('pageSize'))
  const pageSize =
    Number.isInteger(requestedPageSize) &&
    requestedPageSize > 0 &&
    requestedPageSize <= 100
      ? requestedPageSize
      : 10
  const searchQuery = searchParams.get('search') || ''
  const requestedStatus = searchParams.get('status')
  const statusFilter: StatusFilter =
    requestedStatus === 'published' || requestedStatus === 'draft'
      ? requestedStatus
      : 'all'
  const queryString = searchParams.toString()
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  )
  const pendingSearch = useRef<string | undefined>(undefined)

  // Navigation (including Back/Forward) cancels an unfinished search. Mounting
  // must never rewrite the URL: pagination links can remount this page.
  useEffect(() => {
    pendingSearch.current = undefined
    return () => clearTimeout(searchTimer.current)
  }, [queryString])

  function updateFilters(changes: Record<string, string>) {
    clearTimeout(searchTimer.current)
    const params = new URLSearchParams(queryString)
    if (pendingSearch.current !== undefined) {
      changes = { search: pendingSearch.current, ...changes }
    }
    for (const [key, value] of Object.entries(changes)) {
      if (value) params.set(key, value)
      else params.delete(key)
    }
    if (params.toString() === queryString) return

    // Only user edits reset pagination, never mounting or following a page link.
    params.delete('page')
    const query = params.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  function handleSearchChange(query: string) {
    pendingSearch.current = query.trim()
    clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(() => {
      updateFilters({ search: query.trim() })
    }, 500)
  }

  const { data, isLoading, isFetching } = useQuery({
    ...trpc.blog.listAdmin.queryOptions({
      page,
      pageSize,
      search: searchQuery.trim() || undefined,
      published:
        statusFilter === 'all'
          ? undefined
          : statusFilter === 'published'
            ? true
            : false
    }),
    // Keep showing the current rows while a new search loads, so the table
    // (and the focused search box) doesn't get swapped out for the skeleton.
    placeholderData: keepPreviousData
  })

  const blogs = data?.data || []
  const pagination = data?.pagination

  if (isLoading) {
    return (
      <div className="container mx-auto">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <Skeleton className="mb-2 h-9 w-48" />
            <Skeleton className="h-4 w-64" />
          </div>
          <Skeleton className="h-10 w-32" />
        </div>

        <div className="space-y-4">
          {/* Search and filter skeleton */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <Skeleton className="h-10 w-full max-w-sm" />
            <Skeleton className="h-10 w-64" />
          </div>

          {/* Table skeleton */}
          <div className="rounded-md border">
            <div className="space-y-3 p-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex items-center gap-4">
                  <Skeleton className="h-4 flex-1" />
                  <Skeleton className="h-6 w-20" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-24" />
                  <div className="flex gap-2">
                    <Skeleton className="h-8 w-8" />
                    <Skeleton className="h-8 w-8" />
                    <Skeleton className="h-8 w-8" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Blog Management</h1>
          <p className="text-muted-foreground mt-2">
            Manage all your blog posts
          </p>
        </div>
        <Link href="/admin/blog-management/create">
          <Button>Create Blog</Button>
        </Link>
      </div>

      <BlogListTable
        blogs={blogs}
        pagination={pagination}
        searchQuery={searchQuery}
        statusFilter={statusFilter}
        pageSize={pageSize}
        onSearchChange={handleSearchChange}
        onStatusFilterChange={(filter) =>
          updateFilters({ status: filter === 'all' ? '' : filter })
        }
        onPageSizeChange={(size) => updateFilters({ pageSize: String(size) })}
        isFetching={isFetching}
      />
    </div>
  )
}
