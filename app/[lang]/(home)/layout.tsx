import { Suspense, type ReactNode } from 'react'
import { getDictionary } from '../dictionaries'
import HeroCarousel from '@/components/home/HeroCarousel'
import HomeSectionScrollHandler from '@/components/home/HomeSectionScrollHandler'
import { getHomeHeroSlides } from '@/components/home/home-hero-slides'
import { getValidAuthToken } from '@/lib/auth-token'
import { getSafeLanguage, SEO_DICTIONARY } from '@/lib/seo'

async function GuestHomeHero({ lang }: { lang: ReturnType<typeof getSafeLanguage> }) {
  if (await getValidAuthToken()) return null

  const dict = await getDictionary(lang)
  return (
    <HeroCarousel slides={getHomeHeroSlides(lang, dict)} dict={{ header: {
      market_reports: dict.header.market_reports,
      alerts: dict.header.alerts,
    } }} />
  )
}

export default async function HomeLayout({ children, params }: {
  children: ReactNode
  params: Promise<{ lang: string }>
}) {
  const activeLang = getSafeLanguage((await params).lang)

  return (
    <div className="bg-background text-foreground transition-theme" dir={activeLang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="w-full pad-for-badges">
        <div className="max-w-7xl mx-auto pt-3 pb-5">
          <HomeSectionScrollHandler />
          <header className="sr-only">
            <h1>{SEO_DICTIONARY.home[activeLang].title}</h1>
            <p>{SEO_DICTIONARY.home[activeLang].description}</p>
          </header>
          <Suspense fallback={null}>
            <GuestHomeHero lang={activeLang} />
          </Suspense>
          {children}
        </div>
      </div>
    </div>
  )
}
