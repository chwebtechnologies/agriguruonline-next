import { getEditorialVariant, hasEditorialTranslation } from '@/lib/editorial-metadata'
import { getAssetsUrl, withTimeout } from '@/lib/api-utils'
import { cmsService } from '@/lib/api/cms.service'
import { getSiteUrl, SUPPORTED_LANGUAGES, type SupportedLanguage } from '@/lib/seo'
import { renderSitemapAlternates } from '@/lib/sitemap-generator'
import { escapeXml } from '@/lib/xml'
import { getMetadataText } from '@/lib/seo-text'
import { getArticleDates, getNewsContent, isLocalizedNews } from '@/lib/news-article'
import type { NewsArticle } from '@/types/news'
import type { EventItem } from '@/types/events'

type Section = 'news' | 'events'
type EditorialItem = NewsArticle | EventItem
type LocalizedUrl = { path: string; lang: SupportedLanguage; languages: readonly SupportedLanguage[] }

const NEWS_WINDOW_MS = 2 * 24 * 60 * 60 * 1000
const NEWS_TAG_LIMIT = 1000
const NEWS_LANGUAGE = 'en'
const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>'
const SITEMAP_NAMESPACE = 'http://www.sitemaps.org/schemas/sitemap/0.9'
const NEWS_NAMESPACE = 'http://www.google.com/schemas/sitemap-news/0.9'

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

