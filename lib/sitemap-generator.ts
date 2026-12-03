import { getSiteUrl, SUPPORTED_LANGUAGES, SupportedLanguage } from '@/lib/seo'
import { PRIVATE_SEO_ROUTES } from '@/lib/seo-policy'
import { cmsService } from '@/lib/api/cms.service'
import { tradingService } from '@/lib/api/trading.service'
import { getAssetsUrl, withTimeout } from '@/lib/api-utils'

export const SITEMAP_REVALIDATE_SECONDS = 86400 // 24 hours

export interface StaticRouteConfig {
  path: string
  changeFrequency: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never'
  priority: number
}

export const STATIC_ROUTES_CONFIG: StaticRouteConfig[] = [
  { path: '', changeFrequency: 'daily', priority: 1.0 },
  { path: '/products', changeFrequency: 'daily', priority: 0.9 },
  { path: '/marketed-products', changeFrequency: 'daily', priority: 0.9 },
  { path: '/product-charts', changeFrequency: 'daily', priority: 0.85 },
  { path: '/freight-charts', changeFrequency: 'daily', priority: 0.85 },
  { path: '/market-reports', changeFrequency: 'daily', priority: 0.85 },
  { path: '/market-updates', changeFrequency: 'daily', priority: 0.85 },
  { path: '/news', changeFrequency: 'hourly', priority: 0.85 },
  { path: '/events', changeFrequency: 'daily', priority: 0.8 },
  { path: '/insights', changeFrequency: 'daily', priority: 0.85 },
  { path: '/video-gallery', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/participation-gallery', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/latest-offers-for-buyers', changeFrequency: 'daily', priority: 0.8 },
  { path: '/latest-inquiries-for-sellers', changeFrequency: 'daily', priority: 0.8 },
  { path: '/membership', changeFrequency: 'weekly', priority: 0.75 },
  { path: '/about-us', changeFrequency: 'monthly', priority: 0.75 },
  { path: '/contact-us', changeFrequency: 'monthly', priority: 0.75 },
  { path: '/media-coverage', changeFrequency: 'weekly', priority: 0.7 },
  { path: '/founder-profile', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/career', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/download-application', changeFrequency: 'weekly', priority: 0.75 },
  { path: '/privacy-policy', changeFrequency: 'monthly', priority: 0.5 },
  { path: '/refund-cancellation-policy', changeFrequency: 'monthly', priority: 0.5 },
  { path: '/disclaimer', changeFrequency: 'monthly', priority: 0.5 },
  { path: '/terms-conditions', changeFrequency: 'monthly', priority: 0.5 },
  { path: '/user-manual', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/user-guide', changeFrequency: 'monthly', priority: 0.6 },
]

export function escapeXml(unsafe: string): string {
  if (!unsafe) return ''
  return unsafe.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case '<': return '&lt;'
      case '>': return '&gt;'
      case '&': return '&amp;'
      case '\'': return '&apos;'
      case '"': return '&quot;'
      default: return c
    }
  })
}

export function sanitizeCdata(str: string): string {
  return (str || '').replace(/\]\]>/g, ']]]]><![CDATA[>')
}

function toIsoSafe(dateVal?: string): string | undefined {
  if (!dateVal) return undefined
  const date = new Date(dateVal)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

export function extractYouTubeId(url?: string): string | null {
  if (!url) return null
  const match = url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=|watch\?.+&v=))([\w-]{11})/)
  return match ? match[1] : null
}

export interface SitemapUrlEntry {
  path: string
  lastModified?: string
  englishOnly?: boolean
  languages?: readonly SupportedLanguage[]
  changeFrequency: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never'
  priority: number
}

export async function fetchSitemapNews() {
  const limit = 200
  const fetchPage = (page: number) =>
    withTimeout(cmsService.getLatestNews({ lang: 'en', page, limit }).catch(() => null), 6000, null)

  const firstPage = await fetchPage(1)
  const news = [...(firstPage?.data.news ?? [])]
  const pageCount = Math.ceil((firstPage?.data.total ?? 0) / limit)

  // Keep each response below Next.js's data-cache size limit.
  for (let page = 2; page <= pageCount; page += 5) {
    const batch = Array.from({ length: Math.min(5, pageCount - page + 1) }, (_, offset) => fetchPage(page + offset))
    for (const result of await Promise.all(batch)) {
      news.push(...(result?.data.news ?? []))
    }
  }
  return news
}

