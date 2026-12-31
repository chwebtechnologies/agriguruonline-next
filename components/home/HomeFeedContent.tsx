import InfiniteNewsCarousel from '@/components/home/InfiniteNewsCarousel'
import InfiniteEventsCarousel from '@/components/home/InfiniteEventsCarousel'
import InfiniteMarketedProductsCarousel from '@/components/home/InfiniteMarketedProductsCarousel'
import InfiniteVideoGalleryCarousel from '@/components/home/InfiniteVideoGalleryCarousel'
import InfiniteMarketUpdatesCarousel from '@/components/home/InfiniteMarketUpdatesCarousel'
import InfiniteParticipationCarousel from '@/components/home/InfiniteParticipationCarousel'
import AssociatePartnersCarousel from '@/components/home/AssociatePartnersCarousel'
import LatestOffersForBuyerSection from '@/components/home/LatestOffersForBuyerSection'
import LatestInquiriesForSellerSection from '@/components/home/LatestInquiriesForSellerSection'
import { Suspense, type ReactNode } from 'react'
import { getHomeFeed } from '@/lib/home-feed'
import FastLink from '@/components/ui/FastLink'
import type { getDictionary } from '@/app/[lang]/dictionaries'

type Dictionary = Awaited<ReturnType<typeof getDictionary>>

function BrowseSection({ href, label }: { href: string; label: string }) {
  return (
    <FastLink href={href} className="mt-4 inline-flex rounded-xl border border-border bg-card px-5 py-2.5 text-sm font-bold hover:bg-muted">
      {label}
    </FastLink>
  )
}

async function FeedItems<T>({ items, render, empty, renderWhenEmpty = false }: {
  items: Promise<T[]>
  render: (items: T[]) => ReactNode | Promise<ReactNode>
  empty?: ReactNode
  renderWhenEmpty?: boolean
}) {
  const results = await items
  return results.length || renderWhenEmpty ? render(results) : empty
}

function FeedSection<T>({ id, analytics, title, description, href, label, items, render }: {
  id: string
  analytics: string
  title: string
  description: string
  href: string
  label: string
  items: Promise<T[]>
  render: (items: T[]) => ReactNode | Promise<ReactNode>
}) {
  const link = <BrowseSection href={href} label={label} />

  return (
    <section id={id} data-analytics-section={analytics} className="w-full pt-6 pb-8 scroll-mt-14 md:scroll-mt-24">
      <div className="max-w-3xl mx-auto text-center px-4">
        <h2 className="relative inline-block mb-4 pb-3 text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-foreground">
          {title}
          <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-1.5 bg-primary rounded-full" />
        </h2>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed text-balance">{description}</p>
      </div>
      <Suspense fallback={
        <div className="mt-5">
          <div aria-hidden="true" className="h-64 rounded-2xl border border-border bg-card motion-safe:animate-pulse" />
          {link}
        </div>
      }>
        <FeedItems items={items} render={render} empty={link} />
      </Suspense>
    </section>
  )
}

