// @vitest-environment jsdom

import { act, type ComponentProps } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const fixture = vi.hoisted(() => ({
  params: new URLSearchParams(),
  replace: vi.fn(),
  queryOptions: vi.fn((input: Record<string, unknown>) => input),
  total: 73
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/admin/blog-management',
  useSearchParams: () => fixture.params,
  useRouter: () => ({ replace: fixture.replace })
}))
vi.mock('next/link', () => ({
  default: (props: ComponentProps<'a'>) => <a {...props} />
}))
vi.mock('@/lib/trpc/client', () => ({
  useTRPC: () => ({
    blog: { listAdmin: { queryOptions: fixture.queryOptions } }
  })
}))
vi.mock('@tanstack/react-query', () => ({
  keepPreviousData: (data: unknown) => data,
  useQuery: ({ page, pageSize }: { page: number; pageSize: number }) => ({
    isLoading: false,
    isFetching: false,
    data: {
      data: Array.from(
        { length: Math.min(pageSize, fixture.total) },
        (_, i) => ({
          id: `post-${(page - 1) * pageSize + i + 1}`,
          title: `Post ${(page - 1) * pageSize + i + 1}`,
          published: true,
          createdAt: '2026-01-01',
          updatedAt: '2026-01-02'
        })
      ),
      pagination: {
        page,
        pageSize,
        total: fixture.total,
        totalPages: Math.ceil(fixture.total / pageSize)
      }
    }
  })
}))
vi.mock('@/components/delete-blog-dialog', () => ({
  DeleteBlogDialog: () => null
}))

import BlogManagementPage from '@/app/(cms)/admin/blog-management/page'

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  fixture.params = new URLSearchParams()
  fixture.total = 73
  fixture.replace.mockClear()
  fixture.queryOptions.mockClear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function navigate(query: string, remount = false) {
  fixture.params = new URLSearchParams(query)
  await act(async () =>
    root.render(<BlogManagementPage key={remount ? query : 'page'} />)
  )
}

async function typeSearch(value: string) {
  const input = host.querySelector('input')!
  await act(async () => {
    // Bypass React's value tracker so this behaves like browser input.
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    )!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function nextUrl() {
  return host
    .querySelector('a[aria-label="Go to next page"]')!
    .getAttribute('href')!
}

function replacedParams() {
  return new URL(fixture.replace.mock.lastCall![0], 'https://example.com')
    .searchParams
}

describe('blog management pagination', () => {
  it('keeps the next page after navigation remounts the page, including refreshes', async () => {
    await navigate('')
    expect(nextUrl()).toBe('/admin/blog-management?page=2')
    await navigate(nextUrl().split('?')[1], true)
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    expect(fixture.replace).not.toHaveBeenCalled()
    expect(host.querySelector('[aria-current="page"]')?.textContent).toBe('2')
    expect(host.querySelector('tbody')?.textContent).toContain('Post 11')
    expect(fixture.queryOptions).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, pageSize: 10 })
    )
  })

  it('preserves all URL filters in pagination links and restores them on Back/Forward', async () => {
    await navigate('page=2&pageSize=20&search=Electron&status=draft')
    const next = new URL(nextUrl(), 'https://example.com').searchParams
    expect(Object.fromEntries(next)).toEqual({
      page: '3',
      pageSize: '20',
      search: 'Electron',
      status: 'draft'
    })
    await navigate('page=3&pageSize=10&search=Tailscale&status=published')
    expect(host.querySelector('input')?.value).toBe('Tailscale')
    expect(host.querySelector('select')?.value).toBe('10')
    expect(
      host.querySelector('[role="tab"][aria-selected="true"]')?.textContent
    ).toBe('Published')
    await navigate('page=2&pageSize=20&search=Electron&status=draft')
    expect(host.querySelector('input')?.value).toBe('Electron')
    expect(host.querySelector('select')?.value).toBe('20')
    expect(fixture.replace).not.toHaveBeenCalled()
  })

  it('changes page size, resets the page and keeps search and status', async () => {
    await navigate('page=3&search=Electron&status=draft')
    const select = host.querySelector('select')!
    expect(Array.from(select.options, (option) => option.value)).toEqual([
      '10',
      '20',
      '50',
      '100'
    ])
    expect(host.querySelector('label')?.htmlFor).toBe(select.id)
    await act(async () => {
      select.value = '20'
      select.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(Object.fromEntries(replacedParams())).toEqual({
      search: 'Electron',
      status: 'draft',
      pageSize: '20'
    })
    await navigate(replacedParams().toString(), true)
    expect(host.querySelectorAll('tbody tr')).toHaveLength(20)
    expect(host.querySelector('[role="status"]')?.textContent).toBe(
      'Showing 1 to 20 of 73 results'
    )
  })

  it('only resets for a committed search edit after the debounce', async () => {
    await navigate('page=2&pageSize=20&status=draft')
    await typeSearch('Electron')
    await act(async () => {
      vi.advanceTimersByTime(499)
    })
    expect(fixture.replace).not.toHaveBeenCalled()
    await act(async () => {
      vi.advanceTimersByTime(1)
    })
    expect(Object.fromEntries(replacedParams())).toEqual({
      pageSize: '20',
      status: 'draft',
      search: 'Electron'
    })
  })

  it('commits a pending search together with a status change', async () => {
    await navigate('page=3&pageSize=20')
    await typeSearch('Electron')
    const draft = Array.from(
      host.querySelectorAll<HTMLButtonElement>('[role="tab"]')
    ).find((tab) => tab.textContent === 'Draft')!
    await act(async () => draft.click())
    expect(Object.fromEntries(replacedParams())).toEqual({
      pageSize: '20',
      search: 'Electron',
      status: 'draft'
    })
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    expect(fixture.replace).toHaveBeenCalledTimes(1)
  })

  it('cancels pending search when navigating instead of sending the browser back', async () => {
    await navigate('page=2')
    await typeSearch('unfinished')
    await navigate('page=3')
    await act(async () => {
      vi.advanceTimersByTime(1000)
    })
    expect(fixture.replace).not.toHaveBeenCalled()
    expect(host.querySelector('[aria-current="page"]')?.textContent).toBe('3')
    expect(host.querySelector('input')?.value).toBe('')
  })

  it.each([0, 3])(
    'keeps page size available with %i results',
    async (total) => {
      fixture.total = total
      await navigate('pageSize=20')
      expect(host.querySelector('select')?.value).toBe('20')
      expect(host.querySelector('nav[aria-label="pagination"]')).toBeNull()
      expect(host.querySelector('[role="status"]')?.textContent).toBe(
        `Showing ${total ? 1 : 0} to ${total} of ${total} results`
      )
    }
  )

  it.each(['page=-2&pageSize=101', 'page=1.5&pageSize=NaN'])(
    'uses safe defaults for invalid query parameters: %s',
    async (query) => {
      await navigate(query)
      expect(fixture.queryOptions).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, pageSize: 10 })
      )
    }
  )
})