/**
 * Robustly fetch all dynamic catalog and CMS items with resilient timeouts
 */
export async function fetchSitemapRawData() {
  const [
    news,
    marketUpdates,
    events,
    products,
    categories,
    videoRes,
    participationCats,
    footerData,
  ] = await Promise.all([
    fetchSitemapNews(),
    withTimeout(cmsService.getAllMarketUpdatesStaticParams(1000).catch(() => []), 6000, []),
    withTimeout(cmsService.getAllEventsStaticParams(500).catch(() => []), 6000, []),
    withTimeout(tradingService.getAllProducts('en').catch(() => []), 6000, []),
    withTimeout(tradingService.getCategories('en', 200).catch(() => []), 6000, []),
    withTimeout(cmsService.getMediaVideos({ page: 1, limit: 100 }).catch(() => null), 6000, null),
    withTimeout(cmsService.getAllParticipationCategoriesStaticParams(200).catch(() => []), 6000, []),
    withTimeout(cmsService.getFooter('en').catch(() => null), 6000, null),
  ])

  return {
    news: Array.isArray(news) ? news : [],
    marketUpdates: Array.isArray(marketUpdates) ? marketUpdates : [],
    events: Array.isArray(events) ? events : [],
    products: Array.isArray(products) ? products : [],
    categories: Array.isArray(categories) ? categories : [],
    mediaVideos: Array.isArray(videoRes?.data?.media_videos) ? videoRes.data.media_videos : [],
    participationCats: Array.isArray(participationCats) ? participationCats : [],
    footerData,
  }
}

/**
 * Generate Master Sitemap Index XML
 */