async function getEditorialEntries(section: Section, languages: readonly SupportedLanguage[] = SUPPORTED_LANGUAGES) {
  const itemsBySlug = new Map<string, Map<SupportedLanguage, EditorialItem>>()
  const localizedItems = await Promise.all(languages.map((lang) => loadItems(section, lang)))

  for (const [index, lang] of languages.entries()) {
    for (const item of localizedItems[index]) {
      if (item.is_active === false || !item.slug || /[/?#]/.test(item.slug) || item.slug === '.' || item.slug === '..') continue
      const variants = itemsBySlug.get(item.slug) ?? new Map<SupportedLanguage, EditorialItem>()
      if (!variants.has(lang)) variants.set(lang, item)
      itemsBySlug.set(item.slug, variants)
    }
  }

  return [...itemsBySlug].flatMap(([slug, variants]) => {
    const path = `/${section}/${encodeURIComponent(slug)}`
    const english = variants.get('en')
    const canonicalVariants = [...variants].filter(([lang, item]) => {
      if (lang === 'en' || !english || item.id !== english.id) return true
      if (section === 'news') return isLocalizedNews(item as NewsArticle, english as NewsArticle, lang)

      const original = getEditorialVariant(english, 'en')
      const localized = getEditorialVariant(item, lang)
      // The English event list can omit the body. When only the body differs,
      // preserve the possible translation unless the same text is reused by other locales.
      if (!original.description && localized.description &&
          original.title === localized.title && original.location === localized.location) {
        const text = getMetadataText(localized.description)
        return text !== '' && ![...variants].some(([locale, variant]) =>
          locale !== 'en' && locale !== lang && variant.id === item.id &&
          getMetadataText(getEditorialVariant(variant, locale).description) === text)
      }
      return hasEditorialTranslation(item, english, lang)
    })
    return canonicalVariants.map(([lang, item]) => {
      const { published, modified } = getArticleDates(item)
      return {
        path, lang, item,
        languages: canonicalVariants
          .filter(([, variant]) => variant.id === item.id)
          .map(([language]) => language),
        lastModified: section === 'news' ? modified : isoDate(item.updated_at) ?? published,
      }
    })
  })
}

async function generateEditorialSitemap(section: Section): Promise<string> {
  const siteUrl = getSiteUrl()
  const detailEntries = await getEditorialEntries(section)
  let xml = `${XML_DECLARATION}
<urlset xmlns="${SITEMAP_NAMESPACE}"
        xmlns:xhtml="http://www.w3.org/1999/xhtml"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">`

  const renderUrl = ({ path, lang, languages }: LocalizedUrl, lastModified?: string) => `\n  <url>
    <loc>${escapeXml(`${siteUrl}/${lang}${path}`)}</loc>${lastModified ? `\n    <lastmod>${lastModified}</lastmod>` : ''}${renderSitemapAlternates(siteUrl, path, languages)}`
  for (const lang of SUPPORTED_LANGUAGES) {
    xml += `${renderUrl({ path: `/${section}`, lang, languages: SUPPORTED_LANGUAGES })}\n  </url>`
  }
  for (const entry of detailEntries) {
    xml += `${renderUrl(entry, entry.lastModified)}${renderImage(entry.item)}\n  </url>`
  }
  return `${xml}\n</urlset>\n`
}

async function getNewsEntries() {
  const articles = await getEditorialEntries('news', [NEWS_LANGUAGE])
  const now = Date.now()
  return articles.flatMap(({ path, item }) => {
    const published = isoDate(item.posting_date)
    if (!published) return []
    const timestamp = Date.parse(published)
    if (timestamp > now || timestamp < now - NEWS_WINDOW_MS) return []

    const title = getNewsContent(item as NewsArticle, NEWS_LANGUAGE).title
      .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
      .trim()
    return title ? [{ path, published, timestamp, title }] : []
  })
}

async function generateNewsSitemapIndex(): Promise<string> {
  const siteUrl = getSiteUrl()
  const entries = await getNewsEntries()
  const partCount = Math.max(1, Math.ceil(entries.length / NEWS_TAG_LIMIT))
  const sitemaps = Array.from({ length: partCount }, (_, index) => {
    const path = index === 0 ? '/sitemap-news.xml' : `/sitemap-news-${index + 1}.xml`
    return `
  <sitemap>
    <loc>${escapeXml(siteUrl + path)}</loc>
  </sitemap>`
  }).join('')
  return `${XML_DECLARATION}
<sitemapindex xmlns="${SITEMAP_NAMESPACE}">${sitemaps}
</sitemapindex>\n`
}

async function generateNewsSitemap(part: number): Promise<string> {
  const siteUrl = getSiteUrl()
  const entries = await getNewsEntries()
  entries.sort((a, b) => b.timestamp - a.timestamp || a.path.localeCompare(b.path, NEWS_LANGUAGE))
  const start = (part - 1) * NEWS_TAG_LIMIT
  const urls = entries.slice(start, start + NEWS_TAG_LIMIT).map(({ path, published, title }) => `
  <url>
    <loc>${escapeXml(`${siteUrl}/${NEWS_LANGUAGE}${path}`)}</loc>
    <news:news>
      <news:publication>
        <news:name>AgriGuru Online</news:name>
        <news:language>${NEWS_LANGUAGE}</news:language>
      </news:publication>
      <news:publication_date>${published}</news:publication_date>
      <news:title>${escapeXml(title)}</news:title>
    </news:news>
  </url>`).join('')
  return `${XML_DECLARATION}
<urlset xmlns="${SITEMAP_NAMESPACE}"
        xmlns:news="${NEWS_NAMESPACE}">${urls}
</urlset>\n`
}

export async function sitemapResponse(name: string, generate: () => Promise<string>, cacheControl: string): Promise<Response> {
  try {
    return new Response(await generate(), {
      headers: {
        'Content-Type': 'application/xml; charset=UTF-8',
        'Cache-Control': cacheControl,
      },
    })
  } catch (error) {
    console.error(`[${name} sitemap]`, error)
    return new Response('Sitemap temporarily unavailable', {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' },
    })
  }
}

export function editorialSitemapResponse(section: Section): Promise<Response> {
  return sitemapResponse(section, () => generateEditorialSitemap(section), 'public, s-maxage=300, stale-while-revalidate=60')
}

export function newsSitemapResponse(part = 1): Promise<Response> {
  return sitemapResponse('Google News', () => generateNewsSitemap(part), 'no-store')
}

export function newsSitemapIndexResponse(): Promise<Response> {
  return sitemapResponse('Google News index', generateNewsSitemapIndex, 'no-store')
}
