import * as cheerio from 'cheerio'
import { createHighlighter } from 'shiki'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'

let highlighter: Awaited<ReturnType<typeof createHighlighter>> | null = null

export async function getShiki() {
  if (!highlighter) {
    highlighter = await createHighlighter({
      engine: createJavaScriptRegexEngine(),
      themes: ['houston'],
      langs: [
        'html',
        'xml',
        'css',
        'javascript',
        'typescript',
        'python',
        'java',
        'c',
        'cpp',
        'csharp',
        'php',
        'ruby',
        'go',
        'rust',
        'sql',
        'bash',
        'json',
        'yaml',
        'markdown',
        'graphql',
        'tsx',
        'jsx',
        'scss'
      ]
    })
  }

  return highlighter
}

export async function highlightHtml(html: string) {
  const $ = cheerio.load(html, null, false)
  const shiki = await getShiki()

  const loadedLangs = shiki.getLoadedLanguages()

  // Inject id attributes into h2/h3 for TOC. Keep any Unicode letter/number
  // (so CJK and other non-Latin headings survive), and fall back to a
  // positional id when a heading is punctuation-only and would slugify to "".
  const usedIds = new Set<string>()
  let headingIndex = 0

  $('h2, h3').each((_, el) => {
    const $el = $(el)
    const existingId = $el.attr('id')

    if (existingId) {
      usedIds.add(existingId)
      return
    }

    let id = $el
      .text()
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')

    if (!id) {
      id = `heading-${headingIndex}`
    }

    let uniqueId = id
    let suffix = 1
    while (usedIds.has(uniqueId)) {
      uniqueId = `${id}-${suffix++}`
    }

    usedIds.add(uniqueId)
    headingIndex++
    $el.attr('id', uniqueId)
  })

  // Process all pre tags with language- class
  // Support both formats:
  // 1. <pre class="language-*"><code>...</code></pre>
  // 2. <pre><code class="language-*">...</code></pre> (TinyMCE / BlockNote format)
  const preElements = $(
    'pre[class*="language-"], pre:has(code[class*="language-"])'
  )

  preElements.each((_, pre) => {
    const $pre = $(pre)
    const $code = $pre.find('code')

    // Check for language class on pre tag first, then on code tag (TinyMCE / BlockNote format)
    const preClass = $pre.attr('class') || ''
    const codeClass = $code.attr('class') || ''
    const className = preClass || codeClass

    const langMatch = className.match(/language-(\w+)/)
    if (!langMatch) return

    let lang = langMatch[1]
    const code = $code.length > 0 ? $code.text() : $pre.text()

    // Map common language aliases
    const langMap: Record<string, string> = {
      markup: 'html',
      js: 'javascript',
      ts: 'typescript',
      go: 'go',
      rs: 'rust',
      py: 'python',
      rb: 'ruby',
      sh: 'bash',
      shell: 'bash',
      yml: 'yaml'
    }

    lang = langMap[lang] || lang

    if (!loadedLangs.includes(lang)) return

    try {
      const highlighted = shiki.codeToHtml(code, {
        lang: lang,
        themes: {
          light: 'houston',
          dark: 'houston'
        }
      })

      $(pre).replaceWith(highlighted)
    } catch {
      // Keep original if highlighting fails
    }
  })

  return $.html()
}
