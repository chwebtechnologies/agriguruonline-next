'use client'

import { useEffect, useState, useRef } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { getEditorialRoute, RETURN_NAVIGATION_EVENT } from '@/lib/navigation-utils'
import { forceUnlockScroll } from '@/lib/scroll-lock'
import { NAVIGATION_START_EVENT } from './FastLink'
import EditorialDetailSkeleton, { AuthorDetailSkeleton } from './EditorialDetailSkeleton'
import EditorialListingSkeleton from './EditorialListingSkeleton'

import { CMS_PAGE_SLUGS, getCanonicalPublicSlug, SUPPORTED_LANGUAGES } from '@/lib/seo-policy'
import CategorySkeleton from '@/app/[lang]/category/[slug]/(main)/CategorySkeleton'
import SubcategorySkeleton from '@/app/[lang]/category/[slug]/[subSlug]/SubcategorySkeleton'
import MarketReportSkeleton from '@/app/[lang]/market-reports/[slug]/MarketReportSkeleton'
import ParticipationAlbumSkeleton from '@/app/[lang]/participation-gallery/[slug]/ParticipationAlbumSkeleton'
import ProductPageSkeleton from '@/app/[lang]/product/[slug]/ProductPageSkeleton'
import VideoPageSkeleton from '@/app/[lang]/video-gallery/[slug]/VideoPageSkeleton'

const cmsSlugs = new Set<string>(CMS_PAGE_SLUGS)

const detailSkeletons = {
  author: AuthorDetailSkeleton,
  'market-reports': MarketReportSkeleton,
  'participation-gallery': ParticipationAlbumSkeleton,
  product: ProductPageSkeleton,
  'video-gallery': VideoPageSkeleton,
} as const

function getDestinationSkeleton(path: string) {
  const editorial = getEditorialRoute(path)
  if (editorial) {
    return {
      section: editorial.section,
      Skeleton: editorial.slug ? EditorialDetailSkeleton : EditorialListingSkeleton,
      portrait: editorial.section === 'market-updates',
    }
  }

  const [, lang, section, slug, subSlug] = path.split('/')
  if (!SUPPORTED_LANGUAGES.some((locale) => locale === lang) || !section) return
  if (!slug && cmsSlugs.has(getCanonicalPublicSlug(section))) {
    return { section: 'cms', Skeleton: EditorialDetailSkeleton }
  }
  if (section === 'category' && slug) {
    return { section, Skeleton: subSlug ? SubcategorySkeleton : CategorySkeleton }
  }
  if (slug && !subSlug && Object.hasOwn(detailSkeletons, section)) {
    return { section, Skeleton: detailSkeletons[section as keyof typeof detailSkeletons] }
  }
}

function getPageDestination(href: string) {
  const url = new URL(href, window.location.href)
  const { pathname, search } = url

  if (url.origin !== window.location.origin || !['http:', 'https:'].includes(url.protocol)) return
  if (pathname === window.location.pathname && search === window.location.search) return
  if (pathname.startsWith('/api/') || /\.(pdf|zip|xlsx|xls|png|jpg|jpeg|svg|webp|csv|xml)$/i.test(pathname)) return

  const query = url.searchParams.toString()
  return query ? `${pathname}?${query}` : pathname
}

