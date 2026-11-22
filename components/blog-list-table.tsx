'use client'

import { Edit, ExternalLink, Search } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'

import type { BlogListItem } from '@/lib/db/schema'

import { DeleteBlogDialog } from './delete-blog-dialog'
import { Pagination } from './pagination'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { NativeSelect, NativeSelectOption } from './ui/native-select'
import { Spinner } from './ui/spinner'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from './ui/table'
import { Tabs, TabsList, TabsTrigger } from './ui/tabs'

interface BlogListTableProps {
  blogs: BlogListItem[]
  pagination?: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
  searchQuery: string
  statusFilter: 'all' | 'published' | 'draft'
  pageSize: number
  onSearchChange: (query: string) => void
  onStatusFilterChange: (filter: 'all' | 'published' | 'draft') => void
  onPageSizeChange: (pageSize: number) => void
  /** True while a new page of results is loading (the old rows stay visible). */
  isFetching?: boolean
}

export function BlogListTable({
  blogs,
  pagination,
  searchQuery,
  statusFilter,
  pageSize,
  onSearchChange,
  onStatusFilterChange,
  onPageSizeChange,
  isFetching
}: BlogListTableProps) {
  // The input keeps its own value: while an IME is composing (e.g. pinyin
  // "zhong'wen" before it becomes "中文"), the raw keystrokes must not be sent
  // as a search query. Only committed text goes to onSearchChange.
  const [inputValue, setInputValue] = useState(searchQuery)
  const isComposingRef = useRef(false)
  const pageSizeId = useId()
  const navigationQuery = useSearchParams().toString()

  useEffect(() => {
    setInputValue(searchQuery)
  }, [searchQuery, navigationQuery])

  const getStatusBadge = (blog: BlogListItem) => {
    if (blog.published) {
      return (
        <Badge className="bg-green-500 hover:bg-green-600">Published</Badge>
      )
    }
    return <Badge variant="secondary">Draft</Badge>
  }

  return (
    <div className="space-y-4">
      {/* Search and Filter Section */}
      <search className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="text-muted-foreground absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
          <Input
            aria-label="Search blog posts"
            placeholder="Search title, summary, tags or content..."
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value)
              if (!isComposingRef.current) {
                onSearchChange(e.target.value)
              }
            }}
            onCompositionStart={() => {
              isComposingRef.current = true
            }}
            onCompositionEnd={(e) => {
              isComposingRef.current = false
              onSearchChange(e.currentTarget.value)
            }}
            className="pr-9 pl-9"
          />
          {isFetching && (
            <Spinner className="text-muted-foreground absolute top-1/2 right-3 -translate-y-1/2" />
          )}
        </div>

        <Tabs
          value={statusFilter}
          onValueChange={(value) => {
            onStatusFilterChange(value as 'all' | 'published' | 'draft')
          }}
        >
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="published">Published</TabsTrigger>
            <TabsTrigger value="draft">Draft</TabsTrigger>
          </TabsList>
        </Tabs>
      </search>

      {/* Table */}
      {blogs.length === 0 ? (
        <div className="rounded-lg border py-12 text-center">
          <p className="text-muted-foreground">
            {searchQuery.trim()
              ? 'No blogs found matching your search'
              : statusFilter !== 'all'
                ? `No ${statusFilter} blogs found`
                : 'No blogs found'}
          </p>
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Updated</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {blogs.map((blog) => (
                <TableRow key={blog.id}>
                  <TableCell className="max-w-xs truncate">
                    {blog.title}
                  </TableCell>
                  <TableCell>{getStatusBadge(blog)}</TableCell>
                  <TableCell>
                    {new Date(blog.createdAt).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric'
                    })}
                  </TableCell>
                  <TableCell>
                    {new Date(blog.updatedAt).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric'
                    })}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {blog.published && (
                        <Link href={`/post/${blog.id}`} target="_blank">
                          <Button variant="outline" size="sm">
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                        </Link>
                      )}
                      <Link href={`/admin/blog-management/edit/${blog.id}`}>
                        <Button variant="secondary" size="sm">
                          <Edit className="h-4 w-4" />
                        </Button>
                      </Link>
                      <DeleteBlogDialog
                        blogId={blog.id}
                        blogTitle={blog.title}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Keep the page size control available even with no results or one page. */}
      {pagination && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Results count */}
          <p
            className="text-muted-foreground text-sm whitespace-nowrap"
            role="status"
          >
            Showing{' '}
            {blogs.length === 0
              ? 0
              : (pagination.page - 1) * pagination.pageSize + 1}{' '}
            to{' '}
            {Math.min(pagination.page * pagination.pageSize, pagination.total)}{' '}
            of {pagination.total} result
            {pagination.total !== 1 ? 's' : ''}
          </p>
          <div className="flex items-center gap-2">
            <Label htmlFor={pageSizeId}>Rows per page</Label>
            <NativeSelect
              id={pageSizeId}
              name="pageSize"
              value={pageSize}
              onChange={(event) => onPageSizeChange(Number(event.target.value))}
            >
              {Array.from(new Set([10, 20, 50, 100, pageSize]))
                .sort((a, b) => a - b)
                .map((size) => (
                  <NativeSelectOption key={size} value={size}>
                    {size}
                  </NativeSelectOption>
                ))}
            </NativeSelect>
          </div>
          <div className="w-full overflow-x-auto sm:w-auto">
            <Pagination
              currentPage={pagination.page}
              totalPages={pagination.totalPages}
              useUrlQuery
            />
          </div>
        </div>
      )}
    </div>
  )
}
