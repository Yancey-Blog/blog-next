import { sql } from 'drizzle-orm'

import { db } from '@/lib/db'
import { blogs, settings } from '@/lib/db/schema'

import type { OpenSourceProject } from './settings.service'

interface HomePost {
  id: string
  title: string
  summary: string
  coverImage: string
  tags: string[]
  pv: number
  like: number
  createdAt: number
}

type HomeRow = {
  total: number | string
  posts: HomePost[]
  heroImage: string | null
  projects: string | null
}

function parseSetting(value: string | null): unknown {
  if (value === null) return null
  try {
    return JSON.parse(value)
  } catch {
    // SettingsService stores plain string settings without JSON quoting.
    return value
  }
}

function isProject(value: unknown): value is OpenSourceProject {
  return (
    value !== null &&
    typeof value === 'object' &&
    ['name', 'logo', 'link', 'description'].every(
      (key) => typeof Reflect.get(value, key) === 'string'
    )
  )
}

/** One database round trip and one consistent snapshot for the public homepage. */
export async function getHomeData() {
  const [row] = await db.execute<HomeRow>(sql`
    with published_posts as (
      select
        ${blogs.id} as id, ${blogs.title} as title,
        ${blogs.summary} as summary, ${blogs.coverImage} as "coverImage",
        ${blogs.tags} as tags, ${blogs.pv} as pv, ${blogs.like} as "like",
        extract(epoch from ${blogs.createdAt}) * 1000 as "createdAt"
      from ${blogs}
      where ${blogs.published} = true
    ), latest_posts as (
      select * from published_posts
      order by "createdAt" desc, id desc
      limit ${7}
    )
    select
      (select count(*) from published_posts) as total,
      coalesce(
        (select json_agg(latest_posts order by "createdAt" desc, id desc) from latest_posts),
        '[]'::json
      ) as posts,
      (select ${settings.value} from ${settings} where ${settings.key} = ${'hero_image'}) as "heroImage",
      (select ${settings.value} from ${settings} where ${settings.key} = ${'open_source_projects'}) as projects
  `)

  const heroImage = parseSetting(row.heroImage)
  const projects = parseSetting(row.projects)
  return {
    totalArticles: Number(row.total),
    posts: row.posts.map((post) => ({
      ...post,
      createdAt: new Date(Number(post.createdAt))
    })),
    heroImage: typeof heroImage === 'string' ? heroImage : null,
    projects: Array.isArray(projects) ? projects.filter(isProject) : []
  }
}
