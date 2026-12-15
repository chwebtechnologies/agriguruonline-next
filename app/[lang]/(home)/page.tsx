import { getDictionary } from '../dictionaries'
import { lang } from 'next/root-params'
import { getHomeHeroSlides, type HomeHeroSlide } from '@/components/home/home-hero-slides'
import { getAssetsUrl } from '@/lib/api-utils'
import type { Metadata } from 'next'
import { getStandardMetadata, getSafeLanguage, getSiteUrl, SEO_DICTIONARY, serializeJsonLd } from '@/lib/seo'
import WatchlistSection from '@/components/home/WatchlistSection'
import WatchlistSectionSkeleton from '@/components/home/WatchlistSectionSkeleton'
import HomeFeedContent from '@/components/home/HomeFeedContent'
import { Suspense } from 'react'

type HomeDictionary = Awaited<ReturnType<typeof getDictionary>>

function HomeSchema({ lang, dict, slides }: {
  lang: ReturnType<typeof getSafeLanguage>
  dict: HomeDictionary
  slides: HomeHeroSlide[]
}) {
  const siteUrl = getSiteUrl()
  const homepageUrl = `${siteUrl}/${lang}`
  const applicationId = `${siteUrl}/#webapplication`
  const { home, about, common } = dict
  const { title, description } = SEO_DICTIONARY.home[lang]
  const sections = [
    { id: 'market-watchlist', name: home.watchlist_title, description: home.watchlist_desc },
    { id: 'news-section', name: home.news_title, description: home.news_desc },
    { id: 'events-section', name: home.events_title, description: home.events_desc },
    { id: 'marketed-products-section', name: home.products_title, description: home.products_desc },
    { id: 'market-updates-section', name: home.updates_title, description: home.updates_desc },
    { id: 'video-gallery-section', name: home.video_title, description: home.video_desc },
    { id: 'participation-gallery-section', name: home.participation_title, description: home.participation_desc },
  ]
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${siteUrl}/#organization`,
        'name': 'AgriGuru Online',
        'url': siteUrl,
        'logo': {
          '@type': 'ImageObject',
          'url': `${siteUrl}/logo.png`,
          'caption': 'AgriGuru Online Logo'
        },
        'description': 'B2B platform for global agricultural commodity trading and market intelligence.',
        'contactPoint': {
          '@type': 'ContactPoint',
          'contactType': 'customer service',
          'availableLanguage': ['en', 'ar', 'zh', 'fr']
        },
        'sameAs': [
          'https://www.linkedin.com/company/agriguru-online',
          'https://twitter.com/agriguruonline',
          'https://www.facebook.com/agriguruonline'
        ]
      },
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        'url': siteUrl,
        'name': 'AgriGuru Online',
        'publisher': {
          '@id': `${siteUrl}/#organization`
        }
      },
      {
        '@type': 'WebApplication',
        '@id': applicationId,
        'name': 'AgriGuru Online',
        'url': homepageUrl,
        'description': about.hero_desc1,
        'applicationCategory': 'BusinessApplication',
        'provider': { '@id': `${siteUrl}/#organization` },
        'featureList': [
          home.watchlist_title,
          home.commodity_price_charts,
          home.ocean_freight_charts,
          home.commodity_catalog,
          home.products_title,
          common.latest_offers_for_buyer,
          common.latest_inquiries_for_seller,
          home.reports_title,
          home.updates_title,
        ]
      },
      {
        '@type': 'WebPage',
        '@id': `${homepageUrl}#webpage`,
        'url': homepageUrl,
        'name': title,
        'description': description,
        'inLanguage': lang,
        'isPartOf': { '@id': `${siteUrl}/#website` },
        'mainEntity': { '@id': applicationId },
        'about': { '@id': `${siteUrl}/#organization` },
        'hasPart': [
          {
            '@type': 'WebPageElement',
            '@id': `${homepageUrl}#homepage-banners`,
            'hasPart': slides.map((slide) => ({
              '@type': 'WebPageElement',
              '@id': `${homepageUrl}#${slide.id}`,
              'name': slide.title,
              'alternativeHeadline': slide.subtitle,
              'description': slide.description,
            })),
          },
          ...sections.map(({ id, name, description }) => ({
            '@type': 'WebPageElement',
            '@id': `${homepageUrl}#${id}`,
            'name': name,
            'description': description,
          })),
        ]
      }
    ]
  }

  return (
    <script
      id="schema-org"
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
    />
  )
}

export async function generateMetadata(
  props: { params?: Promise<{ lang: string }> }
): Promise<Metadata> {
  const params = props.params ? await props.params : undefined;
  const activeLang = getSafeLanguage(params?.lang)

  return getStandardMetadata({
    pageKey: 'home',
    pathname: '',
    lang: activeLang,
  })
}

export default async function LocalizedHomePage() {
  const rawLang = await lang()
  const activeLang = getSafeLanguage(rawLang)
  const dict = await getDictionary(activeLang)
  const slides = getHomeHeroSlides(activeLang, dict)
  const imageBaseUrl = getAssetsUrl().replace(/\/?$/, '/')

  return (
    <>
      <section data-analytics-section="market_watchlist" id="market-watchlist" className="w-full pt-1 md:pt-6 pb-2 scroll-mt-14 md:scroll-mt-24">
        <div className="max-w-3xl mx-auto text-center px-4">
          <div className="inline-block mb-4">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-foreground relative pb-3">
              {dict?.home?.watchlist_title || 'Market Watchlist'}
              <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-1.5 bg-primary rounded-full"></span>
            </h2>
          </div>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed text-balance w-full max-w-4xl mx-auto line-clamp-2">
            {dict?.home?.watchlist_desc || 'Easily track FOB, CNF/CFR, and CIF product prices. Monitor live Ocean Port-to-Port freight rates to stay updated on global market trends effortlessly.'}
          </p>
        </div>
        <Suspense fallback={<WatchlistSectionSkeleton dict={dict} />}>
          <WatchlistSection dict={{ home: dict.home, common: dict.common }} lang={activeLang} />
        </Suspense>
      </section>

      <HomeFeedContent
        activeLang={activeLang}
        dict={{ home: dict.home, common: dict.common }}
        imageBaseUrl={imageBaseUrl}
      />
      <HomeSchema lang={activeLang} dict={dict} slides={slides} />
    </>
  )
}
