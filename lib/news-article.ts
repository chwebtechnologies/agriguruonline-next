import type { SupportedLanguage } from '@/lib/seo'
import type { NewsTranslation } from '@/types/news'

type NewsContent = {
  title: string
  description: string
  translations?: NewsTranslation[]
}

export function getNewsContent(article: NewsContent, lang: SupportedLanguage) {
  const translation = article.translations?.find((entry) => entry.lang_code === lang)
  return {
    title: translation?.title?.trim() || article.title?.trim() || '',
    description: translation?.description?.trim() || article.description?.trim() || '',
    source: translation?.source?.trim(),
  }
}

function comparableBody(html: string) {
  return html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ').replace(/\s+/g, ' ').trim()
}

export function isLocalizedNews(article: NewsContent, englishArticle: NewsContent, lang: SupportedLanguage) {
  const localized = getNewsContent(article, lang)
  const english = getNewsContent(englishArticle, 'en')
  const body = comparableBody(localized.description)
  return Boolean(localized.title && body && body !== comparableBody(english.description))
}

function isoDate(value?: string) {
  if (!value) return undefined
  const timestamp = Date.parse(value)
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : undefined
}

export function getArticleDates(article: { posting_date?: string; created_at?: string; updated_at?: string }) {
  const published = isoDate(article.posting_date) ?? isoDate(article.created_at)
  const updated = isoDate(article.updated_at)
  return { published, modified: published && updated && updated >= published ? updated : published }
}
