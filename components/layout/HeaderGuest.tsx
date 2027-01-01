'use client'

import { Suspense, use, useState, useEffect, useRef } from 'react'
import Link from '@/components/ui/FastLink'
import CategoryLink from '@/components/category/CategoryLink'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { AppMenu } from '@/components/layout/AppMenu'
import { useCompactHeader } from './useCompactHeader'
import { HeaderSearch } from '@/components/search/HeaderSearch'

type GuestCategories = Array<{ name: string; href: string }>

interface HeaderGuestProps {
  dict?: {
    navigation: {
      login: string
      register: string
      logout: string
      dashboard?: string
    }
    header: {
      announcement: string
      download_app: string
      contact_us: string
      search_placeholder: string
      home: string
      about_us: string
      free_trial?: string
      menu: string
      insights?: string
      news?: string
      events?: string
      market_reports?: string
      market_updates?: string
      video_gallery?: string
      participation_gallery?: string
      media_coverage?: string
      categories: {
        rice: string
        sugar: string
        grains: string
        pulses: string
        spices: string
        oil_seeds: string
        feed_meal: string
        flours: string
        edible_oil: string
        others: string
        fertilizers?: string
        pesticides?: string
        machinery?: string
      }
    }
    common?: any
  }
  activeLang?: string
  categories?: GuestCategories
  pendingCategories?: Promise<GuestCategories>
  loading?: boolean
}

function GuestSearchSkeleton() {
  return <div aria-hidden="true" className="w-full h-10 rounded-full bg-muted border border-border motion-safe:animate-pulse" />
}

function GuestCategorySkeleton() {
  return (
    <div aria-hidden="true" className="flex items-center gap-5 motion-safe:animate-pulse">
      <div className="h-4 w-12 bg-muted rounded" />
      <div className="h-4 w-14 bg-muted rounded" />
      <div className="h-4 w-10 bg-muted rounded" />
    </div>
  )
}

function GuestSearch({ categories, pendingCategories, ...props }: Omit<React.ComponentProps<typeof HeaderSearch>, 'categories'> & {
  categories: GuestCategories
  pendingCategories?: Promise<GuestCategories>
}) {
  return <HeaderSearch {...props} categories={pendingCategories ? use(pendingCategories) : categories} />
}

