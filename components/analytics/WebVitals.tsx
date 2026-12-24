'use client'

import { useReportWebVitals } from 'next/web-vitals'
import { describeAnalyticsPage } from '@/lib/analytics-page'
import { gaMeasurementId, isAnalyticsActive } from '@/lib/analytics-consent'
import { trackFeatureEvent } from '@/lib/google-analytics'

const releaseValue = process.env.NEXT_PUBLIC_ANALYTICS_RELEASE
const release = releaseValue && /^[a-z0-9._-]{1,40}$/i.test(releaseValue) ? releaseValue : undefined

const supportedVitals = new Set(['LCP', 'INP', 'CLS', 'TTFB', 'FCP'])

const reportVital: Parameters<typeof useReportWebVitals>[0] = metric => {
  if (!isAnalyticsActive() || !Number.isFinite(metric.value) ||
      !supportedVitals.has(metric.name)) return

  const initialNavigation = performance.getEntriesByType('navigation')[0]
  const url = new URL(metric.navigationURL || initialNavigation?.name || window.location.href, window.location.origin)
  if (url.origin !== window.location.origin) return
  const page = describeAnalyticsPage(url.pathname, url.searchParams)
  trackFeatureEvent('web_vital', {
    metric_name: metric.name,
    metric_value: metric.value,
    metric_delta: Number.isFinite(metric.delta) ? metric.delta : undefined,
    metric_rating: metric.rating,
    metric_id: metric.id,
    navigation_type: metric.navigationType,
    release,
  }, { page })
}

function WebVitals() {
  useReportWebVitals(reportVital)
  return null
}

export default function AnalyticsWebVitals() {
  return gaMeasurementId ? <WebVitals /> : null
}