export default function HomeFeedContent({ activeLang, dict, imageBaseUrl }: {
  activeLang: string
  dict: Pick<Dictionary, 'home' | 'common'>
  imageBaseUrl: string
}) {
  const feed = getHomeFeed(activeLang)
  const { home } = dict
  const commonDict: Record<string, string | undefined> = dict.common;
  const carouselCopy = { home: dict.home, common: commonDict };
  const common = {
    back: commonDict.back || "Back",
    addProduct: commonDict.add_product || "Add Product",
    buy: commonDict.buy || "Buy",
    sell: commonDict.sell || "Sell",
    inquiry: commonDict.inquiry || "Inquiry",
    loadingPorts: commonDict.loading_ports || "Loading Ports",
    countryOfOrigin: commonDict.country_of_origin || "Country of Origin",
    qualitySpecification: commonDict.quality_specification || "Quality Specification",
    category: commonDict.category || "Category",
    viewDetails: commonDict.view_details || "View Details",
    fobPrice: commonDict.fob_price || "FOB Price",
    inquireNow: commonDict.inquire_now || "Inquire Now",
    perMT: commonDict.per_mt || "/ MT",
    only_buyer_can_buy: commonDict.only_buyer_can_buy || "Only Buyer accounts can purchase products.",
    only_seller_can_sell: commonDict.only_seller_can_sell || "Only Seller accounts can offer products for sale."
  };


  return (
    <div className="[&>section]:[content-visibility:auto] [&>section]:[contain-intrinsic-block-size:auto_420px]">
      <FeedSection
        id="news-section" analytics="news" title={home.news_title} description={home.news_desc}
        href={`/${activeLang}/news`} label={home.view_all_news}
        items={feed.articles}
        render={(articles) => <InfiniteNewsCarousel articles={articles} lang={activeLang} dict={carouselCopy} />}
      />

      <FeedSection
        id="events-section" analytics="events" title={home.events_title} description={home.events_desc}
        href={`/${activeLang}/events`} label={home.view_all_events}
        items={feed.events}
        render={(events) => <InfiniteEventsCarousel events={events} lang={activeLang} dict={carouselCopy} />}
      />

      <FeedSection
        id="marketed-products-section" analytics="marketed_products" title={home.products_title} description={home.products_desc}
        href={`/${activeLang}/marketed-products`} label={home.view_all_products}
        items={feed.products}
        render={async (products) => {
          const { userType } = await feed.viewer
          return (
            <InfiniteMarketedProductsCarousel
              products={products} lang={activeLang} common={common} imageBaseUrl={imageBaseUrl}
              userType={userType} dict={carouselCopy}
            />
          )
        }}
      />

      <Suspense fallback={null}>
        <FeedItems
          renderWhenEmpty
          items={feed.buyerOffers.then((result) => result?.data?.inquiries ?? [])}
          render={async (offers) => {
            const { userType, isLoggedIn, isMember } = await feed.viewer
            if (isMember && userType === 'seller') return null
            return (
              <LatestOffersForBuyerSection
                offers={offers} lang={activeLang} imageBaseUrl={imageBaseUrl} userType={userType} isLoggedIn={isLoggedIn} dict={dict}
              />
            )
          }}
        />
      </Suspense>

      <Suspense fallback={null}>
        <FeedItems
          renderWhenEmpty
          items={feed.sellerInquiries.then((result) => result?.data?.inquiries ?? [])}
          render={async (inquiries) => {
            const { userType, isLoggedIn, isMember } = await feed.viewer
            if (isMember && userType === 'buyer') return null
            return (
              <LatestInquiriesForSellerSection
                inquiries={inquiries} lang={activeLang} imageBaseUrl={imageBaseUrl} userType={userType} isLoggedIn={isLoggedIn} dict={dict}
              />
            )
          }}
        />
      </Suspense>

      <FeedSection
        id="video-gallery-section" analytics="video_gallery" title={home.video_title} description={home.video_desc}
        href={`/${activeLang}/video-gallery`} label={home.view_all_videos}
        items={feed.mediaVideos}
        render={(videos) => <InfiniteVideoGalleryCarousel videos={videos} lang={activeLang} imageBaseUrl={imageBaseUrl} dict={carouselCopy} />}
      />

      <FeedSection
        id="market-updates-section" analytics="market_updates" title={home.updates_title} description={home.updates_desc}
        href={`/${activeLang}/market-updates`} label={home.view_all_market_updates}
        items={feed.marketUpdates}
        render={(updates) => <InfiniteMarketUpdatesCarousel updates={updates} lang={activeLang} dict={carouselCopy} />}
      />

      <FeedSection
        id="participation-gallery-section" analytics="participation_gallery" title={home.participation_title} description={home.participation_desc}
        href={`/${activeLang}/participation-gallery`} label={home.view_all_participation}
        items={feed.participationCategories}
        render={(categories) => <InfiniteParticipationCarousel categories={categories} lang={activeLang} dict={carouselCopy} />}
      />

      <Suspense fallback={null}>
        <FeedItems items={feed.associatePartners} render={(partners) => (
          <section data-analytics-section="associate_partners" id="associate-partners-section" className="w-full pt-6 pb-8 border-t border-border/40 scroll-mt-14 md:scroll-mt-24">
            <div className="max-w-3xl mx-auto text-center px-4 mb-4">
              <h2 className="relative inline-block pb-3 text-2xl sm:text-3xl font-black tracking-tight text-foreground">
                {home.partners_title}
                <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-1.5 bg-primary rounded-full" />
              </h2>
              <p className="mt-4 text-sm sm:text-base text-muted-foreground leading-relaxed text-balance">{home.partners_desc}</p>
            </div>
            <AssociatePartnersCarousel partners={partners} />
          </section>
        )} />
      </Suspense>
    </div>
  )
}
