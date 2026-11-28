/**
 * What search engines and link previews see for each page. Used in the browser (router and guide
 * pages) and at build time (vite.config.ts writes a static head per guide, the sitemap and robots.txt),
 * so the HTML Google first fetches matches the page the app shows.
 */
// No runtime imports: build scripts load this file directly. site.ts reads the name and address from here.

export const SITE_NAME = 'Block by Cube'
/** The address search engines list. blockbycube.com redirects here (Vercel domain settings). */
export const SITE_URL = 'https://www.blockbycube.com'

export interface PageMeta { title: string; description: string }

/** Public pages with fixed text. Each also gets a static HTML file and a sitemap entry. */
export const PAGES = {
  catalog: {
    path: '/',
    title: 'Minecraft items, blocks and skins in real cubes',
    description: 'Pick any Minecraft item, block, flower or skin and get a paint list plus step-by-step building instructions.',
  },
  skin: {
    path: '/skin',
    title: 'Build a player skin',
    description: 'Look up a Minecraft player or upload a skin and build the character out of real cubes, step by step.',
  },
  support: {
    path: '/support',
    title: 'Support the site',
    description: `${SITE_NAME} is free and ad-free. If it helped you build something, you can chip in through Ko-fi or PayPal.`,
  },
  privacy: {
    path: '/privacy',
    title: 'Privacy & cookies',
    description: 'How local build data, automatic page-visit counting, skin lookups and support payments work, and how to manage your privacy.',
  },
  terms: {
    path: '/terms',
    title: 'Terms of use',
    description: `The plain-language terms for using ${SITE_NAME}, including safety notes and Minecraft trademark information.`,
  },
} satisfies Record<string, PageMeta & { path: string }>

/** A guide page's title and description, built from the item's name. */
export function itemMeta(name: string): PageMeta {
  return {
    title: `How to build ${name}`,
    description: `Step-by-step guide and paint list for building a Minecraft ${name} out of real cubes.`,
  }
}

/** The tab title for a page: "<title> · Block by Cube", or the site name alone. */
export function fullTitle(title?: string): string {
  return title ? `${title} · ${SITE_NAME}` : SITE_NAME
}

/** The one address search engines should list for a path. Query strings (2D/3D, look) are dropped. */
export function canonicalUrl(path: string): string {
  const clean = path.length > 1 ? path.replace(/\/+$/, '') : '/'
  return `${SITE_URL}${clean}`
}