export function generateMasterSitemapIndexXml(): string {
  const siteUrl = getSiteUrl()

  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <!-- English Core Pages & Dynamic Content -->
  <sitemap>
    <loc>${escapeXml(`${siteUrl}/sitemap-en.xml`)}</loc>
  </sitemap>
  <!-- Arabic Core Pages & Dynamic Content -->
  <sitemap>
    <loc>${escapeXml(`${siteUrl}/sitemap-ar.xml`)}</loc>
  </sitemap>
  <!-- Chinese Core Pages & Dynamic Content -->
  <sitemap>
    <loc>${escapeXml(`${siteUrl}/sitemap-zh.xml`)}</loc>
  </sitemap>
  <!-- French Core Pages & Dynamic Content -->
  <sitemap>
    <loc>${escapeXml(`${siteUrl}/sitemap-fr.xml`)}</loc>
  </sitemap>
  <!-- Dedicated Image Media Sitemap -->
  <sitemap>
    <loc>${escapeXml(`${siteUrl}/image-sitemap.xml`)}</loc>
  </sitemap>
  <!-- Dedicated Video Gallery & YouTube Embeds Sitemap -->
  <sitemap>
    <loc>${escapeXml(`${siteUrl}/video-sitemap.xml`)}</loc>
  </sitemap>
</sitemapindex>`
}

/**
 * Generate Language-Specific Sitemap XML with Full Multilingual Alternates
 */
export async function generateLanguageSitemapXml(targetLang: SupportedLanguage): Promise<string> {
  const siteUrl = getSiteUrl()
  const data = await fetchSitemapRawData()

  const entries: SitemapUrlEntry[] = []

  // CMS pages can be unpublished independently of the application.
  const cmsPaths = new Set([
    '/our-team', '/founder-profile', '/privacy-policy', '/refund-cancellation-policy',
    '/disclaimer', '/terms-conditions', '/user-manual', '/user-guide',
  ])
  const cmsEntries = new Map<string, SitemapUrlEntry>()

  // 1. Static Routes
  for (const staticRoute of STATIC_ROUTES_CONFIG) {
    if (cmsPaths.has(staticRoute.path)) {
      cmsEntries.set(staticRoute.path, staticRoute)
    } else {
      entries.push(staticRoute)
    }
  }

  cmsEntries.set('/our-team', { path: '/our-team', changeFrequency: 'monthly', priority: 0.6 })

  // 2. Dynamic Slugs from Footer
  if (data.footerData && typeof data.footerData === 'object') {
    const excludedSlugs = new Set([
      ...STATIC_ROUTES_CONFIG.map(({ path }) => path.slice(1)),
      ...PRIVATE_SEO_ROUTES,
      'about', 'contact', 'membership-plan', 'membership-plans', 'pricing', 'pricing-plan',
      'photo-gallery', 'download-app', 'agriguru-user-guide', 'refund-cancellation', 'privacy', 'terms',
    ])

    for (const items of Object.values(data.footerData)) {
      if (!Array.isArray(items)) continue
      for (const item of items) {
        if (item.link_type !== 'PAGE' || typeof item.slug !== 'string') continue
        const slug = item.slug.trim().replace(/^\/+|\/+$/g, '')
        // The CMS catch-all only serves single-segment pages.
        if (!/^[\p{L}\p{N}_-]+$/u.test(slug) || excludedSlugs.has(slug)) continue
        const path = `/${encodeURIComponent(slug)}`
        if (!cmsEntries.has(path)) {
          cmsEntries.set(path, { path, changeFrequency: 'monthly', priority: 0.6 })
        }
      }
    }
  }

  const publishedCmsEntries = await Promise.all([...cmsEntries.values()].map(async (entry) => {
    const slug = decodeURIComponent(entry.path.slice(1))
    const published = await Promise.all(SUPPORTED_LANGUAGES.map(async (lang) => {
      const page = await withTimeout(cmsService.getContentBySlug(slug, lang).catch(() => null), 4000, null)
      return page && page.is_active !== false ? lang : null
    }))
    return { ...entry, languages: published.filter((lang) => lang !== null) }
  }))
  entries.push(...publishedCmsEntries.filter((entry) => entry.languages.includes(targetLang)))

  // 3. Categories & Subcategories (Fetched concurrently for optimal performance)
  const categoryPromises = data.categories.map(async (cat: any) => {
    if (!cat.slug) return []
    const catEntries: SitemapUrlEntry[] = [{
      path: `/category/${cat.slug}`,
      changeFrequency: 'weekly',
      priority: 0.85,
    }]

    try {
      const subData = await withTimeout(tradingService.getSubCategories(cat.slug, 'en').catch(() => null), 3000, null)
      const subCats = subData?.sub_categories || []
      for (const sub of subCats) {
        if (!sub.slug) continue
        catEntries.push({
          path: `/category/${cat.slug}/${sub.slug}`,
          changeFrequency: 'weekly',
          priority: 0.8,
        })
      }
    } catch {}

    return catEntries
  })

  const catResults = await Promise.all(categoryPromises)
  catResults.forEach(catList => entries.push(...catList))

  // 4. Products
  for (const prod of data.products) {
    const slug = prod.slug || prod.id
    if (!slug) continue
    entries.push({
      path: `/product/${slug}`,
      lastModified: toIsoSafe(prod.updated_at as string),
      changeFrequency: 'weekly',
      priority: 0.85,
    })
  }

  // 5. News Articles
  for (const item of data.news) {
    if (!item.slug) continue
    entries.push({
      path: `/news/${item.slug}`,
      lastModified: toIsoSafe(item.updated_at || item.posting_date),
      changeFrequency: 'daily',
      priority: 0.8,
    })
  }

  // 5.1 News Authors
  const knownAuthorSlugs = ['mr-deepak-pareek']
  for (const authorSlug of knownAuthorSlugs) {
    entries.push({
      path: `/author/${authorSlug}`,
      changeFrequency: 'weekly',
      priority: 0.8,
    })
  }

  // 6. Market Updates
  for (const item of data.marketUpdates) {
    if (!item.slug) continue
    entries.push({
      path: `/market-updates/${item.slug}`,
      lastModified: toIsoSafe(item.created_at),
      changeFrequency: 'daily',
      priority: 0.8,
    })
  }

  // 7. Events
  for (const item of data.events) {
    if (!item.slug) continue
    entries.push({
      path: `/events/${item.slug}`,
      lastModified: toIsoSafe(item.updated_at || item.created_at),
      changeFrequency: 'weekly',
      priority: 0.75,
    })
  }

  // 8. Video Gallery Videos
  for (const video of (data.mediaVideos || [])) {
    if (!video.slug) continue
    entries.push({
      path: `/video-gallery/${video.slug}`,
      changeFrequency: 'weekly',
      priority: 0.75,
    })
  }

  // 9. Participation Gallery Albums
  for (const cat of data.participationCats) {
    if (!cat.slug) continue
    entries.push({
      path: `/participation-gallery/${cat.slug}`,
      changeFrequency: 'weekly',
      priority: 0.7,
    })
  }

  // Deduplicate entries to guarantee strictly unique <loc> entries
  const uniqueEntries: SitemapUrlEntry[] = []
  const seenPaths = new Set<string>()
  for (const entry of entries) {
    const normalizedPath = entry.path.replace(/\/+$/, '') || ''
    if (!seenPaths.has(normalizedPath)) {
      seenPaths.add(normalizedPath)
      uniqueEntries.push(entry)
    }
  }

  // Build XML with Google-Compliant Hreflang Alternates
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">`

  for (const entry of uniqueEntries) {
    const locUrl = `${siteUrl}/${targetLang}${entry.path}`
    xml += `
  <url>
    <loc>${escapeXml(locUrl)}</loc>${entry.lastModified ? `
    <lastmod>${entry.lastModified}</lastmod>` : ''}
    <changefreq>${entry.changeFrequency}</changefreq>
    <priority>${entry.priority.toFixed(2)}</priority>`

    // Inject bidirectional hreflang links across all supported languages + x-default
    if (!entry.englishOnly) {
      const languages = entry.languages ?? SUPPORTED_LANGUAGES
      for (const lang of languages) {
        xml += `
    <xhtml:link rel="alternate" hreflang="${lang}" href="${escapeXml(`${siteUrl}/${lang}${entry.path}`)}" />`
      }
      if (languages.includes('en')) xml += `
    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(`${siteUrl}/en${entry.path}`)}" />`
    }
    xml += `
  </url>`
  }

  xml += `
</urlset>`

  return xml
}

