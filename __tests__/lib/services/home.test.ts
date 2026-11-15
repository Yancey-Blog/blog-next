import { PgDialect } from 'drizzle-orm/pg-core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const execute = vi.hoisted(() => vi.fn())
vi.mock('@/lib/db', () => ({ db: { execute } }))

import { getHomeData } from '@/lib/services/home.service'

beforeEach(() => {
  execute.mockReset()
})

describe('public homepage data', () => {
  it('returns public summaries, settings and dates from one database snapshot', async () => {
    execute.mockResolvedValue([
      {
        total: '67',
        posts: [
          {
            id: 'public',
            title: 'Published',
            summary: 'Summary',
            coverImage: 'cover.jpg',
            tags: [],
            pv: 2,
            like: 1,
            createdAt: 1700000000123
          }
        ],
        heroImage: 'https://static.yancey.app/hero.jpg',
        projects: JSON.stringify([
          {
            name: 'Project',
            logo: 'logo.png',
            link: 'https://example.com',
            description: 'Description'
          }
        ])
      }
    ])
    const home = await getHomeData()
    expect(home.totalArticles).toBe(67)
    expect(home.posts[0].createdAt.toISOString()).toBe(
      '2023-11-14T22:13:20.123Z'
    )
    expect(home.heroImage).toBe('https://static.yancey.app/hero.jpg')
    expect(home.projects).toHaveLength(1)
    expect(execute).toHaveBeenCalledTimes(1)
    const query = new PgDialect().sqlToQuery(execute.mock.calls[0][0])
    expect(query.sql).toMatch(/where "blogs"\."published" = true/)
    expect(query.sql).not.toMatch(
      /"(?:content|content_blocks|highlighted_content|author_id)"/
    )
    expect(query.params).toEqual([7, 'hero_image', 'open_source_projects'])
  })

  it('handles an empty blog and malformed optional settings', async () => {
    execute.mockResolvedValue([
      { total: '0', posts: [], heroImage: null, projects: '{broken' }
    ])
    expect(await getHomeData()).toEqual({
      totalArticles: 0,
      posts: [],
      heroImage: null,
      projects: []
    })
  })

  it('supports JSON quoted image settings and rejects malformed project entries', async () => {
    execute.mockResolvedValue([
      {
        total: 0,
        posts: [],
        heroImage: '"https://static.yancey.app/image.jpg"',
        projects: '[null, {}, "invalid"]'
      }
    ])
    const home = await getHomeData()
    expect(home.heroImage).toBe('https://static.yancey.app/image.jpg')
    expect(home.projects).toEqual([])
  })
})
