import { getSiteUrl, isIndexableRequestHost, PRIVATE_SEO_ROUTES, SUPPORTED_LANGUAGES } from '@/lib/seo-policy'

// Let crawlers read the noindex headers on public login and registration pages.
const privateRules = ['api', '~offline', ...PRIVATE_SEO_ROUTES.filter((path) => path !== 'login' && path !== 'register')].flatMap((path) => {
  const prefixes = [`/${path}`, ...SUPPORTED_LANGUAGES.map((lang) => `/${lang}/${path}`)]
  return prefixes.flatMap((prefix) => [
    `Disallow: ${prefix}$`,
    `Disallow: ${prefix}/`,
    `Disallow: ${prefix}?`,
  ])
})

export function GET(request: Request) {
  const hostname = request.headers.get('host')
  const indexable = isIndexableRequestHost(hostname)

  const lines = indexable
    ? [
        'User-agent: *',
        'Allow: /',
        ...privateRules,
        '',
        'User-agent: Google-Extended',
        'Allow: /',
        ...privateRules,
        '',
        `Sitemap: ${getSiteUrl()}/sitemap.xml`,
      ]
    : ['User-agent: *', 'Disallow: /']

  return new Response(`${lines.join('\n')}\n`, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}