/**
 * Generate Google-Compliant Video Sitemap XML
 * Uses http://www.google.com/schemas/sitemap-video/1.1
 * Fully conforms to Google Search Central guidelines (deprecated tags/attributes removed).
 */
export async function generateVideoSitemapXml(): Promise<string> {
  const siteUrl = getSiteUrl()
  const assetsUrl = getAssetsUrl()
  const imageBaseUrl = assetsUrl.endsWith('/') ? assetsUrl.slice(0, -1) : assetsUrl

  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">`

  try {
    const videoRes = await withTimeout(cmsService.getMediaVideos({ page: 1, limit: 100 }).catch(() => null), 4000, null)
    const mediaVideos = videoRes?.data?.media_videos || []

    for (const video of mediaVideos) {
      if (!video.slug) continue

      const rawVideoUrl = video.video_url || video.url || ''
      const ytId = extractYouTubeId(rawVideoUrl)
      
      const playerLoc = ytId 
        ? `https://www.youtube.com/embed/${ytId}`
        : (rawVideoUrl.startsWith('http') ? rawVideoUrl : null)

      if (!playerLoc) continue

      let thumbUrl = ''
      const rawThumb = video.video_thumbnail || video.image
      if (rawThumb) {
        thumbUrl = rawThumb.startsWith('http') 
          ? rawThumb 
          : `${imageBaseUrl}${rawThumb.startsWith('/') ? rawThumb : `/${rawThumb}`}`
      } else if (ytId) {
        thumbUrl = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
      } else {
        thumbUrl = `${siteUrl}/logo.png`
      }

      for (const lang of SUPPORTED_LANGUAGES) {
        const pageLoc = `${siteUrl}/${lang}/video-gallery/${video.slug}`
        const title = video.translations?.find((t: any) => t.lang_code === lang)?.title 
          || video.title 
          || 'AgriGuru Online Video'

        const description = video.description || `Watch expert insights and market analysis: ${title} on AgriGuru Online.`
        const pubDate = toIsoSafe(video.created_at)

        xml += `
  <url>
    <loc>${escapeXml(pageLoc)}</loc>
    <video:video>
      <video:thumbnail_loc>${escapeXml(thumbUrl)}</video:thumbnail_loc>
      <video:title><![CDATA[${sanitizeCdata(title)}]]></video:title>
      <video:description><![CDATA[${sanitizeCdata(description)}]]></video:description>
      <video:player_loc>${escapeXml(playerLoc)}</video:player_loc>${pubDate ? `
      <video:publication_date>${pubDate}</video:publication_date>` : ''}
      <video:family_friendly>yes</video:family_friendly>
    </video:video>
  </url>`
      }
    }
  } catch (error) {
    console.error('Error generating video sitemap:', error)
  }

  xml += `
</urlset>`

  return xml
}
