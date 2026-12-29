import { SUPPORTED_LANGUAGES } from '@/lib/seo-policy'

const publicRoutes = new Set([
  'about', 'about-us', 'articles', 'career', 'contact-us', 'disclaimer', 'download-application', 'events', 'founder-profile',
  'freight-charts', 'insights', 'latest-inquiries-for-sellers', 'latest-offers-for-buyers',
  'market-reports', 'market-updates', 'marketed-products', 'media-coverage', 'membership',
  'membership-plan', 'membership-plans', 'news', 'participation-gallery', 'photo-gallery',
  'pricing', 'privacy-policy', 'refund-cancellation-policy', 'terms-and-conditions',
  'terms-conditions', 'user-guide', 'user-manual', 'video-gallery', 'products',
  'category', 'product', 'product-charts',
])
const detailRoutes = new Set([
  'category', 'events', 'market-reports', 'market-updates', 'news', 'participation-gallery', 'product',
  'product-charts', 'video-gallery',
])
const accountRoutes = new Set([
  'ai-predict', 'alerts', 'alerts-setups', 'author', 'become-member', 'dashboard',
  'login', 'register', 'my-inquiries', 'my-offers', 'my-contracts', 'my-profile', 'my-settings', 'profile',
])
const smartDocsPages = new Set(['buyers', 'sellers', 'products', 'payment-terms', 'draft'])

function safeSlug(segment: string) {
  try {
    return /^[\p{L}\p{M}\p{N}_-]{1,120}$/u.test(decodeURIComponent(segment)) ? segment : '_'
  } catch {
    return '_'
  }
}

function describeRoute(pathname: string) {
  if (pathname === '/') {
    const requestedLanguage = typeof document === 'undefined' ? undefined : document.documentElement.lang
    const language = SUPPORTED_LANGUAGES.find((locale) => locale === requestedLanguage) ?? 'en'
    return { path: `/${language}`, group: 'home', language }
  }

  const [language, route, ...details] = pathname.split('/').filter(Boolean)
  if (!SUPPORTED_LANGUAGES.some((lang) => lang === language)) {
    return { path: '/', group: 'other', language: 'unknown' }
  }
  if (!route) return { path: `/${language}`, group: 'home', language }

  const base = `/${language}/${route}`
  if (route === 'smart-docs') {
    const page = smartDocsPages.has(details[0]) ? details[0] : ''
    return { path: page ? `${base}/${page}` : base, group: route, language }
  }
  if (accountRoutes.has(route)) {
    const path = route === 'profile' && details[0] === 'payment-history' ? `${base}/payment-history` : base
    return { path, group: route, language }
  }
  if (!publicRoutes.has(route)) return { path: `/${language}/other`, group: 'other', language }

  const slug = detailRoutes.has(route) ? details.slice(0, route === 'category' ? 2 : 1).map(safeSlug) : []
  const path = [base, ...slug].join('/')
  return { path, group: route, language }
}

const paginatedLists: Record<string, string> = {
  events: 'Events',
  'market-reports': 'Market Reports',
  'market-updates': 'Market Updates',
  'marketed-products': 'Marketed Products',
  news: 'News',
  'participation-gallery': 'Participation Gallery',
  'video-gallery': 'Video Gallery',
}

const pageTitles: Record<string, string> = {
  home: 'Homepage',
  other: 'Other Page',
  'ai-predict': 'AI Predict',
  'smart-docs': 'Smart Docs',
  'download-application': 'Download the App',
}

function readableWords(value: string) {
  return decodeURIComponent(value).replace(/[-_]+/g, ' ').trim()
    .replace(/(^|\s)\p{L}/gu, (letter) => letter.toUpperCase())
}

function pageTitle(route: ReturnType<typeof describeRoute>) {
  const label = pageTitles[route.group] ?? paginatedLists[route.group] ?? readableWords(route.group)
  const details = route.path.split('/').slice(3).filter((segment) => segment && segment !== '_')
  if (route.group === 'product-charts' && details.length) return 'Product Chart Details'
  if (details.length === 0) return label
  return `${details.map(readableWords).join(' / ')} | ${label}`.slice(0, 180)
}

export type AnalyticsPage = ReturnType<typeof describeRoute> & {
  title: string
  listingPage?: number
}

export function describeAnalyticsPage(pathname: string, query: Pick<URLSearchParams, 'getAll'>): AnalyticsPage {
  const route = describeRoute(pathname)
  const label = paginatedLists[route.group]
  const isListing = route.path === `/${route.language}/${route.group}`
  const isAlbum = route.group === 'participation-gallery' && !isListing
  if (!label || (!isListing && !isAlbum)) {
    return { ...route, title: pageTitle(route) }
  }

  const values = query.getAll('page')
  const parsed = values.length === 1 ? parseInt(values[0], 10) : 1
  const listingPage = Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1
  return {
    ...route,
    path: listingPage > 1 ? `${route.path}?page=${listingPage}` : route.path,
    title: `${isAlbum ? pageTitle(route) : label} Page ${listingPage}`,
    listingPage,
  }
}
