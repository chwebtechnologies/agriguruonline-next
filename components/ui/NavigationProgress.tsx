'use client'

import { useEffect, useState, useRef } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { forceUnlockScroll } from '@/lib/scroll-lock'
import { SUPPORTED_LANGUAGES } from '@/lib/seo-policy'
import HomeHeroSkeleton from '@/components/home/HomeHeroSkeleton'
import { NAVIGATION_START_EVENT } from './FastLink'
import PageContentSkeleton from './PageContentSkeleton'

function getPageDestination(href: string) {
  const url = new URL(href, window.location.href)
  const { pathname, search } = url

  if (url.origin !== window.location.origin || !['http:', 'https:'].includes(url.protocol)) return
  if (pathname === window.location.pathname && search === window.location.search) return
  if (pathname.startsWith('/api/') || /\.(pdf|zip|xlsx|xls|png|jpg|jpeg|svg|webp|csv)$/i.test(pathname)) return

  return pathname + search
}

export default function NavigationProgress({ label = 'Loading…' }: { label?: string }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isPending, setIsPending] = useState(false)
  const [skeleton, setSkeleton] = useState<{ sourceUrl: string; home: boolean } | null>(null)
  const pendingDestination = useRef<string | null>(null)
  const query = searchParams.toString()
  const currentUrl = query ? `${pathname}?${query}` : pathname
  const previousUrl = useRef(currentUrl)
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const skeletonDelay = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const showSkeleton = isPending && skeleton?.sourceUrl === currentUrl

  useEffect(() => {
    if (currentUrl === previousUrl.current) return

    previousUrl.current = currentUrl
    pendingDestination.current = null
    clearTimeout(timeout.current)
    clearTimeout(skeletonDelay.current)
    setSkeleton(null)
    setIsPending(false)
    forceUnlockScroll()
    if (!window.location.hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [currentUrl])

  useEffect(() => {
    const reset = () => {
      clearTimeout(timeout.current)
      clearTimeout(skeletonDelay.current)
      pendingDestination.current = null
      setSkeleton(null)
      setIsPending(false)
    }

    const start = (destination: string) => {
      clearTimeout(timeout.current)
      pendingDestination.current = destination
      setIsPending(true)
      clearTimeout(skeletonDelay.current)
      const sourceUrl = previousUrl.current
      const destinationPath = destination.split('?')[0]
      if (destinationPath !== sourceUrl.split('?')[0]) {
        skeletonDelay.current = setTimeout(() => {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
          const normalizedPath = destinationPath.replace(/\/$/, '')
          const home = !normalizedPath || SUPPORTED_LANGUAGES.some(lang => normalizedPath === `/${lang}`)
          setSkeleton({ sourceUrl, home })
        }, 150)
      } else {
        setSkeleton(null)
      }
      timeout.current = setTimeout(reset, 60_000)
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
      if (destination) start(destination)
    }

    const handlePopState = () => {
      const destination = window.location.pathname + window.location.search
      if (destination !== previousUrl.current) start(destination)
    }

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) reset()
    }

    window.addEventListener('popstate', handlePopState)
    window.addEventListener(NAVIGATION_START_EVENT, handleLinkNavigation)
    document.addEventListener('click', handleAnchorClick)
    window.addEventListener('pageshow', handlePageShow)
    return () => {
      window.removeEventListener('popstate', handlePopState)
      window.removeEventListener(NAVIGATION_START_EVENT, handleLinkNavigation)
      document.removeEventListener('click', handleAnchorClick)
      window.removeEventListener('pageshow', handlePageShow)
      clearTimeout(timeout.current)
      clearTimeout(skeletonDelay.current)
    }
  }, [])

  if (!isPending) return null

  return (
    <>
      {showSkeleton && (
        <div data-navigation-skeleton>
          {skeleton?.home ? (
            <div className="pad-for-badges min-h-[max(32rem,65svh)]">
              <div className="mx-auto max-w-7xl pb-5 pt-3">
                <HomeHeroSkeleton />
                <div aria-hidden="true" className="mx-auto mb-4 mt-5 h-7 w-48 rounded bg-muted motion-safe:animate-pulse" />
              </div>
            </div>
          ) : <PageContentSkeleton />}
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
