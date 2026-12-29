
import { PageHeader } from '@/components/ui/PageHeader'
import MarketReportCard from '@/components/marketReports/MarketReportCard'
import { Pagination } from '@/components/ui/Pagination'
import ListingFilters from '@/components/shared/ListingFilters'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getMarketReportCard, getMarketReportCatalog, parseMarketReports } from '@/lib/market-reports'
import { Suspense } from 'react'
import { getCategories } from '@/lib/category'
import { getDictionary } from '../../dictionaries'

export async function generateStaticParams() {
  return [{ lang: 'en' }, { lang: 'ar' }, { lang: 'zh' }, { lang: 'fr' }]
}

import { getListingCanonicalPath, getListingPageNumber, getStandardMetadata, getSafeLanguage, getSiteUrl, getTextExcerpt, serializeJsonLd } from '@/lib/seo';

export async function generateMetadata(
  props: { params: Promise<{ lang: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }
): Promise<Metadata> {
  const params = await props.params;
  const lang = getSafeLanguage(params?.lang);

  return getStandardMetadata({
    pageKey: 'market_reports',
    pathname: getListingCanonicalPath('market-reports', await props.searchParams ?? {}),
    lang,
  });
}



import { cmsService } from '@/lib/api/cms.service'

/* ---------- Skeleton shown during Suspense ---------- */
function MarketReportsGridSkeleton() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 lg:gap-5 mt-2">
      {[...Array(10)].map((_, i) => (
        <div
          key={i}
          className="flex flex-col rounded-2xl bg-card border border-border overflow-hidden h-full shadow-xs animate-pulse"
        >
          <div className="w-full aspect-[3/4] bg-muted border-b border-border"></div>
          <div className="px-3 py-3 sm:px-4 sm:py-4 flex flex-col flex-grow">
            <div className="flex items-center justify-between mb-2">
              <div className="w-14 h-4 rounded bg-muted"></div>
              <div className="w-16 h-3 rounded bg-muted"></div>
            </div>
            <div className="w-full h-4 rounded bg-muted mb-1.5"></div>
            <div className="w-3/4 h-4 rounded bg-muted mb-3"></div>
            <div className="flex-grow"></div>
            <div className="flex items-center justify-between mt-auto border-t border-border pt-3">
              <div className="w-20 h-4 rounded bg-muted"></div>
              <div className="w-6 h-6 rounded-full bg-muted"></div>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

import { withTimeout } from '@/lib/api-utils'
import { ServerTimeoutRetry } from '@/components/ui/ServerTimeoutRetry'

/* ---------- Async component that fetches and renders market reports grid ---------- */
async function MarketReportsGrid({ lang, page, limit, search, categoryId, readLabel }: {
  lang: string
  page: number
  limit: number
  search?: string
  categoryId?: string
  readLabel: string
}) {
  const [response, catalog] = await Promise.all([
    withTimeout(cmsService.getMarketReports({ lang, page, limit, search, categoryId }), 2500, null),
    withTimeout(getMarketReportCatalog(lang), 2500, null),
  ])
  const result = parseMarketReports(response)
  if (page > 1 && !search && !categoryId && result?.reports.length === 0) notFound()
  if (!result || !catalog) return <ServerTimeoutRetry lang={lang} className="my-4" />

  const reports = result.reports.flatMap((report) => {
    const card = report && getMarketReportCard(report, lang, catalog)
    return card ? [card] : []
  })
  const totalPages = Math.ceil((result.total ?? reports.length) / limit)

  if (reports.length === 0) {
    return (
      <div className="text-center py-20 bg-background rounded-2xl border border-dashed border-border mt-2">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-background border border-border mb-4 text-foreground/75">
          <i className="fa-solid fa-file-pdf text-2xl"></i>
        </div>
        <h2 className="text-xl font-semibold text-foreground mb-2">No Market Reports Found</h2>
        <p className="text-foreground/80 max-w-md mx-auto">
          We couldn&apos;t find any market reports at the moment. Please check back later.
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 lg:gap-5 mt-2">
        {reports.map((report, index) => (
          <div key={report.id} className="h-full flex flex-col">
            <MarketReportCard priority={index === 0} report={report} lang={lang} readLabel={readLabel} />
          </div>
        ))}
      </div>
      <Pagination currentPage={page} totalPages={totalPages} baseUrl={`/${lang}/market-reports`} />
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
                "name": "Home",
                "item": `${siteUrl}/${lang}`
              },
              {
                "@type": "ListItem",
                "position": 2,
                "name": "Market Reports",
                "item": `${siteUrl}/${lang}/market-reports`
              }
            ]
          },
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            "itemListElement": reports.map((report, index) => {
              return {
                "@type": "ListItem",
                "position": index + 1,
                "item": {
                  "@type": "Article",
                  "headline": report.title,
                  "description": getTextExcerpt(report.description, 160),
                  "url": `${siteUrl}${report.href}`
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
export default async function MarketReportsPage(props: { 
  params: Promise<{ lang: string }>,
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const params = await props.params;
  const lang = params.lang || 'en'

  const searchParams = await props.searchParams;
  
  const currentPage = getListingPageNumber(searchParams.page)
  const limit = 20
  const searchQuery = typeof searchParams.search === 'string' ? searchParams.search : undefined
  const categoryQuery = typeof searchParams.category === 'string' ? searchParams.category : undefined
  

  // Fetch categories & dictionary in parallel
  const [apiCategories, dict] = await Promise.all([
    getCategories(lang).catch(() => []),
    getDictionary(lang)
  ]);
  
  let categoryId = undefined;
  if (categoryQuery && apiCategories) {
    const selectedCat = apiCategories.find((c: any) => c.slug === categoryQuery);
    if (selectedCat) {
      categoryId = (selectedCat as any).id || (selectedCat as any)._id;
    }
  }

  const filterCategories = apiCategories.map((c: any) => ({
    slug: c.slug,
    name: c.name
  }))

  return (
    <div className="bg-background text-foreground">
      <div className="w-full pad-for-badges">
        <div className="max-w-7xl mx-auto pt-3 pb-5">
          <PageHeader title={dict.header?.market_reports || "Market Reports"} backText={dict.common?.back || "Back"} backHref={`/${lang}`} />
          <ListingFilters categories={filterCategories} />
          <Suspense key={`${lang}-${currentPage}-${searchQuery || ''}-${categoryId || ''}`} fallback={<MarketReportsGridSkeleton />}>
            <MarketReportsGrid lang={lang} page={currentPage} limit={limit} search={searchQuery} categoryId={categoryId} readLabel={dict.common.read_report} />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
