import { SITE } from './site'
import { canonicalUrl, fullTitle } from './seo'

function setMetaContent(selector: string, attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(selector)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = content
}

/**
 * Updates the tab title, the description/social tags and the canonical address for the current page.
 * A page that shouldn't appear in search (noIndex) gets no canonical address.
 */
export function setPageMeta(title?: string, description: string = SITE.description, noIndex = false): void {
  const heading = fullTitle(title)
  document.title = heading
  setMetaContent('meta[name="description"]', 'name', 'description', description)
  setMetaContent('meta[property="og:title"]', 'property', 'og:title', heading)
  setMetaContent('meta[property="og:description"]', 'property', 'og:description', description)
  setMetaContent('meta[name="twitter:title"]', 'name', 'twitter:title', heading)
  setMetaContent('meta[name="twitter:description"]', 'name', 'twitter:description', description)
  setMetaContent('meta[name="robots"]', 'name', 'robots', noIndex ? 'noindex, follow' : 'index, follow')
  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (noIndex) {
    canonical?.remove()
    document.head.querySelector('meta[property="og:url"]')?.remove()
    return
  }
  const url = canonicalUrl(location.pathname)
  if (!canonical) {
    canonical = document.createElement('link')
    canonical.rel = 'canonical'
    document.head.appendChild(canonical)
  }
  canonical.href = url
  setMetaContent('meta[property="og:url"]', 'property', 'og:url', url)
}
