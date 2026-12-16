
import { PageHeader } from '@/components/ui/PageHeader'
import MarketReportCard from '@/components/marketReports/MarketReportCard'
import { Pagination } from '@/components/ui/Pagination'
import ListingFilters from '@/components/shared/ListingFilters'
import type { Metadata } from 'next'
import type { MarketReportItem } from '@/types/marketReports'
import { cache, Suspense } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getCategories } from '@/lib/category'
import { ForceLogout } from '@/components/auth/ForceLogout'
import { getDictionary } from '../dictionaries'

export async function generateStaticParams() {
  return [{ lang: 'en' }, { lang: 'ar' }, { lang: 'zh' }, { lang: 'fr' }]
}

import { getStandardMetadata, getSafeLanguage, getSiteUrl, getTextExcerpt, serializeJsonLd } from '@/lib/seo';

export async function generateMetadata(
  props: { params: Promise<{ lang: string }> }
): Promise<Metadata> {
  const params = await props.params;
  const lang = getSafeLanguage(params?.lang);

  return getStandardMetadata({
    pageKey: 'market_reports',
    pathname: 'market-reports',
    lang,
  });
}



import { cmsService } from '@/lib/api/cms.service'
import { getValidAuthToken } from '@/lib/auth-token'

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
async function MarketReportsGrid({ lang, page, apiLimit, displayLimit, search, token, categoryId, dict }: {
  lang: string
  page: number
  apiLimit: number
  displayLimit: number
  search?: string
  token?: string
  categoryId?: string
  dict: any
}) {
  const reportsData = await withTimeout(
    cmsService.getMarketReports({ lang, page, limit: apiLimit, search, token, categoryId }).catch(() => null),
    2500,
    null
  )

  if (!reportsData) {
    return (
      <ServerTimeoutRetry
        lang={lang}
        className="my-4"
      />
    )
  }
  
  // Try to safely extract array of reports and total
  let reports = (reportsData?.data as any)?.market_reports || (reportsData?.data as any) || []
  if (!Array.isArray(reports)) {
    reports = []
  }
  
  const totalItems = (reportsData?.data as any)?.total || reports.length || 0
  const totalPages = Math.ceil(totalItems / displayLimit)

  // Slice the array to display exactly 20 (displayLimit) records
  reports = reports.slice(0, displayLimit)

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

  const sanitizeReport = (report: any) => {
    if (!report) return null;
    return {
      ...report,
      id: report.id || report._id,
      _id: report.id || report._id,
      title: report.title || report.subject_title,
      subject_title: report.subject_title || report.title,
      description: report.description || report.page_description,
      page_description: report.page_description || report.description,
      category: report.category || report.categories?.[0] || report.category_name,
      category_name: report.category_name || (typeof report.category === 'string' ? report.category : report.category?.name),
      publish_date: report.publish_date || report.created_at || report.report_date || report.date,
      created_at: report.created_at || report.publish_date || report.date,
      date: report.date || report.publish_date || report.created_at,
      id_no: report.id_no || report.report_no,
      thumbnail: report.thumbnail || report.image,
      image: report.image || report.thumbnail,
      file: report.file || report.file_url || report.pdf_file,
      file_url: report.file_url || report.file || report.pdf_file,
      translations: Array.isArray(report.translations) ? report.translations.map((t: any) => ({
        lang_code: t.lang_code,
        title: t.title || t.subject_title,
        subject_title: t.subject_title || t.title,
        description: t.description
      })) : []
    };
  };

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 lg:gap-5 mt-2">
        {reports.map(sanitizeReport).filter(Boolean).map((report: any, index: number) => (
          <div key={report.id || report._id || `report-${index}`} className="h-full flex flex-col">
            <MarketReportCard priority={index === 0} report={report} lang={lang} dict={dict} isLoggedIn={!!token} />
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
            "itemListElement": reports.map((report: MarketReportItem, index: number) => {
              const translation = Array.isArray(report.translations)
                ? report.translations.find((entry) => entry.lang_code === lang)
                : undefined
              const title = translation?.title || translation?.subject_title || report.subject_title || report.title || "Report"
              const description = [translation?.description, report.description, report.page_description]
                .map((value) => typeof value === 'string' ? getTextExcerpt(value, 160) : '')
                .find(Boolean)
              return {
                "@type": "ListItem",
                "position": index + 1,
                "item": {
                  "@type": "Article",
                  "headline": title,
                  "description": description,
                  "url": `${siteUrl}/${lang}/market-reports`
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
  const token = (await getValidAuthToken()) || undefined;
  
  const params = await props.params;
  const lang = params.lang || 'en'

  const searchParams = await props.searchParams;
  
  const page = typeof searchParams.page === 'string' ? parseInt(searchParams.page, 10) : 1
  const currentPage = !isNaN(page) && page > 0 ? page : 1
  const apiLimit = 25 // Limit as per API requirement
  const displayLimit = 20
  const searchQuery = typeof searchParams.search === 'string' ? searchParams.search : undefined
  const categoryQuery = typeof searchParams.category === 'string' ? searchParams.category : undefined
  

  // Fetch categories & dictionary in parallel
  const [apiCategories, dict] = await Promise.all([
    getCategories(lang).catch(() => []),
    getDictionary(lang).catch(() => ({} as any))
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
          <Suspense key={`${lang}-${currentPage}-${categoryId || ''}`} fallback={<MarketReportsGridSkeleton />}>
            <MarketReportsGrid lang={lang} page={currentPage} apiLimit={apiLimit} displayLimit={displayLimit} search={searchQuery} token={token} categoryId={categoryId} dict={dict.common} />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
