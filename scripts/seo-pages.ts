/**
 * Search-engine files written into dist/ after each build (seoPages() in vite.config.ts):
 * - item/<id>.html and <page>.html: copies of index.html whose head already names that page, so
 *   Google and link previews (Discord, iMessage) see the right title without running JavaScript.
 *   vercel.json rewrites /item/:id and the fixed pages to them.
 * - 404.html: the app with a "not found" head; Vercel serves it with status 404 for unknown guides.
 * - sitemap.xml and robots.txt.
 */
import { canonicalUrl, fullTitle, itemMeta, PAGES, type PageMeta } from '../src/lib/seo.ts'

export interface SeoItem { id: string; name: string }

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Pages a search engine shouldn't crawl: the API and pages that only show your own account. */
export const NOT_CRAWLED = ['/api/', '/account', '/library', '/community/new', '/community/moderation']

/** index.html with the page's own title, description and canonical address. */
export function pageHtml(shell: string, meta: PageMeta, path: string | null): string {
  const title = escape(fullTitle(meta.title))
  const description = escape(meta.description)
  const replace = (html: string, pattern: RegExp, value: string) => {
    if (!pattern.test(html)) throw new Error(`index.html no longer matches ${pattern}; update scripts/seo-pages.ts.`)
    return html.replace(pattern, value)
  }
  let html = shell
  html = replace(html, /<title>[^<]*<\/title>/, `<title>${title}</title>`)
  html = replace(html, /(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${description}$2`)
  html = replace(html, /(<meta property="og:title" content=")[^"]*(")/, `$1${title}$2`)
  html = replace(html, /(<meta\s+property="og:description"\s+content=")[^"]*(")/, `$1${description}$2`)
  const extra = path === null
    ? '    <meta name="robots" content="noindex, follow" />\n'
    : `    <link rel="canonical" href="${canonicalUrl(path)}" />\n    <meta property="og:url" content="${canonicalUrl(path)}" />\n`
  return replace(html, /\n\s*<\/head>/, `\n${extra}  </head>`)
}

/** Every file to write, keyed by its path inside dist/. */
export function seoFiles(shell: string, items: SeoItem[]): Map<string, string> {
  const files = new Map<string, string>()
  const urls: string[] = []
  for (const [key, page] of Object.entries(PAGES)) {
    urls.push(canonicalUrl(page.path))
    // The homepage is index.html itself; Vercel serves it before any rewrite.
    if (page.path !== '/') files.set(`${key}.html`, pageHtml(shell, page, page.path))
  }
  for (const item of items) {
    if (!/^[a-z0-9_]+$/.test(item.id)) throw new Error(`Unexpected item id "${item.id}" for a file name.`)
    const path = `/item/${item.id}`
    files.set(`item/${item.id}.html`, pageHtml(shell, itemMeta(item.name), path))
    urls.push(canonicalUrl(path))
  }
  files.set('404.html', pageHtml(shell, { title: 'Page not found', description: 'This page doesn’t exist. Browse the catalog to find a build guide.' }, null))
  files.set('sitemap.xml', [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((url) => `  <url><loc>${escape(url)}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n'))
  files.set('robots.txt', [
    'User-agent: *',
    ...NOT_CRAWLED.map((path) => `Disallow: ${path}`),
    '',
    `Sitemap: ${canonicalUrl('/sitemap.xml')}`,
    '',
  ].join('\n'))
  return files
}
