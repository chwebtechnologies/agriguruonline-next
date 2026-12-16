import type { Metadata, Viewport } from 'next'
import Script from 'next/script'
import { notFound } from 'next/navigation'
import Header from '@/components/layout/Header'
import { HeaderGuestSkeleton } from '@/components/layout/HeaderGuest'
import dynamic from 'next/dynamic'
const Footer = dynamic(() => import('@/components/layout/Footer'))
import AnnouncementBar from '@/components/layout/AnnouncementBar'
import NavigationProgress from '@/components/ui/NavigationProgress'
import PageContentSkeleton from '@/components/ui/PageContentSkeleton'
import { Suspense } from 'react'
import { Toaster } from 'sonner'
import ServiceWorkerRegister from '@/components/ui/ServiceWorkerRegister'
import { getDictionary } from '@/app/[lang]/dictionaries'
import { getAssetsUrl } from '@/lib/api-utils'
import { getSafeLanguage, getSiteUrl, isValidLanguage, SEO_DICTIONARY } from '@/lib/seo'
import { NotificationProvider } from '@/components/providers/NotificationProvider'
import { NotificationPermissionPopup } from '@/components/modals/NotificationPermissionPopup'
import GuestAppPromo from '@/components/modals/GuestAppPromo'
import { ThemeProvider } from '@/components/providers/ThemeProvider'
import OfflineNotification from '@/components/layout/OfflineNotification'
import Analytics from '@/components/analytics/Analytics'
import { analyticsEnabled } from '@/lib/analytics-consent'

import '../globals.css'
import '../inter.css'

