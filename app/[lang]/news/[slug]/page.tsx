import { getEditorialDescription } from '@/lib/editorial-metadata'
import { formatSeoTitle } from '@/lib/seo-text'
import type { Metadata } from 'next'
import { getDictionary } from '@/app/[lang]/dictionaries'
import { cache, Suspense } from 'react'
import RelatedContentSkeleton from '@/components/ui/RelatedContentSkeleton'
import { notFound } from 'next/navigation'
import Link from '@/components/ui/FastLink'
import { sanitizePageContent } from '@/lib/content-html'
import { PageHeader } from '@/components/ui/PageHeader'
import { ShareButton } from '@/components/ui/ShareButton'
import { getAssetsUrl, withTimeout } from '@/lib/api-utils'
import ImageWithSkeleton from '@/components/ui/ImageWithSkeleton'
import type { NewsArticle, NewsResponse } from '@/types/news'
import ArticleAudioPlayer from '@/components/news/ArticleAudioPlayer'
import NewsAuthorCard, { decodeHtmlEntities } from '@/components/news/NewsAuthorCard'

export const revalidate = 60;

import { cmsService, type NewsDetail } from '@/lib/api/cms.service'
import { getArticleDates, getNewsContent, isLocalizedNews } from '@/lib/news-article'
import { getSafeLanguage, getSiteUrl, getTextExcerpt, serializeJsonLd, type SupportedLanguage } from '@/lib/seo'
import { PRODUCTION_APEX_HOSTNAME } from '@/lib/seo-policy'
import { getNewsRssAlternateTypes } from '@/lib/news-rss-links'

const getArticlePage = cache(async (slug: string, lang: SupportedLanguage) => {
  const [article, english] = lang === 'en'
    ? [await cmsService.getNewsDetail(slug, lang), null]
    : await Promise.all([
        cmsService.getNewsDetail(slug, lang),
        cmsService.getNewsDetail(slug, 'en').catch(() => null),
      ])
  if (!article || article.is_active === false) notFound()

  const language = lang !== 'en' && english && english.is_active !== false && english.id === article.id &&
    !isLocalizedNews(article, english, lang) ? 'en' : lang
  const canonical = `${getSiteUrl()}/${language}/news/${encodeURIComponent(slug)}`

  return { article, language, canonical }
})

function articleAuthor(article: NewsDetail, lang: SupportedLanguage) {
  const name = decodeHtmlEntities(article.author?.name).trim()
  if (!name) return undefined

  const slug = article.author?.slug?.trim()
  const path = slug ? `/${lang}/author/${encodeURIComponent(slug)}` : undefined
  const url = path ? `${getSiteUrl()}${path}` : undefined
  return { name, slug, path, url }
}

function getArticleImage(article: NewsDetail) {
  const image = article.image || article.thumbnail
  if (!image) return undefined
  const url = resolveAuthorImage(image, `${getAssetsUrl()}/`)
  return url ?? undefined
}

function getSourceUrl(value: string | undefined, canonical: string) {
  if (!value) return undefined
  try {
    const source = new URL(value)
    if (source.protocol !== 'https:' && source.protocol !== 'http:') return undefined
    const sourceHost = source.hostname.replace(/^www\./, '')
    const siteHost = new URL(canonical).hostname.replace(/^www\./, '')
    if (sourceHost === siteHost || sourceHost === PRODUCTION_APEX_HOSTNAME) {
      const path = source.pathname.replace(/^\/(en|ar|fr|zh)(?=\/|$)/, '').replace(/\/+$/, '')
      if (!path || path === '/news' || path === '/membership' || path === '/membership-plan' ||
          path === '/become-member' || path === new URL(canonical).pathname.replace(/^\/(en|ar|fr|zh)/, '')) return undefined
    }
    return source.href
  } catch {
    return undefined
  }
}

