import { PageHeader } from '@/components/ui/PageHeader'
import MarketUpdateCard from '@/components/marketUpdates/MarketUpdateCard'
import { Pagination } from '@/components/ui/Pagination'
import ListingFilters from '@/components/shared/ListingFilters'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { MarketUpdatesResponse } from '@/types/marketUpdates'
import { Suspense } from 'react'
import MarketUpdatesGridSkeleton from './MarketUpdatesGridSkeleton'
import { getAssetsUrl, withTimeout } from '@/lib/api-utils';
import { cmsService, MARKET_UPDATES_PAGE_SIZE } from '@/lib/api/cms.service';
import { getDictionary } from '@/app/[lang]/dictionaries';
import { ServerTimeoutRetry } from '@/components/ui/ServerTimeoutRetry';

export async function generateStaticParams() {
  return [{ lang: 'en' }, { lang: 'ar' }, { lang: 'zh' }, { lang: 'fr' }]
}

export const revalidate = 60;

import { getListingCanonicalPath, getListingPageNumber, getStandardMetadata, getSafeLanguage, getSiteUrl, serializeJsonLd } from '@/lib/seo';

export async function generateMetadata(
  props: { params: Promise<{ lang: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }
): Promise<Metadata> {
  const [params, searchParams] = await Promise.all([props.params, props.searchParams]);
  const lang = getSafeLanguage(params?.lang);

  return getStandardMetadata({
    pageKey: 'market_updates',
    pathname: getListingCanonicalPath('market-updates', searchParams),
    lang,
  });
}

/* ---------- Main page component ---------- */
export default async function MarketUpdatesPage(props: {
  params: Promise<{ lang: string }>,
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const params = await props.params;
  const searchParams = await props.searchParams;

  const lang = params.lang || 'en'
  const currentPage = getListingPageNumber(searchParams.page)
  const limit = MARKET_UPDATES_PAGE_SIZE
  const searchQuery = typeof searchParams.search === 'string' ? searchParams.search : undefined

  const data = withTimeout(cmsService.getMarketUpdates(lang, currentPage, limit, searchQuery).catch(() => null), 2500, null)

  // Validate indexable pagination before sending the listing shell.
  if (currentPage > 1 && !searchQuery) {
    const result = await data
    const items = result?.data?.flyers
    if (Array.isArray(items) && items.length === 0) notFound()
  }

  const dict = await getDictionary(lang)

  return (
    <div className="bg-background text-foreground">
      <div className="w-full pad-for-badges">
        <div className="max-w-7xl mx-auto pt-3 pb-5">
          <PageHeader title={dict.header?.market_updates || "Market Updates"} backText={dict.common?.back || "Back"} backHref={`/${lang}#market-updates-section`} />
          <ListingFilters categories={[]} />

          <Suspense key={JSON.stringify([currentPage, searchQuery])} fallback={<MarketUpdatesGridSkeleton />}>
            <MarketUpdatesFeed lang={lang} currentPage={currentPage} limit={limit} data={data} dict={dict} />
          </Suspense>
        </div>
      </div>
    </div>
  )
}

async function MarketUpdatesFeed({ lang, currentPage, limit, data, dict }: {
  lang: string
  currentPage: number
  limit: number
  data: Promise<MarketUpdatesResponse | null>
  dict: Awaited<ReturnType<typeof getDictionary>>
}) {
  const updatesData = await data
  const flyers = updatesData?.data?.flyers || []
  const totalItems = updatesData?.data?.total || 0
  const totalPages = Math.ceil(totalItems / limit)
  const assetsUrl = getAssetsUrl()

  return !updatesData ? (
    <ServerTimeoutRetry
      lang={lang}
      className="my-4"
    />
  ) : flyers.length === 0 ? (
    <div className="text-center py-20 bg-background rounded-2xl border border-dashed border-border mt-2">
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-background border border-border mb-4 text-foreground/75">
        <i className="fa-solid fa-chart-line text-2xl"></i>
      </div>
      <h2 className="text-xl font-semibold text-foreground mb-2">{dict.common?.no_market_updates || "No Market Updates Found"}</h2>
      <p className="text-foreground/80 max-w-md mx-auto">
        {dict.common?.no_market_updates_desc || "We couldn't find any market updates at the moment. Please check back later."}
      </p>
    </div>
  ) : (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 mt-2">
        {flyers.map((flyer, index) => (
          <div key={flyer.id} className="h-full flex flex-col">
            <MarketUpdateCard priority={index === 0} update={flyer} lang={lang} />
          </div>
        ))}
      </div>
      <Pagination currentPage={currentPage} totalPages={totalPages} baseUrl={`/${lang}/market-updates`} />

      {/* JSON-LD Schema */}
      {(() => {
        const siteUrl = getSiteUrl();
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
                "name": dict.header?.market_updates || "Market Updates",
                "item": `${siteUrl}/${lang}/market-updates`
              }
            ]
          },
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            "itemListElement": flyers.map((flyer, index) => ({
              "@type": "ListItem",
              "position": index + 1,
              "item": {
                "@type": "Article",
                "headline": flyer.translations?.find((t: any) => t.lang_code === lang)?.title || flyer.title || flyer.slug,
                "image": [
                  flyer.thumbnail?.startsWith('http')
                    ? flyer.thumbnail
                    : flyer.thumbnail
                      ? `${assetsUrl}/${flyer.thumbnail}`
                      : `${siteUrl}/logo.png`
                ],
                "url": `${siteUrl}/${lang}/market-updates/${flyer.slug}`
              }
            }))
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
