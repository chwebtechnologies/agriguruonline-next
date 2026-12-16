import { defaultTreeAdapter, parseFragment, type DefaultTreeAdapterTypes } from 'parse5'
import { cmsService } from '@/lib/api/cms.service'
import { getNewsRssPath, NEWS_RSS_LABELS, NEWS_RSS_TYPE } from '@/lib/news-rss-links'
import { getSiteUrl, SEO_DICTIONARY, type SupportedLanguage } from '@/lib/seo'
import { escapeXml } from '@/lib/xml'

const blockTags = new Set(['blockquote', 'br', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'p', 'td', 'th'])

async function getPublishedNews(lang: SupportedLanguage) {
  const limit = 200
  const fetchPage = async (page: number) => {
    const result = await cmsService.getLatestNews({ lang, page, limit })
    const data = result?.data
    if (!data || !Array.isArray(data.news) || !Number.isSafeInteger(data.total) || data.total < 0 ||
        (data.news.length === 0 && (page > 1 || data.total > 0))) {
      throw new Error(`Unable to load news page ${page} for ${lang}`)
    }
    return data
  }

  const firstPage = await fetchPage(1)
  if (!firstPage.news.length) return []

  const articles = [...firstPage.news]
  const pageCount = Math.ceil(firstPage.total / firstPage.news.length)
  for (let page = 2; page <= pageCount; page += 5) {
    const batch = Array.from({ length: Math.min(5, pageCount - page + 1) }, (_, offset) => fetchPage(page + offset))
    for (const result of await Promise.all(batch)) {
      articles.push(...result.news)
    }
  }
  return articles
}

function getHtmlText(node: DefaultTreeAdapterTypes.Node): string {
  if (defaultTreeAdapter.isTextNode(node)) return node.value
  if (!('childNodes' in node)) return ''
  const tag = defaultTreeAdapter.isElementNode(node) ? node.tagName : ''
  if (tag === 'script' || tag === 'style') return ''
  const text = node.childNodes.map(getHtmlText).join('')
  return blockTags.has(tag) ? ` ${text} ` : text
}

function toPlainText(html: string) {
  return getHtmlText(parseFragment(html))
    // XML 1.0 excludes certain control characters and unpaired surrogates.
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseDate(value?: string) {
  if (!value) return undefined
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date
}

export async function generateNewsRss(lang: SupportedLanguage) {
  const articles = await getPublishedNews(lang)
  const siteUrl = getSiteUrl()
  const newsUrl = `${siteUrl}/${lang}/news`
  const feedUrl = `${siteUrl}${getNewsRssPath(lang)}`
  const seenSlugs = new Set<string>()
  const items = articles
    .filter((article) => {
      if (article.is_active === false || !article.slug || seenSlugs.has(article.slug)) return false
      seenSlugs.add(article.slug)
      return true
    })
    .map((article) => ({
      article,
      published: parseDate(article.posting_date) ?? parseDate(article.created_at),
    }))
    .sort((a, b) => (b.published?.getTime() ?? Number.MIN_SAFE_INTEGER) - (a.published?.getTime() ?? Number.MIN_SAFE_INTEGER))
    .map(({ article, published }) => {
      const translation = article.translations?.find((entry) => entry.lang_code === lang)
      const title = toPlainText(translation?.title || article.title || '') || toPlainText(article.slug)
      const description = Array.from(toPlainText(translation?.description || article.description || ''))
      const summary = description.length > 500 ? `${description.slice(0, 499).join('').trimEnd()}…` : description.join('')
      const url = escapeXml(`${newsUrl}/${encodeURIComponent(article.slug)}`)

      // Readers interpret RSS item descriptions as HTML inside the XML text.
      return `    <item>
      <title>${escapeXml(title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>${published ? `
      <pubDate>${published.toUTCString()}</pubDate>` : ''}
      <description>${escapeXml(escapeXml(summary))}</description>
    </item>`
    })

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>AgriGuru Online · ${escapeXml(NEWS_RSS_LABELS[lang])}</title>
    <link>${escapeXml(newsUrl)}</link>
    <description>${escapeXml(SEO_DICTIONARY.news[lang].description)}</description>
    <language>${lang}</language>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="${NEWS_RSS_TYPE}" />
    <ttl>5</ttl>
${items.join('\n')}
  </channel>
</rss>`
}
