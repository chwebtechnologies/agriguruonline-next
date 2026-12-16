import { getNewsRssPath, NEWS_RSS_LABELS, NEWS_RSS_TYPE } from '@/lib/news-rss-links'
import type { SupportedLanguage } from '@/lib/seo'

export default function NewsRssLink({ lang }: { lang: SupportedLanguage }) {
  return (
    <a
      href={getNewsRssPath(lang)}
      type={NEWS_RSS_TYPE}
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-brand-blue hover:underline"
    >
      <span
        className="inline-flex size-5 shrink-0 items-center justify-center rounded-sm bg-[#ff6600] text-xs text-white"
        aria-hidden="true"
      >
        <i className="fa-solid fa-rss" />
      </span>
      {NEWS_RSS_LABELS[lang]}
    </a>
  )
}