export async function generateMetadata(
  props: { params: Promise<{ lang: string; slug: string }> }
): Promise<Metadata> {
  const params = await props.params
  const lang = getSafeLanguage(params.lang)
  const slug = params.slug
  
  const { article, language, canonical } = await getArticlePage(slug, lang)
  const { title, description: rawDescription } = getNewsContent(article, language)

  const cleanDescription = getEditorialDescription('news', language, title, rawDescription, language === 'en' ? article.meta_description : undefined)
  const imageUrl = getArticleImage(article) ?? `${getSiteUrl()}/social-preview/news.png`
  const { published: publishedTime, modified: modifiedTime } = getArticleDates(article)
  const author = articleAuthor(article, language)

  return {
    title: { absolute: formatSeoTitle(title, language, false) },
    description: cleanDescription,
    keywords: article.meta_keywords ? article.meta_keywords.split(',').map(k => k.trim()) : [title, 'AgriGuru', 'Agriculture News', 'Commodities'],
    authors: author ? [{ name: author.name, url: author.url }] : [],
    robots: { 'max-image-preview': 'large' },
    creator: 'AgriGuru Online',
    publisher: 'AgriGuru Online',
    openGraph: {
      title,
      description: cleanDescription,
      url: canonical,
      siteName: 'AgriGuru Online',
      images: [
        {
          url: imageUrl,
          alt: title,
        },
      ],
      locale: language,
      type: 'article',
      publishedTime,
      modifiedTime,
      authors: author ? [author.name] : undefined,
      section: article.categories?.[0]?.name || 'Agriculture News',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: cleanDescription,
      images: [imageUrl],
      creator: '@AgriGuruOnline',
      site: '@AgriGuruOnline',
    },
    // Article language alternates are emitted by the news archive sitemap.
    alternates: { canonical, types: getNewsRssAlternateTypes(lang) },
  }
}

// Editorial content formatter
function formatEditorialContent(htmlContent: string, dict?: any): string {
  if (!htmlContent) return ''
  
  let formatted = htmlContent
    .replace(/<p>\s*(<br\s*\/?>|&nbsp;|\s)*\s*<\/p>/gi, '')
    .replace(/(<br\s*\/?>\s*){2,}/gi, '<br />')

  const forTradersStr = dict?.for_traders || "For Traders"
  const forExportersStr = dict?.for_exporters || "For Exporters"
  const forImportersStr = dict?.for_importers || "For Importers"
  const keyRiskStr = dict?.key_risk || "Key Risk"

  // Format "For Traders:"
  formatted = formatted.replace(
    /<p>(\s*<strong>)?(\s*For Traders:)(\s*<\/strong>)?([\s\S]*?)<\/p>/gi,
    `<div class="editorial-callout callout-traders">
      <div class="callout-label"><i class="fa-solid fa-chart-line"></i> ${forTradersStr}</div>
      <p class="callout-text">$4</p>
    </div>`
  )

  // Format "For Exporters:"
  formatted = formatted.replace(
    /<p>(\s*<strong>)?(\s*For Exporters:)(\s*<\/strong>)?([\s\S]*?)<\/p>/gi,
    `<div class="editorial-callout callout-exporters">
      <div class="callout-label"><i class="fa-solid fa-ship"></i> ${forExportersStr}</div>
      <p class="callout-text">$4</p>
    </div>`
  )

  // Format "For Importers:"
  formatted = formatted.replace(
    /<p>(\s*<strong>)?(\s*For Importers:)(\s*<\/strong>)?([\s\S]*?)<\/p>/gi,
    `<div class="editorial-callout callout-importers">
      <div class="callout-label"><i class="fa-solid fa-boxes-packing"></i> ${forImportersStr}</div>
      <p class="callout-text">$4</p>
    </div>`
  )

  // Format "Key Risk:"
  formatted = formatted.replace(
    /<p>(\s*<strong>)?(\s*Key Risk:)(\s*<\/strong>)?([\s\S]*?)<\/p>/gi,
    `<div class="editorial-callout callout-risk">
      <div class="callout-label"><i class="fa-solid fa-triangle-exclamation"></i> ${keyRiskStr}</div>
      <p class="callout-text">$4</p>
    </div>`
  )

  // Strip redundant legacy "Source: Click here" text from article body so it doesn't show duplicate or circular links
  formatted = formatted.replace(/<p>\s*Source:\s*(<a[^>]*>)?\s*Click here\s*(<\/a>)?\s*<\/p>/gi, '')

  return formatted.trim()
}

