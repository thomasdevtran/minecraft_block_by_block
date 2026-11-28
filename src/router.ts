import { createRouter, createWebHistory } from 'vue-router'
import { loadCatalog } from './lib/catalog'
import { setPageMeta } from './lib/meta'
import { PAGES } from './lib/seo'
import { isChunkLoadError, reloadForNewDeploy } from './lib/recovery'
import { showToast } from './lib/toast'

declare module 'vue-router' {
  interface RouteMeta {
    /** Page title; pages with loaded data (items, skins) refine it with setPageMeta. */
    title?: string
    description?: string
    /** Starts the catalog fetch as soon as the route is known, rather than on mount. */
    needsCatalog?: boolean
  }
}

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/account',
      name: 'account',
      component: () => import('./views/AccountView.vue'),
      meta: { title: 'Your account' },
    },
    {
      path: '/library',
      name: 'library',
      component: () => import('./views/LibraryView.vue'),
      meta: { title: 'My Builds' },
    },
    {
      path: '/community',
      name: 'community',
      component: () => import('./views/CommunityView.vue'),
      meta: { title: 'Community' },
    },
    {
      path: '/community/new',
      name: 'community-new',
      component: () => import('./views/CommunityNewTopicView.vue'),
      meta: { title: 'New community topic' },
    },
    {
      path: '/community/moderation',
      name: 'community-moderation',
      component: () => import('./views/CommunityModerationView.vue'),
      meta: { title: 'Community report queue' },
    },
    {
      path: '/community/:topicId',
      name: 'community-topic',
      component: () => import('./views/CommunityTopicView.vue'),
      props: true,
      meta: { title: 'Community topic' },
    },
    {
      path: '/',
      name: 'catalog',
      component: () => import('./views/CatalogView.vue'),
      meta: { needsCatalog: true, ...PAGES.catalog },
    },
    {
      path: '/item/:id',
      name: 'item',
      component: () => import('./views/ItemGuideView.vue'),
      props: true,
      meta: { needsCatalog: true, title: 'Build guide' },
    },
    {
      path: '/skin',
      name: 'skin',
      component: () => import('./views/SkinView.vue'),
      meta: { ...PAGES.skin },
    },
    {
      path: '/skin/guide',
      name: 'skin-guide',
      component: () => import('./views/SkinGuideView.vue'),
      meta: { title: 'Skin build guide' },
    },
    {
      path: '/support',
      name: 'support',
      component: () => import('./views/SupportView.vue'),
      meta: { ...PAGES.support },
    },
    {
      path: '/privacy',
      name: 'privacy',
      component: () => import('./views/PrivacyView.vue'),
      meta: { ...PAGES.privacy },
    },
    {
      path: '/terms',
      name: 'terms',
      component: () => import('./views/TermsView.vue'),
      meta: { ...PAGES.terms },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('./views/NotFoundView.vue'),
      meta: { title: 'Page not found' },
    },
  ],
  scrollBehavior(to, from, saved) {
    if (saved) {
      // Back to the catalog: its rows only exist once the item list has loaded, and restoring the
      // position before that would land on a page too short to reach it.
      if (to.meta.needsCatalog) {
        const settled = () => new Promise<typeof saved>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(saved))))
        return loadCatalog().then(settled, settled)
      }
      return saved
    }
    if (to.hash) return { el: to.hash, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', top: 16 }
    // Switching 2D/3D or textures only changes the query, so keep the reader where they are.
    if (to.path === from.path) return false
    return { top: 0 }
  },
})

/**
 * Starts the catalog fetch before the route's component chunk has even downloaded, so the two
 * overlap instead of queueing. `loadCatalog` memoises, so the view's own call joins this one.
 * Failures are ignored here because the view calls it again and reports the error properly.
 */
router.beforeEach((to) => {
  if (to.meta.needsCatalog) void loadCatalog().catch(() => {})
})

/**
 * A route's code chunk failed to load, usually because a deploy replaced it: open the page fresh.
 * Offline, a reload can't help: that page simply wasn't saved, so say so instead.
 */
router.onError((error, to) => {
  if (!isChunkLoadError(error)) return
  if (!navigator.onLine) showToast('You’re offline, and this page wasn’t saved. Guides you’ve opened before still work.', 'error')
  else reloadForNewDeploy(to.fullPath)
})

/** Pages kept out of search: personal (account, saved builds, one person's skin), community and missing pages. */
const NOT_INDEXED = new Set(['not-found', 'skin-guide', 'account', 'library'])

router.afterEach((to, from) => {
  if (to.path !== from.path || !from.name) setPageMeta(to.meta.title, to.meta.description,
    NOT_INDEXED.has(String(to.name)) || String(to.name ?? '').startsWith('community'))
})
