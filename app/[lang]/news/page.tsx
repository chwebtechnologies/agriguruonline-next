import { PageHeader } from '@/components/ui/PageHeader'
import NewsCard from '@/components/news/NewsCard'
import { Pagination } from '@/components/ui/Pagination'
import ListingFilters from '@/components/shared/ListingFilters'
import type { Metadata } from 'next'
import type { NewsResponse } from '@/types/news'
import { getCategories } from '@/lib/category'
import { cache, Suspense } from 'react'
import { getDictionary } from '@/app/[lang]/dictionaries'
import { cmsService } from '@/lib/api/cms.service'
import { getAssetsUrl } from '@/lib/api-utils'
import { getStandardMetadata, getSafeLanguage, getSiteUrl, serializeJsonLd } from '@/lib/seo'

export async function generateStaticParams() {
  return [{ lang: 'en' }, { lang: 'ar' }, { lang: 'zh' }, { lang: 'fr' }]
}

export const revalidate = 60;

export async function generateMetadata(
  props: { params: Promise<{ lang: string }> }
): Promise<Metadata> {
  const params = await props.params;
  const lang = getSafeLanguage(params?.lang);

  return getStandardMetadata({
    pageKey: 'news',
    pathname: 'news',
    lang,
  });
}

/* ---------- Skeleton Component for News Cards Feed ---------- */
function NewsFeedGridSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 mt-2">
      {[...Array(8)].map((_, i) => (
        <div key={i} className="flex flex-col gap-2 rounded-2xl border border-border p-3 animate-pulse bg-card">
          <div className="w-full aspect-[4/3] bg-muted rounded-xl"></div>
          <div className="h-4 bg-muted w-3/4 mt-2 rounded"></div>
          <div className="h-4 bg-muted w-1/2 rounded"></div>
          <div className="h-3 bg-muted w-1/4 mt-auto rounded"></div>
        </div>
      ))}
    </div>
  )
}

import { withTimeout } from '@/lib/api-utils'
import { ServerTimeoutRetry } from '@/components/ui/ServerTimeoutRetry'

/* ---------- News Feed Component ---------- */
async function NewsFeed({ lang, currentPage, limit, searchQuery, categoryId, matchedCategory, dict }: any) {
  const newsData = await withTimeout(
    cmsService.getLatestNews({ lang, page: currentPage, limit, search: searchQuery, categoryId }).catch(() => null),
    2500,
    null
  )

  if (!newsData) {
    return (
      <ServerTimeoutRetry
        lang={lang}
        className="my-4"
      />
    )
  }

  const articles = newsData?.data?.news || []
  const totalItems = newsData?.data?.total || 0
  const totalPages = Math.ceil(totalItems / limit)

  if (articles.length === 0) {
    return (
      <div className="text-center py-20 bg-background rounded-2xl border border-dashed border-border mt-2">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-background border border-border mb-4 text-foreground/75">
          <i className="fa-regular fa-newspaper text-2xl"></i>
        </div>
        <h2 className="text-xl font-semibold text-foreground mb-2">{dict.common?.no_search_results_found_for ? dict.common.no_search_results_found_for.replace('for', '').trim() : "No News Found"}</h2>
        <p className="text-foreground/80 max-w-md mx-auto">
          We couldn&apos;t find any latest news articles at the moment. Please check back later.
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 mt-2">
        {articles.map((article: any, index: number) => (
          <div key={article.id} className="h-full flex flex-col">
            <NewsCard priority={index < 6} article={article} lang={lang} />
          </div>
        ))}
      </div>
      <Pagination currentPage={currentPage} totalPages={totalPages} baseUrl={`/${lang}/news`} />

      {/* JSON-LD Schema */}
      {(() => {
        const siteUrl = getSiteUrl();
        const assetsBase = getAssetsUrl().replace(/\/$/, '');
        const schema = [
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
              ...(matchedCategory ? [{
                "@type": "ListItem",
                "position": 3,
                "name": matchedCategory.name,
                "item": `${siteUrl}/${lang}/news?category=${matchedCategory.slug}`
              }] : [])
            ]
          },
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            "itemListElement": articles.map((article: any, index: number) => {
              const publishedTime = article.posting_date || article.created_at
              const modifiedTime = article.updated_at || article.posting_date || article.created_at
              const pubIso = publishedTime ? new Date(publishedTime).toISOString() : new Date().toISOString()
              const modIso = modifiedTime ? new Date(modifiedTime).toISOString() : pubIso
              const authorName = article.translations?.find((t: any) => t.lang_code === lang)?.source || article.source || "AgriGuru Editorial Team"

              return {
                "@type": "ListItem",
                "position": index + 1,
                "item": {
                  "@type": "NewsArticle",
                  "headline": article.translations?.find((t: any) => t.lang_code === lang)?.title || article.title || article.slug,
                  "description": (article.translations?.find((t: any) => t.lang_code === lang)?.description || article.description || '').replace(/<[^>]+>/g, '').trim().slice(0, 160),
                  "image": [
                    article.thumbnail?.startsWith('http')
                      ? article.thumbnail
                      : article.thumbnail
                        ? `${assetsBase}/${article.thumbnail.replace(/^\//, '')}`
                        : `${siteUrl}/logo.png`
                  ],
                  "datePublished": pubIso,
                  "dateModified": modIso,
                  "author": {
                    "@type": "Organization",
                    "name": authorName
                  },
                  "publisher": {
                    "@type": "Organization",
                    "name": "AgriGuru Online",
                    "logo": {
                      "@type": "ImageObject",
                      "url": `${siteUrl}/logo.png`
                    }
                  },
                  "url": `${siteUrl}/${lang}/news/${article.slug}`
                }
              }
            })
          }
        ];

        return (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
          />
        );
      })()}
    </>
  )
}

/* ---------- Main page component ---------- */
export default async function LatestNewsPage(props: {
  params: Promise<{ lang: string }>,
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  const lang = getSafeLanguage(params.lang)

  const page = typeof searchParams.page === 'string' ? parseInt(searchParams.page, 10) : 1
  const currentPage = !isNaN(page) && page > 0 ? page : 1
  const limit = 12
  const searchQuery = typeof searchParams.search === 'string' ? searchParams.search : undefined
  const categorySlug = typeof searchParams.category === 'string' ? searchParams.category : undefined
  
  const [dict, apiCategories] = await Promise.all([
    getDictionary(lang).catch(() => ({} as any)),
    getCategories(lang).catch(() => [])
  ]);

  const matchedCategory = categorySlug
    ? apiCategories.find(cat => cat.slug === categorySlug)
    : undefined
  const categoryId = matchedCategory?.id

  const categoryOptions = apiCategories
    .filter(cat => cat.is_active !== false)
    .map(cat => ({ slug: cat.slug, name: cat.name }))

  const pageTitle = dict.header?.latest_news || "Latest News"

  return (
    <div className="bg-background text-foreground">
      <div className="w-full pad-for-badges">
        <div className="max-w-7xl mx-auto pt-3 pb-5">
          <PageHeader title={pageTitle} backText={dict.common?.back || "Back"} backHref={`/${lang}#news-section`} />
          <ListingFilters categories={categoryOptions} />
          <Suspense 
            key={`${lang}-${currentPage}-${categorySlug || ''}-${searchQuery || ''}`} 
            fallback={<NewsFeedGridSkeleton />}
          >
            <NewsFeed 
              lang={lang} 
              currentPage={currentPage} 
              limit={limit} 
              searchQuery={searchQuery} 
              categoryId={categoryId} 
              matchedCategory={matchedCategory} 
              dict={dict} 
            />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
