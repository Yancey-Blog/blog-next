import * as cheerio from 'cheerio'

export function wrapPostTables(html: string): string {
  if (!/<table[\s>]/i.test(html)) return html

  const $ = cheerio.load(html, null, false)
  let changed = false

  $('table').each((_, table) => {
    if ($(table).parent().hasClass('blog-table-scroll')) return

    // Keep native table layout and semantics inside the scroll container.
    $(table).wrap(
      '<div class="blog-table-scroll" tabindex="0" role="group" aria-label="Article table"></div>'
    )
    changed = true
  })

  return changed ? $.html() : html
}
