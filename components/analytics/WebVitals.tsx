'use client'

import { useReportWebVitals } from 'next/web-vitals'
import { describeAnalyticsPage } from '@/lib/analytics-page'
import { gaMeasurementId, getAnalyticsPreference } from '@/lib/analytics-consent'
import { trackFeatureEvent } from '@/lib/google-analytics'

const releaseValue = process.env.NEXT_PUBLIC_ANALYTICS_RELEASE
const release = releaseValue && /^[a-z0-9._-]{1,40}$/i.test(releaseValue) ? releaseValue : undefined

const reportVital: Parameters<typeof useReportWebVitals>[0] = metric => {
  if (getAnalyticsPreference() !== 'cookies' || !Number.isFinite(metric.value) ||
      (metric.name !== 'LCP' && metric.name !== 'INP' && metric.name !== 'CLS')) return

  const initialNavigation = performance.getEntriesByType('navigation')[0]
  const url = new URL(metric.navigationURL || initialNavigation?.name || window.location.href, window.location.origin)
  if (url.origin !== window.location.origin) return
  const page = describeAnalyticsPage(url.pathname, url.searchParams)
  trackFeatureEvent('web_vital', {
    metric_name: metric.name,
    metric_value: metric.value,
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