async function RelatedNews({ lang, slug, categoryId, imageBaseUrl }: {
  lang: string
  slug: string
  categoryId?: string
  imageBaseUrl: string
}) {
  let allLatestNews = await withTimeout(cmsService.getOtherNews(lang, categoryId, 6).catch(() => []), 2000, [])
  let otherNewsList = allLatestNews.filter(item => item.slug !== slug)

  if (otherNewsList.length === 0 && categoryId) {
    allLatestNews = await withTimeout(cmsService.getOtherNews(lang, undefined, 6).catch(() => []), 2000, [])
    otherNewsList = allLatestNews.filter(item => item.slug !== slug)
  }

  otherNewsList = otherNewsList.slice(0, 5)

  if (otherNewsList.length === 0) return null

  return (
    <aside className="grid-area-other w-full max-w-full min-w-0 mt-6 md:mt-0 md:h-full md:min-h-[340px]">
      <div className="bg-card rounded-2xl border border-border p-3 sm:p-4 md:p-5 shadow-xs space-y-3 sm:space-y-3.5 overflow-hidden flex flex-col md:h-full md:min-h-[340px] md:max-h-[720px]">
        <div className="flex items-center justify-between pb-2 border-b border-border shrink-0">
          <h2
            className="text-[15px] sm:text-lg font-bold text-foreground tracking-tight flex items-center gap-2"

          >
            <span className="flex items-center justify-center w-6 h-6 rounded-md bg-muted text-foreground/80 text-xs border border-border/60">
              <i className="fa-regular fa-newspaper"></i>
            </span>
            Other News
          </h2>
          <Link
            href={`/${lang}/news`}
            className="text-xs font-bold text-foreground/80 hover:text-brand-blue hover:underline flex items-center gap-1 transition-colors"
          >
            View All
            <i className="fa-solid fa-chevron-right text-[10px]"></i>
          </Link>
        </div>

        {/* Scrollable list on desktop when content card is tall */}
        <div className="space-y-2.5 sm:space-y-3 md:flex-1 md:overflow-y-auto md:pr-1 custom-scrollbar min-h-0">
          {otherNewsList.map((newsItem) => {
            const itemTitle = newsItem.title || newsItem.slug
            const itemDesc = getTextExcerpt(newsItem.description || '', 160)
            const itemImg = newsItem.thumbnail?.startsWith('http')
              ? newsItem.thumbnail
              : `${imageBaseUrl}${newsItem.thumbnail}`

            const itemPostDate = new Date(newsItem.posting_date)
            const itemDateFormatted = itemPostDate.toLocaleDateString(lang === 'ar' ? 'ar-EG' : lang === 'fr' ? 'fr-FR' : 'en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric'
            })

            return (
              <Link
                key={newsItem.id}
                href={`/${lang}/news/${newsItem.slug}`}
                className="group flex flex-col p-2.5 sm:p-3 rounded-xl bg-background/50 hover:bg-muted/60 transition-all border border-border/70 hover:border-brand-blue/40 overflow-hidden"
              >
                {/* Top Content: Thumbnail on Left, Title & Description on Right */}
                <div className="flex flex-row gap-2.5 sm:gap-3.5 items-start">
                  {/* 3:2 Ratio Image */}
                  <div className="relative w-[95px] min-[360px]:w-[110px] sm:w-[130px] min-w-[95px] min-[360px]:min-w-[110px] sm:min-w-[130px] aspect-[3/2] rounded-lg overflow-hidden shrink-0 border border-border bg-muted/40">
                    <ImageWithSkeleton
                      src={itemImg}
                      alt={itemTitle}
                      title={itemTitle}
                      fill
                      optimizeEditorialMedia
                      sizes="(max-width: 640px) 110px, 130px"
                      className="object-cover"
                    />
                  </div>

                  {/* Title & Description */}
                  <div className="flex-1 min-w-0 space-y-1">
                    <h3 className="text-[13px] min-[360px]:text-[14px] font-bold text-foreground line-clamp-2 leading-snug group-hover:text-brand-blue transition-colors">
                      {itemTitle}
                    </h3>
                    {itemDesc && (
                      <p className="text-[11.5px] min-[360px]:text-[12px] sm:text-[12.5px] text-foreground/75 line-clamp-2 leading-relaxed text-left">
                        {itemDesc}
                      </p>
                    )}
                  </div>
                </div>

                {/* Full-Width Footer: 100% Horizontal Alignment for Date and Read More */}
                <div className="flex items-center justify-between gap-2 pt-2 mt-2 border-t border-border/50 text-[11px] sm:text-xs">
                  {/* Date with High-Contrast Visible Color */}
                  <div className="flex items-center gap-1.5 font-semibold text-foreground/80">
                    <i className="fa-regular fa-calendar-days text-[11px] text-foreground/70 shrink-0"></i>
                    <time dateTime={newsItem.posting_date}>{itemDateFormatted}</time>
                  </div>

                  {/* Read More Aligned with Theme Blue */}
                  <div className="flex items-center gap-1 font-bold text-sky-700 dark:text-sky-400 shrink-0 group-hover:underline">
                    <span>Read More<span className="sr-only">: {itemTitle}</span></span>
                    <i className="fa-solid fa-arrow-right text-[8px] sm:text-[9px] group-hover:translate-x-1 transition-transform" aria-hidden="true"></i>
                  </div>
                </div>
              </Link>
            )
          })}
        </div>
      </div>
    </aside>
  )
}

