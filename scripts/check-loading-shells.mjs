import assert from 'node:assert/strict'

const [origin, postId] = process.argv.slice(2)
assert(
  origin && postId,
  'Usage: node scripts/check-loading-shells.mjs ORIGIN POST_ID'
)

const cases = [
  { path: '/post', expected: 'Loading articles', excluded: 'Loading article' },
  {
    path: `/post/${encodeURIComponent(postId)}`,
    expected: 'Loading article',
    excluded: 'Loading articles'
  }
]

for (const { path, expected, excluded } of cases) {
  const url = new URL(path, origin)
  url.searchParams.set('_rsc', 'loading-shell-regression')
  const response = await fetch(url, {
    headers: {
      RSC: '1',
      'Next-Router-Prefetch': '1',
      'Next-Router-Segment-Prefetch': '1',
      'X-Vinext-Rsc-Render-Mode': 'prefetch-loading-shell'
    }
  })
  assert.equal(response.status, 200, `${path}: HTTP status`)
  assert.match(response.headers.get('content-type') ?? '', /text\/x-component/)
  const payload = await response.text()
  assert(
    payload.includes(`"aria-label":"${expected}"`),
    `${path}: missing destination skeleton`
  )
  assert(
    !payload.includes(`"aria-label":"${excluded}"`),
    `${path}: another route's skeleton leaked into this shell`
  )
  console.log(`${path}: only ${expected}`)
}
