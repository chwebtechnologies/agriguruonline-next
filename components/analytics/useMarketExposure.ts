'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'
import { gaMeasurementId, subscribeToAnalyticsPreference } from '@/lib/analytics-consent'
import { getAnalyticsContext, trackFeatureEvent } from '@/lib/google-analytics'
import {
  createMarketId, marketAttribution, marketFollowupChanged, markWatchlistArrival, sameMarketIdentity,
  type MarketSurface, type MarketTab,
} from '@/lib/market-analytics'

const overlayChanged = 'ag-market-overlay-change'
let coveringOverlays = 0

export function useMarketOverlay(open: boolean) {
  useEffect(() => {
    if (!gaMeasurementId || !open) return
    coveringOverlays += 1
    window.dispatchEvent(new Event(overlayChanged))
    return () => {
      coveringOverlays -= 1
      window.dispatchEvent(new Event(overlayChanged))
    }
  }, [open])
}

export interface WatchlistCounts {
  productCount?: number
  freightCount?: number
}

export function useMarketVisibility(
  ref: RefObject<HTMLElement | null>,
  enabled = true,
) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!gaMeasurementId || !enabled || !ref.current || typeof IntersectionObserver === 'undefined') {
      setVisible(false)
      return
    }
    const element = ref.current
    let inView = false

    const sync = () => {
      setVisible(inView && document.visibilityState === 'visible' && document.hasFocus())
    }

    let observer: IntersectionObserver | undefined
    function observeViewport() {
      observer?.disconnect()
      const inset = Math.round(window.innerHeight * 0.15)
      observer = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting && entry.intersectionRect.width > 0 && entry.intersectionRect.height > 0
        sync()
      }, { rootMargin: `-${inset}px 0px -${inset}px 0px` })
      observer.observe(element)
    }

    observeViewport()
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('focus', sync)
    window.addEventListener('blur', sync)
    window.addEventListener('resize', observeViewport)
    return () => {
      observer?.disconnect()
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('focus', sync)
      window.removeEventListener('blur', sync)
      window.removeEventListener('resize', observeViewport)
    }
  }, [ref, enabled])

  return visible
}

interface ExposureOptions {
  surface: MarketSurface
  tab: MarketTab
  kind: 'watchlist_tab' | 'chart_list' | 'chart_detail' | 'add_product_form'
  chartSection?: string
  chartMode?: 'overlay' | 'page'
  productId?: string
  journeyId?: () => string | undefined
  watchlistCounts?: WatchlistCounts
  covered?: boolean
  ignoreOverlay?: boolean
}

