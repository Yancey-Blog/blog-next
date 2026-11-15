# Homepage loading

The public homepage reads published posts and its two public settings through
`getHomeData`, without constructing a session-aware tRPC context. Its document and RSC response may be
reused by Workers Cache for 60 seconds. Homepage settings, article summaries and
counts can consequently take up to a minute to update. Admin routes and API
authentication keep their existing access checks.

The hero's heading, copy and final statistics are server-rendered and visible
before hydration. The hero picture has a responsive AVIF preload, eager loading
and high fetch priority; the featured article below the fold uses native lazy
loading. The image CDN connection starts early, while the unused monospace font
preload and early analytics requests are deferred.

Algolia and InstantSearch load when search is opened, with optional warming on
pointer hover or keyboard focus. The trigger and Command/Ctrl-K shortcut remain
in the initial bundle. The loading state can be cancelled; import failures show
a retry message. Closing restores focus, and navigation unmounts the dialog and
releases its scroll lock.

The homepage uses one read-only SQL statement for seven published summaries,
the published count, hero image and open source projects. All three sections
share that result through request-scoped `React.cache`. Article bodies, drafts,
author identities and unrelated settings are excluded. Numeric epoch dates are
converted to `Date` objects before rendering, preserving the existing interface.

Other list totals use SQL `count(*)` rather than retrieving every matching ID.
Syntax highlighting is imported on write operations instead of while reading summaries.

## Measurement

HTTP checks from the same machine on 2026-11-15:

| Measure                                            | Before                       | After                                                   |
| -------------------------------------------------- | ---------------------------- | ------------------------------------------------------- |
| CDN behavior                                       | BYPASS                       | MISS followed by HIT                                    |
| First byte                                         | 3.81 s (one uncached sample) | 0.127–0.248 s (four HIT samples across two deployments) |
| Cold cache first byte                              | Not separately classified    | 4.21–5.65 s (two MISS samples)                          |
| JS linked/preloaded by homepage HTML, uncompressed | 1,099,949 bytes              | 878,420 bytes                                           |
| JS files linked/preloaded                          | 46                           | 44                                                      |

These are HTTP/resource measurements, not Lighthouse scores or real-user LCP/INP
measurements. Cold requests still need Worker startup and database reads. Browser
cache, location, network and device performance affect results. Check response
cache headers separately from visual metrics when evaluating future changes.

## Database round trips and Placement experiment

The Supabase database is in AWS `us-east-1`. An experiment temporarily specified
`placement: { region: 'aws:us-east-1' }` in `cloudflare.config.ts`, using Placement
Hints rather than waiting for Smart Placement to learn from traffic. The setting
was removed after the cache-hit regression described below. Workers Cache and
Hyperdrive connection pooling stay enabled; Hyperdrive query caching remains
disabled. The page cache lifetime remains 60 seconds.

Sequential measurements from the same machine on 2026-11-15 used five distinct
URLs per phase. Every response reported `CF-Cache-Status: MISS`, returned 200 and
contained no streamed rendering errors:

| Phase                                         | Median first byte | Range         |
| --------------------------------------------- | ----------------- | ------------- |
| Four homepage queries, default placement      | 2.630 s           | 1.902–4.080 s |
| One homepage query, default placement         | 2.061 s           | 1.092–3.459 s |
| One homepage query, `aws:us-east-1` placement | 1.418 s           | 0.991–1.700 s |

These small sequential samples suggest a cache-miss improvement, not a controlled
global benchmark. They do not empty Hyperdrive's connection pool or the database's
own caches. However, with Placement enabled, two normal homepage cache HITs took
1.109 s and 1.079 s to first byte, substantially slower than the previous
0.127–0.248 s. The default gateway executes before vinext's named cache entrypoint,
so placing that gateway near the database also adds cross-region latency to hits.
The placement experiment was therefore reverted; the single-query change stays.
After the revert, the Cloudflare API confirmed empty placement settings. Three
normal cache HITs on 2026-11-16 returned first bytes in 121, 109 and 111 ms; the
preceding MISS took 3.047 s. This restores fast cached visits while retaining the
reduced number of database round trips.
Cloudflare's Placement documentation also says named entrypoints are not directly
placed. A future experiment should isolate database work behind a separate placed
Worker while retaining the gateway at the edge, and measure both HITs and MISSes.

Official reference: https://developers.cloudflare.com/workers/configuration/placement/

## Loading boundaries

`app/(frontend)/post/(list)/` owns the `/post` page and list loading skeleton.
`post/[id]/loading.tsx` owns article detail loading. A loading file directly in
`post/` would wrap both routes, causing the list skeleton to appear during detail
prefetch/navigation. The route group separates the boundaries without changing
URLs or adding another root layout.

Check the actual loading-shell RSC responses against a running deployment:

```sh
node scripts/check-loading-shells.mjs https://www.yanceyleo.com POST_ID
```
