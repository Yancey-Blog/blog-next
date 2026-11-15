import { beforeEach, describe, expect, it, vi } from 'vitest'

const fixture = vi.hoisted(() => ({
  items: [{ id: 'published-post', title: 'A published post' }],
  total: '1000',
  filters: [] as unknown[]
}))

vi.mock('@/lib/db', () => ({
  db: {
    select: (fields: Record<string, unknown>) => ({
      from: () => ({
        where: (filter: unknown) => {
          fixture.filters.push(filter)
          if ('count' in fields)
            return Promise.resolve([{ count: fixture.total }])
          return {
            orderBy: () => ({
              limit: () => ({ offset: () => Promise.resolve(fixture.items) })
            })
          }
        }
      })
    })
  }
}))

import { BlogService } from '@/lib/services/blog.service'

beforeEach(() => {
  fixture.filters = []
})

describe('blog list pagination', () => {
  it('uses the aggregate total rather than the number of returned count rows', async () => {
    const result = await BlogService.getBlogs({
      page: 2,
      pageSize: 7,
      published: true
    })
    expect(result.data).toEqual(fixture.items)
    expect(result.pagination).toEqual({
      page: 2,
      pageSize: 7,
      total: 1000,
      totalPages: 143
    })
    // The list and total must apply the same published/search conditions.
    expect(fixture.filters[0]).toBeDefined()
    expect(fixture.filters[1]).toBe(fixture.filters[0])
  })
})
