import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { NOT_CRAWLED, pageHtml, seoFiles } from '../scripts/seo-pages.ts'
import { canonicalUrl, itemMeta, PAGES } from '../src/lib/seo.ts'

const shell = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const catalog = JSON.parse(readFileSync(new URL('../public/data/items.json', import.meta.url), 'utf8')) as { items: { id: string; name: string }[] }
const files = seoFiles(shell, catalog.items)
const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')) as { rewrites: { source: string; destination: string }[] }

/** Vercel's path-to-regexp source as a RegExp, for the simple forms vercel.json uses. */
const pattern = (source: string) => new RegExp(`^${source.replace(/:(\w+)\(([^)]+)\)/g, '($2)')}$`)
const rewrite = (path: string) => {
  const rule = vercel.rewrites.find(({ source }) => pattern(source).test(path))
  if (!rule) return path
  const match = path.match(pattern(rule.source))!
  let index = 1
  return rule.destination.replace(/:(\w+)/g, () => match[index++]!)
}

describe('search-engine files', () => {
  it('gives every guide page its own title, description and canonical address', () => {
    const rose = files.get('item/rose.html')!
    const { title, description } = itemMeta('Rose')
    expect(rose).toContain(`<title>${title} · Block by Cube</title>`)
    expect(rose).toContain(`content="${description}"`)
    expect(rose).toContain('<link rel="canonical" href="https://www.blockbycube.com/item/rose" />')
    expect(rose).toContain('<meta property="og:url" content="https://www.blockbycube.com/item/rose" />')
    expect(rose).not.toContain('noindex')
    // Still the same app: only the head changes.
    expect(rose.replace(/<head>[\s\S]*<\/head>/, '')).toBe(shell.replace(/<head>[\s\S]*<\/head>/, ''))
    expect([...files.keys()].filter((file) => file.startsWith('item/'))).toHaveLength(catalog.items.length)
  })

  it('escapes names, and refuses a shell it no longer recognises', () => {
    const page = pageHtml(shell, { title: 'Fish & "Chips" <b>', description: 'a < b' }, '/item/x')
    expect(page).toContain('<title>Fish &amp; &quot;Chips&quot; &lt;b&gt; · Block by Cube</title>')
    expect(page).toContain('content="a &lt; b"')
    expect(() => pageHtml('<html></html>', itemMeta('Rose'), '/')).toThrow('no longer matches')
  })

  it('lists the public pages and every guide in the sitemap, and nothing private', () => {
    const sitemap = files.get('sitemap.xml')!
    const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
    expect(urls).toHaveLength(Object.keys(PAGES).length + catalog.items.length)
    expect(urls).toContain('https://www.blockbycube.com/')
    expect(urls).toContain('https://www.blockbycube.com/item/rose')
    expect(urls.every((url) => url!.startsWith('https://www.blockbycube.com/'))).toBe(true)
    expect(urls.some((url) => /account|library|community|skin\/guide/.test(url!))).toBe(false)
  })

  it('keeps crawlers out of the API and personal pages, and points them to the sitemap', () => {
    const robots = files.get('robots.txt')!
    for (const path of NOT_CRAWLED) expect(robots).toContain(`Disallow: ${path}\n`)
    expect(robots).toContain('Sitemap: https://www.blockbycube.com/sitemap.xml')
    expect(robots).not.toMatch(/Disallow: \/\n/)
  })

  it('marks the not-found page noindex, without a canonical address', () => {
    const missing = files.get('404.html')!
    expect(missing).toContain('<meta name="robots" content="noindex, follow" />')
    expect(missing).not.toContain('rel="canonical"')
  })

  it('routes each address on Vercel to its file', () => {
    expect(rewrite('/item/rose')).toBe('/item/rose.html')
    expect(rewrite('/privacy')).toBe('/privacy.html')
    expect(rewrite('/account')).toBe('/index.html')
    expect(rewrite('/item/rose/extra')).toBe('/index.html')
    for (const [key, page] of Object.entries(PAGES)) {
      if (page.path === '/') continue
      expect(files.has(`${key}.html`)).toBe(true)
      expect(rewrite(page.path)).toBe(`/${key}.html`)
    }
    // Files with an extension (the sitemap, robots.txt, the 404 page) are never rewritten.
    expect(rewrite('/sitemap.xml')).toBe('/sitemap.xml')
  })

  it('drops trailing slashes from canonical addresses', () => {
    expect(canonicalUrl('/')).toBe('https://www.blockbycube.com/')
    expect(canonicalUrl('/item/rose/')).toBe('https://www.blockbycube.com/item/rose')
  })

  it('shares an absolute preview image, and names the site for Google', () => {
    expect(shell).toContain('<meta property="og:image" content="https://www.blockbycube.com/crafts/showcase.jpg" />')
    const data = JSON.parse(shell.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)![1]!) as Record<string, string>
    expect(data).toMatchObject({ '@type': 'WebSite', name: 'Block by Cube', url: 'https://www.blockbycube.com/' })
  })
})
