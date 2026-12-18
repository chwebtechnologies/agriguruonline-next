import { getSiteUrl, isIndexableRequestHost, PRIVATE_SEO_ROUTES, SUPPORTED_LANGUAGES } from '@/lib/seo-policy'

const loopbackHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/

const privateRules = ['api', '~offline', ...PRIVATE_SEO_ROUTES].flatMap((path) => {
  const prefixes = [`/${path}`, ...SUPPORTED_LANGUAGES.map((lang) => `/${lang}/${path}`)]
  return prefixes.flatMap((prefix) => [
    `Disallow: ${prefix}$`,
    `Disallow: ${prefix}/`,
    `Disallow: ${prefix}?`,
  ])
})

export function GET(request: Request) {
  const host = request.headers.get('host')?.toLowerCase() ?? ''
  const forwardedHost = request.headers.get('x-forwarded-host')?.toLowerCase()
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() ?? ''
  const configuredHost = configuredUrl.match(/^https?:\/\/([^/]+)\/*$/i)?.[1]?.toLowerCase() ?? ''
  const isLocalRequest = (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'development')
    && loopbackHost.test(host)
    && (!forwardedHost || forwardedHost === host)
    && (process.env.NODE_ENV === 'development' || loopbackHost.test(configuredHost))
  const siteUrl = isLocalRequest || isIndexableRequestHost(host) ? getSiteUrl() : null
  const lines = siteUrl
    ? [
        'User-agent: *', 'Allow: /', ...privateRules, '',
        `Sitemap: ${siteUrl}/sitemap.xml`,
        `Sitemap: ${siteUrl}/sitemap-news.xml`,
        `Sitemap: ${siteUrl}/sitemap-news-index.xml`,
      ]
    : ['User-agent: *', 'Disallow: /']

  return new Response(`${lines.join('\n')}\n`, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}
