'use client'

import { useEffect, useSyncExternalStore } from 'react'
import Script from 'next/script'
import { usePathname } from 'next/navigation'
import {
  analyticsEnabled,
  gaMeasurementId,
  readAnalyticsConsent,
  setAnalyticsConsent,
  subscribeToAnalyticsConsent,
} from '@/lib/analytics-consent'
import { setAnalyticsSession } from '@/lib/analytics-identity'
import { markAnalyticsTagReady, refreshAnalyticsIdentity, stopAnalytics, trackAnalyticsPage } from '@/lib/google-analytics'
import { monitorMarketFollowup } from '@/lib/market-analytics'
import { stopClarity, syncClarity } from '@/lib/microsoft-clarity'

const preferences = {
  en: { title: 'Analytics preferences', allow: 'Allow analytics cookies', decline: 'Turn off analytics' },
  ar: { title: 'تفضيلات التحليلات', allow: 'السماح بملفات تعريف ارتباط التحليلات', decline: 'إيقاف التحليلات' },
  fr: { title: 'Préférences d’analyse', allow: 'Autoriser les cookies d’analyse', decline: 'Désactiver l’analyse' },
  zh: { title: '分析偏好设置', allow: '允许分析 Cookie', decline: '关闭分析' },
}

function getServerConsent() {
  return undefined
}

export function AnalyticsPreferences({ lang }: { lang: string }) {
  const consent = useSyncExternalStore(subscribeToAnalyticsConsent, readAnalyticsConsent, getServerConsent)
  if (!analyticsEnabled) return null

  const copy = preferences[lang as keyof typeof preferences] ?? preferences.en
  return (
    <details className="w-full">
      <summary className="mx-auto w-fit cursor-pointer underline underline-offset-2 hover:text-foreground">
        {copy.title}
      </summary>
      <div role="group" aria-label={copy.title} className="mt-2 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          aria-pressed={consent === 'granted'}
          className="cursor-pointer rounded-md border border-border px-3 py-2 hover:text-foreground aria-pressed:border-current"
          onClick={() => setAnalyticsConsent('granted')}
        >
          {copy.allow}
        </button>
        <button
          type="button"
          aria-pressed={consent === 'denied'}
          className="cursor-pointer rounded-md border border-border px-3 py-2 hover:text-foreground aria-pressed:border-current"
          onClick={() => setAnalyticsConsent('denied')}
        >
          {copy.decline}
        </button>
      </div>
    </details>
  )
}

function stopTrackingIfDeclined() {
  if (readAnalyticsConsent() !== 'denied') return
  stopAnalytics()
  stopClarity()
}

function syncIdentity() {
  refreshAnalyticsIdentity()
  syncClarity()
}

export default function Analytics({ userId }: { userId?: string | null }) {
  const pathname = usePathname()
  const consent = useSyncExternalStore(subscribeToAnalyticsConsent, readAnalyticsConsent, getServerConsent)
  useEffect(() => {
    setAnalyticsSession(userId)
    syncIdentity()
  }, [userId])

  useEffect(() => {
    if (consent === undefined || consent === 'denied') return
    trackAnalyticsPage()
    syncClarity()
  }, [consent, pathname])

  useEffect(() => {
    if (gaMeasurementId) monitorMarketFollowup()
    const syncAuthChange = () => {
      setAnalyticsSession(undefined)
      syncIdentity()
    }
    const syncAuthStorage = (event: StorageEvent) => {
      if (event.key === 'auth_token' || event.key === null) syncIdentity()
    }
    const syncOnReturn = () => {
      if (document.visibilityState === 'visible') syncIdentity()
    }
    const unsubscribe = subscribeToAnalyticsConsent(stopTrackingIfDeclined)
    stopTrackingIfDeclined()
    window.addEventListener('auth-state-change', syncAuthChange)
    window.addEventListener('storage', syncAuthStorage)
    window.addEventListener('pageshow', syncIdentity)
    document.addEventListener('visibilitychange', syncOnReturn)
    return () => {
      unsubscribe()
      window.removeEventListener('auth-state-change', syncAuthChange)
      window.removeEventListener('storage', syncAuthStorage)
      window.removeEventListener('pageshow', syncIdentity)
      document.removeEventListener('visibilitychange', syncOnReturn)
    }
  }, [])

  if (!gaMeasurementId || consent === undefined || consent === 'denied') return null
  return (
    <Script
      id="agriguru-google-analytics"
      src={`https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}`}
      strategy="afterInteractive"
      onReady={markAnalyticsTagReady}
    />
  )
}
