import { getSiteUrl } from './seo-policy'
import type { SupportedLanguage } from './seo'

export const NEWS_RSS_TYPE = 'application/rss+xml'

export const NEWS_RSS_LABELS = {
  en: 'News RSS Feed',
  ar: 'خلاصة الأخبار RSS',
  zh: '新闻 RSS 订阅',
  fr: 'Flux RSS des actualités',
} satisfies Record<SupportedLanguage, string>

export function getNewsRssPath(lang: SupportedLanguage) {
  return `/${lang}/news/rss.xml`
}

export function getNewsRssAlternateTypes(lang: SupportedLanguage) {
  return {
    [NEWS_RSS_TYPE]: [{
      url: `${getSiteUrl()}${getNewsRssPath(lang)}`,
      title: NEWS_RSS_LABELS[lang],
    }],
  }
}
