'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import { isAnalyticsActive, subscribeToAnalyticsPreference } from '@/lib/analytics-consent'
import { trackFeatureEvent } from '@/lib/google-analytics'
import { beginSiteAttempt, trackSiteOutcome } from '@/lib/site-analytics'

const serverSnapshot = () => false

export function useInquiryAnalytics(
  open: boolean,
  surface: 'home_watchlist' | 'product_detail' | 'product_charts' | 'freight_charts',
  kind: 'product' | 'freight',
  offer = false,
) {
  const tracking = useSyncExternalStore(subscribeToAnalyticsPreference, isAnalyticsActive, serverSnapshot)
  const opened = useRef(false)
  const inquiryType = offer ? 'offer' : 'inquiry'

  useEffect(() => {
    if (!open) {
      opened.current = false
    } else if (tracking && !opened.current) {
      opened.current = trackFeatureEvent('inquiry_form_open', { surface, inquiry_kind: kind, inquiry_type: inquiryType })
    }
  }, [open, tracking, surface, kind, inquiryType])

  return () => {
    const fields = { surface, inquiry_kind: kind, inquiry_type: inquiryType }
    const finish = beginSiteAttempt('inquiry_submit', fields)
    let finished = false
    return (outcome: 'success' | 'failure' | 'blocked', requestError = false) => {
      if (finished) return
      finished = true
      finish(outcome, outcome === 'blocked' ? 'session_required' :
        outcome === 'failure' ? (requestError ? 'request_error' : 'rejected') : undefined)
      trackSiteOutcome(offer ? 'offer_submit' : 'inquiry_submit', outcome === 'success', fields)
    }
  }
}
