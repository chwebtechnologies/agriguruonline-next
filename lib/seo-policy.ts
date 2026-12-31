export const PRODUCTION_APEX_HOSTNAME = 'agriguruonline.com'
const productionHostname = `www.${PRODUCTION_APEX_HOSTNAME}`
const productionSiteUrl = `https://${productionHostname}`

export const SUPPORTED_LANGUAGES = ['en', 'ar', 'zh', 'fr'] as const
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number]

export const NO_INDEX_HEADER = 'noindex, nofollow, noarchive, nosnippet'

export const PRIVATE_SEO_ROUTES = [
  'profile',
  'my-profile',
  'dashboard',
  'alerts',
  'alerts-setups',
  'ai-predict',
  'my-inquiries',
  'my-offers',
  'my-contracts',
  'my-settings',
  'become-member',
  'login',
  'register',
  'smart-docs',
] as const

export const CMS_PAGE_SLUGS = [
  'our-team', 'founder-profile', 'privacy-policy', 'refund-cancellation-policy',
  'disclaimer', 'terms-conditions', 'user-manual', 'user-guide',
] as const

export const LEGACY_PUBLIC_SLUGS = {
  'all-offers': 'latest-offers-for-buyers',
  about: 'about-us',
  contact: 'contact-us',
  'membership-plan': 'membership',
  'membership-plans': 'membership',
  pricing: 'membership',
  'pricing-plan': 'membership',
  'photo-gallery': 'participation-gallery',
  'download-app': 'download-application',
  'agriguru-user-guide': 'user-guide',
  'refund-cancellation': 'refund-cancellation-policy',
  privacy: 'privacy-policy',
  terms: 'terms-conditions',
} as const

export function getCanonicalPublicSlug(slug: string): string {
  return Object.hasOwn(LEGACY_PUBLIC_SLUGS, slug)
    ? LEGACY_PUBLIC_SLUGS[slug as keyof typeof LEGACY_PUBLIC_SLUGS]
    : slug
}

export function getSiteUrl(): string {
  const configuredUrl = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || productionSiteUrl).replace(/\/+$/, '')

  // Existing production deployments may still have the apex origin in their environment.
  const configuredHostname = configuredUrl.toLowerCase().match(/^https?:\/\/([^/]+)$/)?.[1]
  // A build started with a local .env must not publish localhost canonicals on the production host.
  const isLoopback = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(configuredHostname ?? '')
  if (
    configuredHostname === PRODUCTION_APEX_HOSTNAME ||
    configuredHostname === productionHostname ||
    (process.env.NODE_ENV === 'production' && isLoopback)
  ) {
    return productionSiteUrl
  }

  return configuredUrl
}

export function getIndexableHostname(): string | null {
  const setting = process.env.NEXT_PUBLIC_ALLOW_INDEXING?.trim().toLowerCase() || undefined
  if (
    process.env.NODE_ENV !== 'production' ||
    (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'production') ||
    (setting !== undefined && setting !== 'true')
  ) {
    return null
  }

  const siteUrl = getSiteUrl()
  try {
    const site = new URL(siteUrl)
    if (site.protocol !== 'https:' || siteUrl !== site.origin) return null

    // A different canonical domain must explicitly opt in.
    return site.origin === productionSiteUrl || setting === 'true' ? site.hostname : null
  } catch {
    return null
  }
}

export function isIndexableRequestHost(hostname?: string | null): boolean {
  const indexableHostname = getIndexableHostname()
  if (!indexableHostname || !hostname) return false

  const normalizedHost = hostname.split(':', 1)[0].toLowerCase()
  if (normalizedHost === indexableHostname) return true

  return indexableHostname === productionHostname && normalizedHost === PRODUCTION_APEX_HOSTNAME
}