export async function generateMetadata(props: {
  params: Promise<{ lang: string }>
}): Promise<Metadata> {
  const params = await props.params
  const activeLang = getSafeLanguage(params?.lang)
  const siteUrl = getSiteUrl()
  const seo = SEO_DICTIONARY.root[activeLang]

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: seo.title,
      template: '%s | AgriGuru Online',
    },
    description: seo.description,
    keywords: seo.keywords,
    authors: [{ name: 'AgriGuru Online', url: siteUrl }],
    creator: 'AgriGuru Online',
    publisher: 'AgriGuru Online',
    openGraph: {
      type: 'website',
      siteName: 'AgriGuru Online',
      title: seo.title,
      description: seo.description,
      locale: activeLang,
      images: [
        {
          url: `${siteUrl}/social-preview/homepage.jpeg`,
          secureUrl: `${siteUrl}/social-preview/homepage.jpeg`,
          width: 700,
          height: 368,
          alt: 'AgriGuru Online',
          type: 'image/jpeg',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: seo.title,
      description: seo.description,
      images: [`${siteUrl}/social-preview/homepage.jpeg`],
      site: '@AgriGuruOnline',
      creator: '@AgriGuruOnline',
    },
    icons: {
      icon: '/logo-128.png',
      apple: '/logo.png',
    },
    manifest: '/manifest.json',
  }
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default async function LocalizedRootLayout(props: {
  children: React.ReactNode,
  params: Promise<{ lang: string }>
}) {
  const { children } = props;
  const { lang: activeLang } = await props.params
  // Missing build assets must not stream through the localized page fallback.
  if (!isValidLanguage(activeLang)) notFound()
  const dir = activeLang === 'ar' ? 'rtl' : 'ltr'

  const rawDict = await getDictionary(activeLang)

  const defaultNavigation = {
    login: "Login",
    register: "Register",
    logout: "Log Out",
    dashboard: "Dashboard"
  }

  const defaultHeader = {
    announcement: "Download Our Mobile App Now ! Click Here",
    download_app: "Download Application",
    contact_us: "Contact Us",
    search_placeholder: "Search Product",
    home: "Home",
    about_us: "About Us",
    register_here: "Register Here",
    menu: "Menu"
  }

  const common = rawDict.common
  const dict = {
    navigation: {
      ...defaultNavigation,
      ...rawDict?.navigation
    },
    header: {
      ...defaultHeader,
      ...rawDict?.header,
      categories: {
        ...rawDict?.header?.categories
      }
    },
    common: {
      add_product: common.add_product,
      best_sellers: common.best_sellers,
      buy: common.buy,
      frequently_searched: common.frequently_searched,
      marketed_products: common.marketed_products,
      no_commodities_found_for: common.no_commodities_found_for,
      no_search_results_found_for: common.no_search_results_found_for,
      only_buyer_can_buy: common.only_buyer_can_buy,
      only_seller_can_sell: common.only_seller_can_sell,
      search_result_for: common.search_result_for,
      sell: common.sell,
      specifications: common.specifications,
      try_searching_another: common.try_searching_another,
      view_details: common.view_details,
    }
  }

  return (
    <html
      lang={activeLang}
      dir={dir}
      className="h-full antialiased"
      suppressHydrationWarning
    >
      <head data-clarity-unmask="true">
        <ServiceWorkerRegister lang={activeLang} />
        <script
          id="theme-initializer"
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('theme');
                  var classes = document.documentElement.classList;
                  classes.toggle('dark', theme === 'dark');
                  classes.toggle('light', theme === 'light');
                } catch {}
              })()
            `,
          }}
        />
        {(() => {
          const assetsUrl = getAssetsUrl();
          return (
            <>
              <link rel="preconnect" href={assetsUrl} crossOrigin="anonymous" />
              <link rel="dns-prefetch" href={assetsUrl} />
            </>
          );
        })()}
        <link id="icon-styles" suppressHydrationWarning rel="stylesheet" href="/fa-7.3.1-site-v1.min.css" media="print" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: `
          (function () {
            var sheet = document.getElementById('icon-styles');
            function apply() { sheet.media = 'all'; }
            if (sheet.sheet) apply();
            else sheet.addEventListener('load', apply, { once: true });
          })();
        ` }} />
        <noscript>
          <link rel="stylesheet" href="/fa-7.3.1-site-v1.min.css" crossOrigin="anonymous" />
        </noscript>
        <Script
          id="trusted-types-policy"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `if(typeof window!=='undefined'&&window.trustedTypes&&window.trustedTypes.createPolicy){try{if(!window.trustedTypes.defaultPolicy){window.trustedTypes.createPolicy('default',{createHTML:function(s){return s},createScript:function(s){return s},createScriptURL:function(s){return s}})}}catch(e){}}`
          }}
        />
      </head>

      <body className="min-h-full flex flex-col bg-background text-foreground">
        {analyticsEnabled && (
          <Suspense fallback={null}>
            <Analytics />
          </Suspense>
        )}
        <ThemeProvider>
          <NotificationProvider>
            <OfflineNotification />
            <Suspense fallback={<div aria-hidden="true" className="h-10 bg-primary-gradient" />}>
              <AnnouncementBar />
            </Suspense>
            <Suspense fallback={<HeaderGuestSkeleton dict={dict} activeLang={activeLang} />}>
              <Header dict={dict} activeLang={activeLang} />
            </Suspense>

            <main className="relative w-full flex-grow">
              <Suspense fallback={null}>
                <NavigationProgress />
              </Suspense>
              <Suspense fallback={<PageContentSkeleton />}>
                {children}
              </Suspense>
            </main>

            <Suspense fallback={null}>
              <Footer />
            </Suspense>
            <Suspense fallback={null}>
              <GuestAppPromo lang={activeLang} />
            </Suspense>
            <div role="region" aria-label="Notifications">
              <Toaster position="top-right" richColors closeButton />
              <NotificationPermissionPopup />
            </div>
          </NotificationProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
export async function generateStaticParams() {
  return [{ lang: 'en' }, { lang: 'ar' }, { lang: 'zh' }, { lang: 'fr' }]
}