export default function NavigationProgress({ label = 'Loading…' }: { label?: string }) {
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [pendingUrl, setPendingUrl] = useState<string | null>(null)
  const pendingDestination = useRef<string | null>(null)
  const returnDestination = useRef<string | null>(null)
  const query = searchParams.toString()
  const currentUrl = query ? `${pathname}?${query}` : pathname
  const previousUrl = useRef(currentUrl)
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    if (currentUrl === previousUrl.current) return

    const shouldRefresh = returnDestination.current === currentUrl && !getEditorialRoute(currentUrl)
    const changedPage = previousUrl.current.split('?')[0] !== pathname
    previousUrl.current = currentUrl
    returnDestination.current = null
    pendingDestination.current = null
    clearTimeout(timeout.current)
    setPendingUrl(null)
    if (changedPage) forceUnlockScroll()
    if (shouldRefresh) router.refresh()
  }, [currentUrl, pathname, router])

  useEffect(() => {
    const reset = () => {
      clearTimeout(timeout.current)
      pendingDestination.current = null
      setPendingUrl(null)
    }

    const start = (destination: string) => {
      clearTimeout(timeout.current)
      pendingDestination.current = destination
      setPendingUrl(destination)
      timeout.current = setTimeout(reset, 30_000)
    }

    const handleLinkNavigation = (event: Event) => {
      const destination = getPageDestination((event as CustomEvent<string>).detail)
      if (!destination) return

      if (destination === pendingDestination.current) {
        event.preventDefault()
        return
      }

      start(destination)
    }

    const handleAnchorClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null
      if (!(anchor instanceof HTMLAnchorElement) || anchor.hasAttribute('download')) return
      if (anchor.target && anchor.target.toLowerCase() !== '_self') return

      const destination = getPageDestination(anchor.href)
      if (!destination) return
      if (destination === pendingDestination.current) {
        event.preventDefault()
        return
      }
      start(destination)
    }

    const handlePopState = () => {
      const url = new URL(window.location.href)
      const query = url.searchParams.toString()
      const destination = query ? `${url.pathname}?${query}` : url.pathname
      if (destination === previousUrl.current) {
        returnDestination.current = null
        reset()
        return
      }
      returnDestination.current = destination
      start(destination)
    }

    const handleReturnNavigation = (event: Event) => {
      const destination = getPageDestination((event as CustomEvent<string>).detail)
      if (!destination) return
      returnDestination.current = destination
      start(destination)
    }

    const handlePageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      reset()
      router.refresh()
    }

    window.addEventListener('popstate', handlePopState)
    window.addEventListener(RETURN_NAVIGATION_EVENT, handleReturnNavigation)
    window.addEventListener(NAVIGATION_START_EVENT, handleLinkNavigation)
    document.addEventListener('click', handleAnchorClick)
    window.addEventListener('pageshow', handlePageShow)
    return () => {
      window.removeEventListener('popstate', handlePopState)
      window.removeEventListener(RETURN_NAVIGATION_EVENT, handleReturnNavigation)
      window.removeEventListener(NAVIGATION_START_EVENT, handleLinkNavigation)
      document.removeEventListener('click', handleAnchorClick)
      window.removeEventListener('pageshow', handlePageShow)
      clearTimeout(timeout.current)
    }
  }, [router])

  if (!pendingUrl) return null

  const [pendingPath, pendingQuery] = pendingUrl.split('?')
  const destination = getDestinationSkeleton(pendingPath)
  const editorial = getEditorialRoute(pendingPath)
  const pendingPage = new URLSearchParams(pendingQuery).get('page') || '1'
  const currentPage = searchParams.get('page') || '1'
  const isEditorialPagination = editorial && !editorial.slug && pendingPage !== currentPage
  const showSkeleton = destination && (pendingPath !== pathname || isEditorialPagination)

  return (
    <>
      {showSkeleton && (
        <div
          aria-hidden="true"
          data-navigation-skeleton={destination.section}
          className="absolute inset-0 z-30 min-h-[60vh] bg-background"
        >
          <div className="sticky top-[var(--site-header-height)] overflow-clip max-h-[calc(100dvh-var(--site-header-height))]">
            <destination.Skeleton portrait={destination.portrait} />
          </div>
        </div>
      )}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-[999999] h-1 bg-brand-blue/20"
        aria-hidden="true"
      >
        <div className="h-full w-1/3 bg-brand-blue motion-safe:animate-pulse" />
      </div>
      <div
        className="pointer-events-none fixed end-3 top-3 z-[999999] flex items-center gap-2 rounded-full border border-border bg-background px-3.5 py-1.5 text-xs font-medium text-foreground shadow-lg sm:end-4 sm:top-4"
        role="status"
      >
        <span aria-hidden="true" className="size-3.5 rounded-full border-2 border-brand-blue border-e-transparent motion-safe:animate-spin" />
        {label}
      </div>
    </>
  )
}