function resolveAuthorImage(src: string | undefined, imageBaseUrl: string) {
  if (!src) return null
  return src.startsWith('http') ? src : `${imageBaseUrl}${src.replace(/^\/+/, '')}`
}

async function ArticleAuthor({ author, slug, name, imageBaseUrl, lang }: {
  author: NewsDetail['author']
  slug?: string
  name: string
  imageBaseUrl: string
  lang: string
}) {
  const authorDetail = slug
    ? await withTimeout(cmsService.getAuthorDetail(slug).catch(() => null), 2000, null)
    : null
  const rawAuthorBio = authorDetail?.short_description || authorDetail?.long_description || author?.short_description || ''
  const authorBio = decodeHtmlEntities(rawAuthorBio.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()

  const authorImage = resolveAuthorImage(
    authorDetail?.image || authorDetail?.thumbnail || author?.image || author?.thumbnail,
    imageBaseUrl
  )

  return (
    <div className="grid-area-author w-full max-w-full min-w-0 mt-6 md:mt-0">
      <NewsAuthorCard
        name={name}
        bio={authorBio}
        slug={slug}
        image={authorImage}
        lang={lang}
      />
    </div>
  )
}

async function NewsDetailContent({ lang, slug, page }: {
  lang: SupportedLanguage
  slug: string
  page: Awaited<ReturnType<typeof getArticlePage>>
}) {
  const { article, canonical, language } = page
  const dict = await getDictionary(lang)
  const { title, description: rawContent, source } = getNewsContent(article, lang)
  const formattedContent = formatEditorialContent(rawContent, dict.common)
  const sourceName = source || article.source?.trim()
  const sourceUrl = getSourceUrl(article.source_url, canonical)
  const categoryName = article.categories?.[0]?.name
  const imageBaseUrl = `${getAssetsUrl()}/`
  const articleImage = getArticleImage(article)
  const imageUrl = articleImage ?? '/logo.webp'

  const { published: publishedIso, modified: modifiedIso } = getArticleDates(article)
  const postDate = publishedIso ? new Date(publishedIso) : undefined
  const dateFormat = new Intl.DateTimeFormat(lang, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })
  const formattedDate = postDate && dateFormat.format(postDate)
  const formattedTime = postDate?.toLocaleTimeString(lang, {
    hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'UTC', timeZoneName: 'short',
  })
  const formattedUpdatedDate = publishedIso && modifiedIso && modifiedIso !== publishedIso
    ? dateFormat.format(new Date(modifiedIso))
    : undefined

  const plainText = rawContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  const wordCount = plainText ? plainText.split(' ').length : 0
  const readingTime = Math.max(1, Math.ceil(wordCount / 200))
  const siteUrl = getSiteUrl()
  const author = articleAuthor(article, language)

  return (
    <>
      <PageHeader title={dict.header?.news || "Latest News"} backText={dict.common?.back || "Back"} backHref={`/${lang}/news`} headingTag="div" />
      <div className="mt-1 sm:mt-1.5 w-full max-w-full overflow-hidden">

            {/* Screen Reader Only H1 to enforce descending heading hierarchy for Accessibility & SEO */}

            <div className="responsive-layout-grid gap-y-0 md:gap-y-6 md:gap-x-6 lg:gap-x-8 items-start w-full max-w-full">
              
              {/* FEATURED IMAGE */}
              <div className="grid-area-image w-full max-w-full min-w-0 space-y-4">
                {/* Featured Image Card - Top rounded, Bottom WITHOUT curve (flat) */}
                <div className="bg-card rounded-t-2xl rounded-b-none md:rounded-2xl border border-border border-b-0 md:border-b p-2 sm:p-2.5 shadow-xs overflow-hidden">
                  <div className="relative w-full aspect-[3/2] rounded-t-xl rounded-b-none overflow-hidden bg-muted/40">
                    <ImageWithSkeleton
                      src={imageUrl}
                      alt={title}
                      title={title}
                      fill
                      priority
                      optimizeEditorialMedia
                      sizes="(min-width: 1280px) 600px, (min-width: 768px) 50vw, 100vw"
                      className="object-cover"
                    />
                    {categoryName && (
                      <div className="absolute top-2.5 left-2.5 bg-black/60 backdrop-blur-sm transform-gpu text-white text-[11px] font-bold px-2.5 py-1 rounded-lg border border-white/10 flex items-center gap-1.5 pointer-events-none">
                        <i className="fa-solid fa-tag text-[9px] text-sky-300"></i>
                        {categoryName}
                      </div>
                    )}
                  </div>
                  
                  {/* Below Image: Publish Date, Time & Share with "Share" Text (Touch-to-touch edge alignment) */}
                  <div className="flex items-center justify-between gap-1 sm:gap-3 px-0.5 sm:px-1 pt-2.5 pb-0.5 w-full max-w-full overflow-hidden">
                    <div className="flex items-center gap-1.5 sm:gap-2.5 text-foreground min-w-0 flex-1 flex-wrap">
                      {publishedIso && <div className="inline-flex items-center gap-1 min-[380px]:gap-1.5 text-[12px] min-[360px]:text-[13px] sm:text-[14px] leading-none shrink-0">
                        <i className="fa-regular fa-calendar-days text-[12.5px] min-[360px]:text-[14px] sm:text-[15px] text-foreground/70 shrink-0"></i>
                        <span className="font-bold text-foreground shrink-0">Published:</span>
                        <time dateTime={publishedIso} className="font-medium text-foreground whitespace-nowrap">
                          {formattedDate}
                          {formattedTime && <span className="hidden md:inline">{` at ${formattedTime}`}</span>}
                        </time>
                      </div>}
                      {formattedUpdatedDate && (
                        <>
                          <span className="text-border hidden sm:inline">•</span>
                          <div className="inline-flex items-center gap-1 text-[12px] min-[360px]:text-[13px] sm:text-[14px] leading-none shrink-0 text-foreground/80">
                            <span className="font-bold text-foreground shrink-0">Updated:</span>
                            <time dateTime={modifiedIso} className="font-medium text-foreground whitespace-nowrap">
                              {formattedUpdatedDate}
                            </time>
                          </div>
                        </>
                      )}
                      <span className="text-border hidden md:inline">•</span>
                      {/* Reading Time: Desktop Only */}
                      <div className="hidden md:inline-flex items-center gap-1.5 text-[13px] sm:text-[14px] font-medium px-2 py-0.5 rounded-md bg-muted text-foreground/80 whitespace-nowrap shrink-0 border border-border/60 leading-none">
                        <i className="fa-regular fa-clock text-xs sm:text-sm text-foreground/75"></i>
                        <span>{readingTime} min read</span>
                      </div>
                    </div>

                    {/* Share Button (Entire text and icon are directly clickable) */}
                    <ShareButton 
                      title={title} 
                      url={`/${lang}/news/${slug}`} 
                      label="Share"
                      className="inline-flex items-center gap-1 min-[380px]:gap-1.5 text-[12px] min-[360px]:text-[13px] sm:text-[14px] font-bold text-foreground hover:text-brand-blue transition-colors shrink-0 leading-none cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* AUTHOR CARD (Responsive: under content, above other news; Desktop: between image and other news) */}
              {author && (
                <Suspense fallback={null}>
                  <ArticleAuthor
                    author={article.author}
                    slug={author.slug}
                    name={author.name}
                    imageBaseUrl={imageBaseUrl}
                    lang={language}
                  />
                </Suspense>
              )}

              {/* ARTICLE CONTENT (Mobile: Middle, Desktop: Right Column, matches layout) */}
              <article data-analytics-article lang={language} className="grid-area-content w-full max-w-full min-w-0 bg-card rounded-b-2xl rounded-t-none md:rounded-2xl border border-border p-4 sm:p-7 md:p-8 shadow-xs flex flex-col overflow-hidden self-start md:h-auto">
                
                {/* Title with minimal bottom margin for flush player placement */}
                <h1 
                  className="article-title text-xl sm:text-2xl md:text-[25px] font-bold text-foreground mb-1.5 pb-2 border-b border-border leading-[1.3] tracking-tight"
                >
                  {title}
                </h1>

                {author && (
                  <p className="mb-2 text-sm text-foreground/80">
                    <span className="font-semibold">Author: </span>
                    {author.path ? (
                      <Link href={author.path} className="text-brand-blue hover:underline">
                        {author.name}
                      </Link>
                    ) : author.name}
                  </p>
                )}

                {/* AUDIO PLAYER (Text to Speech with lady voice, scrub bar, 10s forward/backward & speed controls) */}
                <ArticleAudioPlayer
                  title={title}
                  content={rawContent}
                  lang={language}
                  contentType="news"
                  label={dict.common?.listen_news || "Listen to this news now"}
                />

                <div 
                  className="editorial-body prose prose-sm sm:prose-base dark:prose-invert max-w-none prose-img:rounded-xl prose-img:shadow-sm prose-a:text-brand-blue hover:prose-a:text-blue-500 prose-headings:text-foreground prose-p:text-foreground/80 prose-p:text-justify leading-relaxed tracking-wide"
                  dangerouslySetInnerHTML={{ __html: sanitizePageContent(formattedContent, title) }}
                />

                {(sourceName || sourceUrl) && (
                  <div className="mt-4 pt-3 border-t border-border flex flex-wrap gap-2 text-sm text-foreground/80">
                    <span className="font-semibold">Source:</span>
                    {sourceUrl ? (
                      <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="text-brand-blue hover:underline">
                        {sourceName || new URL(sourceUrl).hostname}
                      </a>
                    ) : sourceName}
                  </div>
                )}
              </article>

              <Suspense fallback={<RelatedContentSkeleton />}>
                <RelatedNews lang={lang} slug={slug} categoryId={article.categories?.[0]?.id} imageBaseUrl={imageBaseUrl} />
              </Suspense>

            </div>
          </div>

          {/* JSON-LD Schema */}
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: serializeJsonLd([
                {
                  "@context": "https://schema.org",
                  "@type": "BreadcrumbList",
                  "itemListElement": [
                    {
                      "@type": "ListItem",
                      "position": 1,
                      "name": dict.navigation?.home || "Home",
                      "item": `${siteUrl}/${lang}`
                    },
                    {
                      "@type": "ListItem",
                      "position": 2,
                      "name": dict.header?.news || "News",
                      "item": `${siteUrl}/${lang}/news`
                    },
                    {
                      "@type": "ListItem",
                      "position": 3,
                      "name": title,
                      "item": canonical
                    }
                  ]
                },
                {
                  "@context": "https://schema.org",
                  "@type": "NewsArticle",
                  "mainEntityOfPage": {
                    "@type": "WebPage",
                    "@id": canonical
                  },
                  "headline": title,
                  "image": articleImage ? [articleImage] : undefined,
                  "datePublished": publishedIso,
                  "dateModified": modifiedIso,
                  "inLanguage": language,
                  "author": author ? [{ "@type": "Person", name: author.name, url: author.url }] : undefined,
                  "publisher": {
                    "@type": "Organization",
                    "name": "AgriGuru Online",
                    "logo": {
                      "@type": "ImageObject",
                      "url": `${siteUrl}/logo.png`
                    }
                  },
                  "description": article.meta_description || plainText.substring(0, 160),
                  "about": [
                    ...(article.categories?.map(cat => ({
                      "@type": "Thing",
                      "name": cat.name
                    })) || []),
                    { "@type": "Thing", "name": "B2B Agri Commodity Trading" },
                    { "@type": "Thing", "name": "Global Agriculture Import Export" },
                    { "@type": "Thing", "name": "Commodity Market News" }
                  ],
                  "articleBody": plainText.substring(0, 5000), // Limiting to prevent massive payload
                  "wordCount": wordCount,
                  "articleSection": categoryName || "Agriculture News",
                  "keywords": article.meta_keywords || "AgriGuru, Agriculture News, Commodities"
                }
              ])
            }}
          />
    </>
  )
}

