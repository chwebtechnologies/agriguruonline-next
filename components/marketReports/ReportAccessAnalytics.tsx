'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import { isAnalyticsActive, subscribeToAnalyticsPreference } from '@/lib/analytics-consent'
import { trackFeatureEvent } from '@/lib/google-analytics'

const serverSnapshot = () => false

export default function ReportAccessAnalytics({ status }: {
  status: 'loading' | 'ready' | 'error' | 'download_available' | 'membership_required' | 'login_required'
}) {
  const enabled = useSyncExternalStore(subscribeToAnalyticsPreference, isAnalyticsActive, serverSnapshot)
  const previous = useRef<typeof status | undefined>(undefined)
  const opened = useRef(false)

  useEffect(() => {
    if (!enabled || previous.current === status) return
    previous.current = status
    if (status === 'loading') return
    trackFeatureEvent('report_access_result', { outcome: status })
    if (status === 'ready' && !opened.current) {
      opened.current = trackFeatureEvent('market_report_open', { reader_type: 'pdf' })
    }
  }, [enabled, status])

  return null
}
