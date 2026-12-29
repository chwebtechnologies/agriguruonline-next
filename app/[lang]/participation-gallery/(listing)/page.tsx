import { PageHeader } from '@/components/ui/PageHeader'
import ParticipationGalleryCard from '@/components/participation-gallery/ParticipationGalleryCard'
import ParticipationGalleryGridSkeleton from '@/components/participation-gallery/ParticipationGalleryGridSkeleton'
import { Pagination } from '@/components/ui/Pagination'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getDictionary } from '@/app/[lang]/dictionaries'
import type { ParticipationCategoriesResponse } from '@/types/participationGallery'
import { cache, Suspense } from 'react'
import { cmsService } from '@/lib/api/cms.service'
import { withTimeout } from '@/lib/api-utils'

const PAGE_LIMIT = 12

export async function generateStaticParams() {
  return [{ lang: 'en' }, { lang: 'ar' }, { lang: 'zh' }, { lang: 'fr' }]
}

export const revalidate = 60;

import { getListingCanonicalPath, getListingPageNumber, getStandardMetadata, getSafeLanguage, getSiteUrl, serializeJsonLd } from '@/lib/seo';

export async function generateMetadata(
  props: { params: Promise<{ lang: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }
): Promise<Metadata> {
  const params = await props.params;
  const lang = getSafeLanguage(params?.lang);

  return getStandardMetadata({
    pageKey: 'participation_gallery',
    pathname: getListingCanonicalPath('participation-gallery', await props.searchParams ?? {}),
    lang,
  });
}

/* ---------- Async component that fetches and renders participation category grid ---------- */
async function ParticipationGalleryGrid({
  lang,
  page,
}: {
  lang: string
  page: number
}) {
  const data = await withTimeout(
    cmsService.getParticipationCategories(lang, page, PAGE_LIMIT),
    2500,
    null
  )
  const pageCategories = data?.data?.categories
  if (page > 1 && Array.isArray(pageCategories) && pageCategories.length === 0) notFound()

  const categories = pageCategories || []
  const totalCategories = data?.data?.total_categories || 0
  const totalPages = Math.ceil(totalCategories / PAGE_LIMIT)

  if (categories.length === 0) {
    return (
      <div className="text-center py-20 bg-card rounded-2xl border border-dashed border-border mt-3">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-background border border-border mb-4 text-foreground/75">
          <i className="fa-solid fa-images text-2xl"></i>
        </div>
        <h2 className="text-xl font-bold text-foreground mb-2">No Albums Found</h2>
        <p className="text-foreground/80 max-w-md mx-auto text-sm">
          We couldn&apos;t find any participation albums on this page. Please check back later.
        </p>
      </div>
    )
  }

  return (
    <>
      {/* Grid of Square Participation Albums */}
      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5 mt-2">
        {categories.map((category, index) => (
          <ParticipationGalleryCard
            key={category.category_id || category.slug}
            category={category}
            lang={lang}
            priority={index === 0}
          />
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          baseUrl={`/${lang}/participation-gallery`}
        />
      )}
    </>
  )
}

/* ---------- Main page component ---------- */
export default async function ParticipationGalleryPage(props: {
  params: Promise<{ lang: string }>
  searchParams?: Promise<{ page?: string }>
}) {
  const params = await props.params
  const searchParams = props.searchParams ? await props.searchParams : {}
  const lang = params.lang || 'en'
  const page = getListingPageNumber(searchParams.page)
  const siteUrl = getSiteUrl()
  const dict = await getDictionary(lang as any)
  const pageTitle = dict.header?.participation_gallery || 'Participation Gallery'
  
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      '@id': `${siteUrl}/${lang}/participation-gallery/#webpage`,
      name: `${pageTitle} - AgriGuru Online`,
      description:
        'Photo albums and exhibition memories from AgriGuru Online\'s participation in global agricultural trade conferences and events.',
      url: `${siteUrl}/${lang}/participation-gallery`,
      isPartOf: {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        name: 'AgriGuru Online',
        url: siteUrl,
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      '@id': `${siteUrl}/${lang}/participation-gallery/#breadcrumb`,
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: `${siteUrl}/${lang}`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: pageTitle,
          item: `${siteUrl}/${lang}/participation-gallery`,
        },
      ],
    },
  ]

  return (
    <div className="bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <div className="w-full pad-for-badges">
        <div className="max-w-7xl mx-auto pt-3 pb-5">
          <PageHeader title="Participation Gallery" backText="Back" backHref={`/${lang}#participation-gallery-section`} />

          <Suspense key={`${lang}-${page}`} fallback={<ParticipationGalleryGridSkeleton />}>
            <ParticipationGalleryGrid lang={lang} page={page} />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
