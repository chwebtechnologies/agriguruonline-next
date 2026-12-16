import { getAssetsUrl, withTimeout } from '@/lib/api-utils'
import { cmsService } from '@/lib/api/cms.service'
import { getSiteUrl, SUPPORTED_LANGUAGES, type SupportedLanguage } from '@/lib/seo'
import { renderSitemapAlternates } from '@/lib/sitemap-generator'
import { escapeXml } from '@/lib/xml'
import { getArticleDates, getNewsContent, isLocalizedNews } from '@/lib/news-article'
import type { NewsArticle } from '@/types/news'
import type { EventItem } from '@/types/events'

type Section = 'news' | 'events'
type EditorialItem = NewsArticle | EventItem
type LocalizedUrl = { path: string; lang: SupportedLanguage; languages: readonly SupportedLanguage[] }

const NEWS_WINDOW_MS = 2 * 24 * 60 * 60 * 1000
const NEWS_TAG_LIMIT = 1000

async function loadItems(section: Section, lang: SupportedLanguage): Promise<EditorialItem[]> {
  const limit = 200
  async function loadPage(page: number) {
    const params = { lang, page, limit }
    const request = async () => section === 'news' ? cmsService.getLatestNews(params) : cmsService.getLatestEvents(params)
    const result = await withTimeout(request(), 18000, null) ?? await withTimeout(request(), 18000, null)
    const data = result?.data
    const items = data && ('news' in data ? data.news : data.events)

    if (!data || !Array.isArray(items) || !Number.isSafeInteger(data.total) || data.total < 0 ||
        (items.length === 0 && (page > 1 || data.total > 0))) {
      throw new Error(`Unable to load ${section} sitemap page ${page} for ${lang}`)
    }
    return { items, total: data.total }
  }

  const first = await loadPage(1)
  if (!first.items.length) return []

  const items: EditorialItem[] = [...first.items]
  // Use the effective page size when the CMS caps the requested limit.
  const pageCount = Math.ceil(first.total / first.items.length)
  const batchSize = 2
  for (let page = 2; page <= pageCount; page += batchSize) {
    const pages = Array.from({ length: Math.min(batchSize, pageCount - page + 1) }, (_, offset) => loadPage(page + offset))
    for (const result of await Promise.all(pages)) items.push(...result.items)
  }
  return items
}

function isoDate(value?: string): string | undefined {
  if (!value) return undefined
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined
}

function renderImage(item: EditorialItem): string {
  const image = item.image || item.thumbnail
  if (!image) return ''

  try {
    const url = new URL(image, `${getAssetsUrl()}/`)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return ''
    return `\n    <image:image><image:loc>${escapeXml(url.href)}</image:loc></image:image>`
  } catch {
    return ''
  }
}

export async function generateEditorialSitemap(section: Section): Promise<string> {
  const siteUrl = getSiteUrl()
  const now = Date.now()
  const itemsBySlug = new Map<string, Map<SupportedLanguage, EditorialItem>>()
  const localizedItems = await Promise.all(SUPPORTED_LANGUAGES.map((lang) => loadItems(section, lang)))

  for (const [index, lang] of SUPPORTED_LANGUAGES.entries()) {
    for (const item of localizedItems[index]) {
      if (item.is_active === false || !item.slug || /[/?#]/.test(item.slug) || item.slug === '.' || item.slug === '..') continue
      const variants = itemsBySlug.get(item.slug) ?? new Map<SupportedLanguage, EditorialItem>()
      if (!variants.has(lang)) variants.set(lang, item)
      itemsBySlug.set(item.slug, variants)
    }
  }

  const listingPath = `/${section}`
  const entries = SUPPORTED_LANGUAGES.map((lang) => ({
    path: listingPath, lang, languages: SUPPORTED_LANGUAGES,
  }))
  const detailEntries = [...itemsBySlug].flatMap(([slug, variants]) => {
    const path = `${listingPath}/${encodeURIComponent(slug)}`
    const english = variants.get('en') as NewsArticle | undefined
    const canonicalVariants = [...variants].filter(([lang, item]) =>
      section !== 'news' || lang === 'en' || !english ||
      (item.id === english.id && isLocalizedNews(item as NewsArticle, english, lang))
    )
    const languages = canonicalVariants.map(([lang]) => lang)
    return canonicalVariants.map(([lang, item]) => {
      const { published, modified } = getArticleDates(item)
      const title = (section === 'news' ? getNewsContent(item as NewsArticle, lang).title : '')
        .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
        .trim()
      const date = published ? Date.parse(published) : NaN
      const news = section === 'news' && published && title && date <= now && date >= now - NEWS_WINDOW_MS
        ? { title, published, date }
        : undefined

      return {
        path, lang, languages, item, news,
        lastModified: section === 'news' ? modified : isoDate(item.updated_at) ?? published,
      }
    })
  })

  const newsEntries = new Set(detailEntries
    .filter((entry) => entry.news)
    .sort((a, b) => (b.news?.date ?? 0) - (a.news?.date ?? 0))
    .slice(0, NEWS_TAG_LIMIT))

  const newsNamespace = section === 'news' ? '\n        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"' : ''
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"${newsNamespace}>`

  const renderUrl = ({ path, lang, languages }: LocalizedUrl, lastModified?: string) => `\n  <url>
    <loc>${escapeXml(`${siteUrl}/${lang}${path}`)}</loc>${lastModified ? `\n    <lastmod>${lastModified}</lastmod>` : ''}${renderSitemapAlternates(siteUrl, path, languages)}`
  for (const entry of entries) xml += `${renderUrl(entry)}\n  </url>`
  for (const entry of detailEntries) {
    const { lang, item, news, lastModified } = entry
    xml += renderUrl(entry, lastModified)
    if (news && newsEntries.has(entry)) {
      xml += `
    <news:news>
      <news:publication>
        <news:name>AgriGuru Online</news:name>
        <news:language>${lang === 'zh' ? 'zh-cn' : lang}</news:language>
      </news:publication>
      <news:publication_date>${news.published}</news:publication_date>
      <news:title>${escapeXml(news.title)}</news:title>
    </news:news>`
    }
    xml += `${renderImage(item)}\n  </url>`
  }
  return `${xml}\n</urlset>\n`
}

export async function editorialSitemapResponse(section: Section): Promise<Response> {
  try {
    return new Response(await generateEditorialSitemap(section), {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60',
      },
    })
  } catch (error) {
    console.error(`[${section} sitemap]`, error)
    return new Response('Sitemap temporarily unavailable', {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' },
    })
  }
}