function GuestCategoryLinks({ categories, pendingCategories, pathname, activeLang, othersLabel }: {
  categories: GuestCategories
  pendingCategories?: Promise<GuestCategories>
  pathname: string
  activeLang: string
  othersLabel: string
}) {
  const [width, setWidth] = useState(1280)

  useEffect(() => {
    const handleResize = () => setWidth(window.innerWidth)
    // Defer to after first paint to avoid blocking main thread (TBT)
    const raf = requestAnimationFrame(() => {
      setWidth(window.innerWidth)
    })
    window.addEventListener('resize', handleResize)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  const categoriesList = pendingCategories ? use(pendingCategories) : categories

  // Calculate dynamic fit based on estimated text width and max layout width
  // width defaults to 1280 (SSR-safe), so initial render = after-hydration render → no CLS
  const layoutWidth = Math.min(width, 1280)
  const horizontalPadding = width >= 1280 ? 160 : (width >= 1024 ? 112 : 32)
  const otherElementsWidth = 220
  const availableWidth = Math.max(200, layoutWidth - horizontalPadding - otherElementsWidth)
  let accumulatedWidth = 0
  let fitCount = 0
  const othersWidth = 100

  for (let i = 0; i < categoriesList.length; i++) {
    const cat = categoriesList[i]
    const estimatedWidth = cat.name.length * 7.5 + 20
    const neededSpace = (i === categoriesList.length - 1) ? estimatedWidth : (estimatedWidth + othersWidth)

    if (accumulatedWidth + neededSpace <= availableWidth) {
      accumulatedWidth += estimatedWidth
      fitCount++
    } else {
      break
    }
  }

  const finalFitCount = categoriesList.length > 0 ? Math.max(1, fitCount) : 0
  const displayCategories = categoriesList.slice(0, finalFitCount)
  const dropdownCategories = categoriesList.slice(finalFitCount)

  return (
    <>
      {displayCategories.map((category) => {
        const isActive = pathname === category.href
        return (
          <CategoryLink
            key={category.href || category.name}
            href={category.href}
            isActive={isActive}
            baseClassName="transition-colors border-y-2 border-t-transparent pt-1 pb-1"
            activeClassName="text-primary border-b-primary font-extrabold"
            inactiveClassName="text-muted-foreground border-b-transparent hover:text-foreground hover:border-b-primary font-bold"
          >
            {category.name}
          </CategoryLink>
        )
      })}

      {dropdownCategories.length > 0 && (
        <div className="relative group">
          <button className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground font-bold text-[16px] focus:outline-none border-y-2 border-t-transparent border-b-transparent hover:border-b-primary pt-1 pb-1">
            <span>{othersLabel}</span>
            <i className="fa-solid fa-chevron-down text-[11px] ml-1 text-muted-foreground group-hover:text-foreground"></i>
          </button>
          <div className={`absolute ${activeLang === 'ar' ? 'left-0' : 'right-0'} mt-3.5 w-48 rounded-md bg-card border border-border p-1.5 shadow-xl invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-all duration-155 z-50`}>
            {dropdownCategories.map((category) => (
              <Link
                key={category.href || category.name}
                href={category.href}
                className="block px-3.5 py-2.5 text-sm text-foreground hover:bg-muted hover:text-foreground rounded transition-colors"
              >
                {category.name}
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

export function AgriGuruLogo({ size = 48, className, priority = true }: { size?: number, className?: string, priority?: boolean }) {
  return (
    <Image
      src="/header-logo-v1.webp"
      alt="AgriGuru Logo"
      title="AgriGuru Online Logo"
      width={size}
      height={size}
      className={`w-10 h-10 sm:w-12 sm:h-12 object-contain shrink-0 ${className || ''}`}
      unoptimized
      fetchPriority={priority ? 'high' : 'low'}
      loading={priority ? 'eager' : 'lazy'}
    />
  )
}

interface HeaderGuestBaseProps extends HeaderGuestProps {
  pathname: string;
}

export function HeaderGuestBase({
  dict: rawDict,
  activeLang = 'en',
  categories = [],
  pendingCategories,
  loading = false,
  pathname,
}: HeaderGuestBaseProps) {
  const currentPath = usePathname() || pathname || ''
  const showHeader = !currentPath.includes('/smart-docs')
  const { headerRef, categoryBarRef, isCompact } = useCompactHeader(showHeader)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const categoriesRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setIsMenuOpen(false)
  }, [pathname])


  const isHomeActive = pathname === `/${activeLang}` || pathname === `/` || pathname === `/${activeLang}/`
  const isAboutActive = pathname === `/${activeLang}/about-us` || pathname === `/about-us` || pathname === `/${activeLang}/about` || pathname === `/about`
  const membershipHref = `/${activeLang}/membership`
  
  const [hideInsights, setHideInsights] = useState(false)
  const isMarketUpdatesActive = pathname === `/${activeLang}/market-updates` || pathname === `/market-updates`
  const isNewsActive = pathname === `/${activeLang}/news` || pathname === `/news`
  const isMarketReportsActive = pathname === `/${activeLang}/market-reports` || pathname === `/market-reports` || pathname?.startsWith(`/${activeLang}/market-reports/`) || pathname?.startsWith('/market-reports/')
  const isEventsActive = pathname === `/${activeLang}/events` || pathname === `/events`
  const isVideoGalleryActive = pathname === `/${activeLang}/video-gallery` || pathname === `/video-gallery`
  const isParticipationGalleryActive = pathname === `/${activeLang}/participation-gallery` || pathname === `/participation-gallery` || pathname?.startsWith(`/${activeLang}/participation-gallery/`) || pathname?.startsWith('/participation-gallery/') || pathname === `/${activeLang}/photo-gallery` || pathname === `/photo-gallery`
  const isMediaCoverageActive = pathname === `/${activeLang}/media-coverage` || pathname === `/media-coverage` || pathname?.startsWith(`/${activeLang}/media-coverage/`) || pathname?.startsWith('/media-coverage/')
  const isInsightsActive = isMarketUpdatesActive || isNewsActive || isMarketReportsActive || isEventsActive || isVideoGalleryActive || isParticipationGalleryActive || isMediaCoverageActive
  
  const dir = activeLang === 'ar' ? 'rtl' : 'ltr'

  // Default values to prevent undefined errors when rendering skeleton fallback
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
    free_trial: "Free Trial",
    menu: "Menu",
    categories: {
      rice: "Rice",
      sugar: "Sugar",
      grains: "Grains",
      pulses: "Pulses",
      spices: "Spices",
      oil_seeds: "Oil Seeds",
      feed_meal: "Feed Meal",
      flours: "Flours",
      edible_oil: "Edible Oil",
      others: "Others",
      fertilizers: "Fertilizers",
      pesticides: "Pesticides",
      machinery: "Machinery"
    }
  }

  const dict = {
    navigation: {
      ...defaultNavigation,
      ...rawDict?.navigation
    },
    header: {
      ...defaultHeader,
      ...rawDict?.header,
      categories: {
        ...defaultHeader.categories,
        ...rawDict?.header?.categories
      }
    },
    common: rawDict?.common || {}
  }

  // Scroll horizontal categories on vertical mouse wheel event
  useEffect(() => {
    const el = categoriesRef.current
    if (!el) return

    const handleWheel = (e: WheelEvent) => {
      if (e.deltaY !== 0) {
        e.preventDefault()
        el.scrollLeft += e.deltaY
      }
    }

    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [])






  if (!showHeader) return null

  return (
    <>
        {/* 2. Main Header Bar */}
      <header id="site-header" ref={headerRef} dir={dir} className="sticky top-0 z-[70] w-full shrink-0 bg-card text-foreground py-2 sm:py-2.5 border-b border-border shadow-sm" style={{ paddingLeft: 'var(--ag-container-px)', paddingRight: 'var(--ag-container-px)' }}>
        <div className="mx-auto max-w-7xl flex items-center justify-between gap-2 sm:gap-4">
          
          <div className="flex items-center flex-1 gap-2 sm:gap-3 md:gap-4 min-w-0">
            <div className="flex items-center shrink-0 w-auto lg:min-h-12">
              {/* On Mobile & Tablet (< 1024px): Always show Hamburger Menu */}
              <div className="lg:hidden w-[38px] h-[38px] sm:w-[44px] sm:h-[42px] flex items-center shrink-0">
                <AppMenu dict={dict} align="left" isOpen={isMenuOpen} onOpenChange={setIsMenuOpen}>
                  <div className="flex items-center gap-2 text-foreground hover:text-primary p-1 -ml-1 rounded transition-colors w-[38px] h-[38px] sm:w-[44px] sm:h-[42px] justify-center cursor-pointer">
                    <i className="fa-solid fa-bars text-2xl sm:text-3xl flex items-center justify-center"></i>
                  </div>
                </AppMenu>
              </div>
              {/* On Desktop / Laptop (>= 1024px): Only show Hamburger Menu when scrolled */}
              {isCompact && (
                <div className="hidden lg:block">
                  <AppMenu dict={dict} align="left" isOpen={isMenuOpen} onOpenChange={setIsMenuOpen}>
                    <div className="flex items-center gap-3 text-foreground hover:text-primary p-1.5 -ml-1.5 rounded transition-colors">
                      <i className="fa-solid fa-bars text-3xl"></i>
                      <span className="font-bold text-[21px] tracking-wide leading-none">{dict.header.menu}</span>
                    </div>
                  </AppMenu>
                </div>
              )}

              {/* Logo:
                  On Desktop / Laptop (>= 1024px): Show only when NOT scrolled.
                  On Mobile & Tablet (< 1024px): Always show. */}
              <Link 
                href={`/${activeLang}`} 
                aria-label="AgriGuru Online Home" 
                className={`flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 focus:outline-none rounded shrink-0 ${isCompact ? 'lg:hidden' : ''}`}
              >
                <AgriGuruLogo size={48} priority={!loading} />
              </Link>
            </div>

            {/* Search bar next to logo */}
            <div className="flex-1 min-w-0 max-w-sm md:max-w-md lg:max-w-lg">
              {loading ? <GuestSearchSkeleton /> : (
                <Suspense fallback={<GuestSearchSkeleton />}>
                  <GuestSearch
                    placeholder={dict.header.search_placeholder}
                    lang={activeLang}
                    categories={categories}
                    pendingCategories={pendingCategories}
                    dict={dict.common}
                  />
                </Suspense>
              )}
            </div>
          </div>

          {/* Right Section: Navigation Links & Actions */}
          <div className="flex items-center gap-4 shrink-0">
            <nav className="hidden lg:flex items-center gap-8 text-[19px] whitespace-nowrap">
              {loading ? (
                <div className="flex items-center gap-8">
                  <div className="h-5 w-16 bg-muted animate-pulse rounded" />
                  <div className="h-5 w-16 bg-muted animate-pulse rounded" />
                </div>
              ) : (
                <div className="flex items-center gap-8">
                  <Link
                    href={`/${activeLang}`}
                    className={`transition-colors duration-150 font-extrabold ${isHomeActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    {dict.header.home}
                  </Link>
                  <Link
                    href={`/${activeLang}/about-us`}
                    className={`transition-colors duration-150 font-extrabold ${isAboutActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    {dict.header.about_us}
                  </Link>
                  <div className="relative group" onMouseLeave={() => setHideInsights(false)}>
                    <button className={`flex items-center gap-1.5 transition-colors duration-150 font-extrabold focus:outline-none ${isInsightsActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}>
                      <span>{dict.header.insights || 'Insights'}</span>
                      <i className={`fa-solid fa-chevron-down text-[11px] ml-0.5 ${isInsightsActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'}`}></i>
                    </button>
                    <div className={`absolute ${activeLang === 'ar' ? 'right-0' : 'left-0'} mt-5 w-52 rounded-md bg-card border border-border p-1.5 shadow-xl transition-all duration-150 z-50 ${hideInsights ? 'hidden' : 'invisible opacity-0 group-hover:visible group-hover:opacity-100'}`}>
                      <Link href={`/${activeLang}/market-updates`} onClick={() => setHideInsights(true)} className={`block px-3.5 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap ${isMarketUpdatesActive ? 'bg-primary text-white' : 'text-foreground hover:bg-muted hover:text-foreground'}`}>{dict.header.market_updates || 'Latest Updates'}</Link>
                      <Link href={`/${activeLang}/news`} onClick={() => setHideInsights(true)} className={`block px-3.5 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap ${isNewsActive ? 'bg-primary text-white' : 'text-foreground hover:bg-muted hover:text-foreground'}`}>{dict.header.news || 'Global Agri News'}</Link>
                      <Link href={membershipHref} onClick={() => setHideInsights(true)} className={`block px-3.5 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap ${isMarketReportsActive ? 'bg-primary text-white' : 'text-foreground hover:bg-muted hover:text-foreground'}`}>{dict.header.market_reports || 'Market Reports'}</Link>
                      <Link href={`/${activeLang}/events`} onClick={() => setHideInsights(true)} className={`block px-3.5 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap ${isEventsActive ? 'bg-primary text-white' : 'text-foreground hover:bg-muted hover:text-foreground'}`}>{dict.header.events || 'Global Agri Events'}</Link>
                      <Link href={`/${activeLang}/video-gallery`} onClick={() => setHideInsights(true)} className={`block px-3.5 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap ${isVideoGalleryActive ? 'bg-primary text-white' : 'text-foreground hover:bg-muted hover:text-foreground'}`}>{dict.header.video_gallery || 'Video Gallery'}</Link>
                      <Link href={`/${activeLang}/participation-gallery`} onClick={() => setHideInsights(true)} className={`block px-3.5 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap ${isParticipationGalleryActive ? 'bg-primary text-white' : 'text-foreground hover:bg-muted hover:text-foreground'}`}>{dict.header.participation_gallery || 'Our Participation'}</Link>
                      <Link href={`/${activeLang}/media-coverage`} onClick={() => setHideInsights(true)} className={`block px-3.5 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap ${isMediaCoverageActive ? 'bg-primary text-white' : 'text-foreground hover:bg-muted hover:text-foreground'}`}>{dict.header.media_coverage || 'Media Coverage'}</Link>
                    </div>
                  </div>
                </div>
              )}
            </nav>

            {/* Simple profile links area (Guest/Auth) */}
            <div className="flex items-center gap-2 sm:gap-4 select-none border-l border-border pl-2 sm:pl-4 dir-none shrink-0">
              {loading ? (
                <div className="flex items-center gap-2 sm:gap-3 animate-pulse">
                  <div className="h-9 w-20 sm:h-10 sm:w-28 bg-muted rounded-lg border border-border/40 hidden sm:block" />
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-muted" />
                </div>
              ) : (
                <div className="flex items-center gap-2 sm:gap-3">
                  <Link
                    href={membershipHref}
                    className="h-10 px-5 hidden lg:inline-flex items-center justify-center rounded-lg bg-primary-gradient text-[15px] font-black text-white shadow-md hover:scale-105 active:scale-95 transition-all duration-200"
                  >
                    {dict.header.free_trial || 'Free Trial'}
                  </Link>
                  <Link
                    href={`/${activeLang}/login`}
                    className="flex flex-col items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-muted text-foreground hover:bg-muted hover:text-foreground transition-all border border-border shadow-sm hover:scale-105 active:scale-95 duration-200 shrink-0"
                  >
                    <i className="fa-solid fa-user text-[13px] sm:text-[15px] w-[15px] h-[15px] flex items-center justify-center mb-0.5"></i>
                    <span className="text-[8px] sm:text-[9px] font-extrabold leading-none mt-0.5 h-[9px] flex items-center justify-center whitespace-nowrap">{dict.navigation.login}</span>
                  </Link>
                </div>
              )}
            </div>

          </div>
        </div>
      </header>

      {/* 3. Categories Subheader Bar */}
      <div
        ref={categoryBarRef}
        dir={dir}
        inert={isCompact}
        className={`relative z-[65] hidden w-full shrink-0 border-b border-border bg-card py-1 text-muted-foreground lg:block ${isCompact ? 'invisible' : ''}`}
        style={{ paddingLeft: 'var(--ag-container-px)', paddingRight: 'var(--ag-container-px)' }}
      >
        <div className="mx-auto w-full max-w-7xl flex items-center justify-between gap-6">
          <div className="shrink-0 border-e border-border pe-5 flex items-center">
            {loading ? (
              <div className="h-5 w-16 bg-muted animate-pulse rounded" />
            ) : (
              <AppMenu dict={dict} align="left" isOpen={isMenuOpen} onOpenChange={setIsMenuOpen}>
                <div className="flex items-center gap-3 text-foreground hover:text-primary p-1.5 -ml-1.5 rounded transition-colors">
                  <i className="fa-solid fa-bars text-3xl"></i>
                  <span className="font-bold text-[21px] tracking-wide leading-none">{dict.header.menu}</span>
                </div>
              </AppMenu>
            )}
          </div>

          <div ref={categoriesRef} className="flex-1 flex justify-end items-center gap-6 overflow-visible">
            <nav className="flex items-center gap-5 text-[16px] font-bold tracking-wide whitespace-nowrap">
              {loading ? <GuestCategorySkeleton /> : (
                <Suspense fallback={<GuestCategorySkeleton />}>
                  <GuestCategoryLinks
                    categories={categories}
                    pendingCategories={pendingCategories}
                    pathname={pathname}
                    activeLang={activeLang}
                    othersLabel={dict.header.categories.others}
                  />
                </Suspense>
              )}
            </nav>
          </div>
        </div>
      </div>
    </>
  )
}

export function HeaderGuest(props: Omit<HeaderGuestProps, 'loading'>) {
  const pathname = usePathname() || '/'
  return <HeaderGuestBase {...props} pathname={pathname} />
}

export function HeaderGuestStatic(props: HeaderGuestProps) {
  return <HeaderGuestBase {...props} pathname="" />
}

export function HeaderGuestSkeleton(props: Omit<HeaderGuestProps, 'loading'>) {
  return <HeaderGuestBase {...props} pathname="" loading={true} />
}