export function useMarketExposure(
  ref: RefObject<HTMLElement | null>,
  {
    surface, tab, kind, chartSection, chartMode, productId, journeyId,
    watchlistCounts, covered = false, ignoreOverlay = false,
  }: ExposureOptions,
) {
  const countsRef = useRef<WatchlistCounts | undefined>(watchlistCounts)
  useEffect(() => {
    countsRef.current = watchlistCounts
  }, [watchlistCounts])

  useEffect(() => {
    if (!gaMeasurementId || !ref.current || covered || typeof IntersectionObserver === 'undefined') return
    const element = ref.current
    // React can clean up after Next.js has already committed the destination URL.
    const pathname = window.location.pathname
    let inView = false
    let startedAt: number | undefined
    let timer: ReturnType<typeof setInterval> | undefined
    let exposureId: string | undefined
    let identity: ReturnType<typeof getAnalyticsContext> = null
    let attribution: ReturnType<typeof marketAttribution> = {}
    let formJourney: string | undefined
    const getAttribution = () => kind === 'add_product_form' ? {} : marketAttribution(surface)

    function send(event: 'market_view' | 'market_engagement', duration?: number) {
      const current = getAnalyticsContext()
      if (!identity || !current || !sameMarketIdentity(identity, current)) return
      const counts = countsRef.current
      const productCount = counts?.productCount
      const freightCount = counts?.freightCount
      const activeItemCount = tab === 'product_price' ? productCount : freightCount
      const countParams = kind === 'watchlist_tab' ? {
        ...(activeItemCount !== undefined && {
          watchlist_item_count: activeItemCount,
          has_watchlist_items: activeItemCount > 0,
        }),
        ...(productCount !== undefined && { watchlist_product_count: productCount }),
        ...(freightCount !== undefined && { watchlist_freight_count: freightCount }),
      } : {}
      trackFeatureEvent(event, {
        surface,
        market_tab: tab,
        view_type: kind,
        chart_section: chartSection,
        chart_mode: chartMode,
        product_id: productId,
        exposure_id: exposureId,
        ...countParams,
        ...attribution,
        ...(formJourney ? { journey_id: formJourney } : {}),
        visible_seconds: duration,
      }, pathname)
    }

    function flush() {
      if (startedAt === undefined) return
      const now = performance.now()
      const seconds = (now - startedAt) / 1000
      if (seconds >= 0.1) send('market_engagement', Math.round(seconds * 1000) / 1000)
      startedAt = now
    }

    function stop() {
      flush()
      startedAt = undefined
      clearInterval(timer)
      timer = undefined
    }

    function sync() {
      const current = getAnalyticsContext()
      if (!current || !identity || !sameMarketIdentity(identity, current)) {
        stop()
        identity = current
        exposureId = undefined
      }
      if (!identity || !inView || document.visibilityState !== 'visible' ||
          !document.hasFocus() || (!ignoreOverlay && coveringOverlays > 0)) {
        stop()
        return
      }
      if (startedAt !== undefined) return
      if (kind === 'watchlist_tab' && tab === 'product_price') markWatchlistArrival()
      const nextAttribution = getAttribution()
      const nextFormJourney = journeyId?.()
      if (!exposureId || nextAttribution.journey_id !== attribution.journey_id || nextFormJourney !== formJourney) {
        exposureId = createMarketId()
        attribution = nextAttribution
        formJourney = nextFormJourney
        send('market_view')
      }
      startedAt = performance.now()
      timer = setInterval(() => {
        flush()
        if (getAttribution().journey_id !== attribution.journey_id) {
          stop()
          sync()
        }
      }, 30_000)
    }

    function handleFollowup() {
      stop()
      sync()
    }

    let observer: IntersectionObserver | undefined
    function observeViewport() {
      observer?.disconnect()
      // IntersectionObserver resolves vertical percentage margins against the viewport width.
      const inset = Math.round(window.innerHeight * 0.15)
      observer = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting && entry.intersectionRect.width > 0 && entry.intersectionRect.height > 0
        sync()
      }, { rootMargin: `-${inset}px 0px -${inset}px 0px` })
      observer.observe(element)
    }
    observeViewport()
    const unsubscribe = subscribeToAnalyticsPreference(sync)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('focus', sync)
    window.addEventListener('blur', sync)
    window.addEventListener('resize', observeViewport)
    window.addEventListener('pagehide', stop)
    window.addEventListener('auth-state-change', sync)
    window.addEventListener('storage', sync)
    window.addEventListener(overlayChanged, sync)
    window.addEventListener(marketFollowupChanged, handleFollowup)
    return () => {
      stop()
      observer?.disconnect()
      unsubscribe()
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('focus', sync)
      window.removeEventListener('blur', sync)
      window.removeEventListener('resize', observeViewport)
      window.removeEventListener('pagehide', stop)
      window.removeEventListener('auth-state-change', sync)
      window.removeEventListener('storage', sync)
      window.removeEventListener(overlayChanged, sync)
      window.removeEventListener(marketFollowupChanged, handleFollowup)
    }
  }, [ref, surface, tab, kind, chartSection, chartMode, productId, journeyId, covered, ignoreOverlay])
}