export default async function NewsDetailPage(props: { params: Promise<{ lang: string; slug: string }> }) {
  const params = await props.params
  const { slug } = params
  const lang = getSafeLanguage(params.lang)
  const page = await getArticlePage(slug, lang)

  return (
    <div className="bg-background text-foreground">
      <div className="w-full pad-for-badges">
        <div className="max-w-7xl mx-auto pt-3 pb-5">
          {/* Scoped CSS for World-Class Typography & Fluid Justification */}
          <style dangerouslySetInnerHTML={{ __html: `
            .responsive-layout-grid {
              display: grid;
              grid-template-columns: minmax(0, 1fr);
              grid-template-areas: 
                "image"
                "content"
                "author"
                "other";
              width: 100%;
              max-width: 100%;
            }
            @media (min-width: 768px) {
              .responsive-layout-grid {
                grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
                grid-template-rows: auto auto 1fr;
                grid-template-areas: 
                  "image content"
                  "author content"
                  "other content";
              }
            }
            .grid-area-image { grid-area: image; min-width: 0; max-width: 100%; }
            .grid-area-author { grid-area: author; min-width: 0; max-width: 100%; }
            .grid-area-content { grid-area: content; min-width: 0; max-width: 100%; }
            .grid-area-other { grid-area: other; min-width: 0; max-width: 100%; }

            .custom-scrollbar::-webkit-scrollbar {
              width: 4px;
            }
            .custom-scrollbar::-webkit-scrollbar-track {
              background: transparent;
            }
            .custom-scrollbar::-webkit-scrollbar-thumb {
              background: var(--border);
              border-radius: 9999px;
            }
            .custom-scrollbar::-webkit-scrollbar-thumb:hover {
              background: var(--foreground);
              opacity: 0.3;
            }

            .article-title {
              text-align: justify !important;
              text-justify: inter-word !important;
              text-align-last: left !important;
              word-break: break-word;
              overflow-wrap: break-word;
            }

            .editorial-body {
              font-size: 16px;
              font-weight: 500;
              line-height: 1.85;
              color: var(--foreground);
              -webkit-font-smoothing: antialiased;
              -moz-osx-font-smoothing: grayscale;
              word-break: break-word;
              overflow-wrap: break-word;
              word-wrap: break-word;
              max-width: 100%;
              text-align: justify !important;
              text-justify: inter-word !important;
              text-align-last: left !important;
              text-align-last: start !important;
            }

            .editorial-body p,
            .editorial-body div,
            .editorial-body span,
            .editorial-body li {
              text-align: justify !important;
              text-justify: inter-word !important;
              text-align-last: left !important;
              text-align-last: start !important;
            }

            .editorial-body p {
              margin-bottom: 1.25rem;
              line-height: 1.85;
              font-weight: 500;
              color: var(--foreground);
              hyphens: auto;
              -webkit-hyphens: auto;
              word-break: break-word;
              overflow-wrap: break-word;
            }

            .editorial-body p:last-child {
              margin-bottom: 0 !important;
            }

            [dir="rtl"] .editorial-body,
            [dir="rtl"] .editorial-body p,
            [dir="rtl"] .editorial-body div,
            [dir="rtl"] .editorial-body span,
            [dir="rtl"] .editorial-body li,
            [dir="rtl"] .article-title {
              text-align-last: right !important;
            }

            .editorial-callout {
              margin: 1.3rem 0;
              padding: 0.9rem 1.15rem;
              border-radius: 0.875rem;
              background: var(--muted);
              border: 1px solid var(--border);
              box-shadow: 0 1px 2px rgba(0,0,0,0.03);
              word-break: break-word;
              overflow-wrap: break-word;
              max-width: 100%;
            }

            .editorial-callout .callout-label {
              display: flex;
              align-items: center;
              gap: 0.5rem;
              font-size: 0.875rem;
              font-weight: 700;
              margin-bottom: 0.35rem;
              color: var(--foreground);
            }

            .editorial-callout .callout-text {
              font-size: 0.925rem !important;
              line-height: 1.7 !important;
              margin: 0 !important;
              text-align: justify !important;
              text-justify: inter-word !important;
              text-align-last: left !important;
              word-break: break-word;
              overflow-wrap: break-word;
            }

            .callout-traders {
              border-left: 3.5px solid var(--brand-blue) !important;
            }
            .callout-traders .callout-label {
              color: var(--foreground);
            }

            .callout-exporters {
              border-left: 3.5px solid var(--brand-green) !important;
            }
            .callout-exporters .callout-label {
              color: var(--foreground);
            }

            .callout-importers {
              border-left: 3.5px solid #f59e0b !important;
            }
            .callout-importers .callout-label {
              color: var(--foreground);
            }

            .callout-risk {
              border-left: 3.5px solid var(--brand-red) !important;
            }
            .callout-risk .callout-label {
              color: var(--foreground);
            }
          `}} />
          <NewsDetailContent lang={lang} slug={slug} page={page} />
        </div>
      </div>
    </div>
  )
}
