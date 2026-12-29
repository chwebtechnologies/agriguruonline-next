import { PageHeader } from '@/components/ui/PageHeader'
import EventCard from '@/components/events/EventCard'
import { Pagination } from '@/components/ui/Pagination'
import ListingCategoryFilters from '@/components/shared/ListingCategoryFilters'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { EventsResponse } from '@/types/events'
import { getCategories } from '@/lib/category'
import { Suspense } from 'react'
import { getDictionary } from '@/app/[lang]/dictionaries'
import { cmsService, EDITORIAL_PAGE_SIZE } from '@/lib/api/cms.service';
import { getAssetsUrl } from '@/lib/api-utils';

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
    pageKey: 'events',
    pathname: getListingCanonicalPath('events', searchParams),
    lang,
  });
}

/* ---------- Skeleton Component for Events Cards Feed ---------- */
function EventsFeedGridSkeleton() {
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

/* ---------- Events Feed Component ---------- */
async function EventsFeed({ lang, currentPage, limit, category, data, dict }: {
  lang: string
  currentPage: number
  limit: number
  category: Promise<Awaited<ReturnType<typeof getCategories>>[number] | undefined>
  data: Promise<EventsResponse | null>
  dict: Awaited<ReturnType<typeof getDictionary>>
}) {
  const [matchedCategory, eventsData] = await Promise.all([category, data])

  if (!eventsData) {
    return (
      <ServerTimeoutRetry
        lang={lang}
        className="my-4"
      />
    )
  }

  const eventsList = eventsData?.data?.events || []
  const totalItems = eventsData?.data?.total || 0
  const totalPages = Math.ceil(totalItems / limit)

  if (eventsList.length === 0) {
    return (
      <div className="text-center py-20 bg-background rounded-2xl border border-dashed border-border mt-2">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-background border border-border mb-4 text-foreground/75">
          <i className="fa-regular fa-calendar-days text-2xl"></i>
        </div>
        <h2 className="text-xl font-semibold text-foreground mb-2">{dict.common?.no_search_results_found_for ? dict.common.no_search_results_found_for.replace('for', '').trim() : "No Events Found"}</h2>
        <p className="text-foreground/80 max-w-md mx-auto">
          We couldn&apos;t find any events at the moment. Please check back later.
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5 mt-2">
        {eventsList.map((eventItem: any, index: number) => (
          <div key={eventItem.id} className="h-full flex flex-col">
            <EventCard priority={index === 0} event={eventItem} lang={lang} />
          </div>
        ))}
      </div>
      <Pagination currentPage={currentPage} totalPages={totalPages} baseUrl={`/${lang}/events`} />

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
                "name": dict.header?.events || "Events",
                "item": `${siteUrl}/${lang}/events`
              },
              ...(matchedCategory ? [{
                "@type": "ListItem",
                "position": 3,
                "name": matchedCategory.translations?.find((t: any) => t.lang_code === lang)?.name || matchedCategory.name,
                "item": `${siteUrl}/${lang}/events?category=${matchedCategory.slug}`
              }] : [])
            ]
          },
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            "itemListElement": eventsList.map((eventItem: any, index: number) => {
              const startIso = eventItem.start_date ? new Date(eventItem.start_date).toISOString() : new Date().toISOString();
              const endIso = eventItem.end_date ? new Date(eventItem.end_date).toISOString() : startIso;
              return {
                "@type": "ListItem",
                "position": index + 1,
                "item": {
                  "@type": "Event",
                  "name": eventItem.translations?.find((t: any) => t.lang_code === lang)?.title || eventItem.title,
                  "description": eventItem.translations?.find((t: any) => t.lang_code === lang)?.description || "",
                  "startDate": startIso,
                  "endDate": endIso,
                  "eventStatus": `https://schema.org/Event${eventItem.status === 'UPCOMING' ? 'Scheduled' : eventItem.status === 'PAST' ? 'MovedOnline' : 'Scheduled'}`,
                  "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
                  "location": {
                    "@type": "Place",
                    "name": (eventItem.translations?.find((t: any) => t.lang_code === lang)?.location || eventItem.location) || "Venue to be announced",
                    "address": {
                      "@type": "PostalAddress",
                      "addressLocality": (eventItem.translations?.find((t: any) => t.lang_code === lang)?.location || eventItem.location) || "TBA"
                    }
                  },
                  "image": [
                    eventItem.thumbnail?.startsWith('http')
                      ? eventItem.thumbnail
                      : eventItem.thumbnail
                        ? `${assetsBase}/${eventItem.thumbnail.replace(/^\//, '')}`
                        : `${siteUrl}/logo.png`
                  ],
                  "url": `${siteUrl}/${lang}/events/${eventItem.slug}`
                }
              };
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
export default async function LatestEventsPage(props: {
  params: Promise<{ lang: string }>,
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  const lang = getSafeLanguage(params.lang)

  const currentPage = getListingPageNumber(searchParams.page)
  const limit = EDITORIAL_PAGE_SIZE
  const searchQuery = typeof searchParams.search === 'string' ? searchParams.search : undefined
  const categorySlug = typeof searchParams.category === 'string' ? searchParams.category : undefined
  
  const categories = getCategories(lang).catch(() => [])
  const category = categorySlug ? categories.then((list) => list.find((item) => item.slug === categorySlug)) : Promise.resolve(undefined)
  const data = withTimeout(category.then((match) => cmsService.getLatestEvents({ lang, page: currentPage, limit, search: searchQuery, categoryId: match?.id })).catch(() => null), 2500, null)

  // Validate indexable pagination before sending the listing shell.
  if (currentPage > 1 && !searchQuery && !categorySlug) {
    const result = await data
    const items = result?.data?.events
    if (Array.isArray(items) && items.length === 0) notFound()
  }

  const dict = await getDictionary(lang)

  const pageTitle = dict.header?.latest_events || "Latest Events"

  return (
    <div className="bg-background text-foreground">
      <div className="w-full pad-for-badges">
        <div className="max-w-7xl mx-auto pt-3 pb-5">
          <PageHeader title={pageTitle} backText={dict.common?.back || "Back"} backHref={`/${lang}#events-section`} />
          <Suspense fallback={<div aria-hidden="true" className="h-12" />}>
            <ListingCategoryFilters categories={categories} lang={lang} />
          </Suspense>
          <Suspense
            key={`${lang}-${currentPage}-${categorySlug || ''}-${searchQuery || ''}`}
            fallback={<EventsFeedGridSkeleton />}
          >
            <EventsFeed
              lang={lang}
              currentPage={currentPage}
              limit={limit}
              category={category}
              data={data}
              dict={dict}
            />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
