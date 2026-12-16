export const PRODUCTION_APEX_HOSTNAME = 'agriguruonline.com'
const productionHostname = `www.${PRODUCTION_APEX_HOSTNAME}`
const productionSiteUrl = `https://${productionHostname}`

export const SUPPORTED_LANGUAGES = ['en', 'ar', 'zh', 'fr'] as const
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
  'my-settings',
  'become-member',
  'login',
  'register',
  'smart-docs',
] as const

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
