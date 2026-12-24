'use client'

import { useEffect, useLayoutEffect, useMemo, useSyncExternalStore } from 'react'
import Script from 'next/script'
import { usePathname, useSearchParams } from 'next/navigation'
import { describeAnalyticsPage } from '@/lib/analytics-page'
import {
  analyticsEnabled,
  gaMeasurementId,
  getAnalyticsPreference,
  gtmContainerId,
  isAnalyticsHost,
  isAnalyticsActive,
  loadAnalyticsDefault,
  setAnalyticsPreference,
  subscribeToAnalyticsPreference,
} from '@/lib/analytics-consent'
import { setAnalyticsSession } from '@/lib/analytics-identity'
import { markAnalyticsTagReady, refreshAnalyticsIdentity, stopAnalytics, syncGoogleAnalyticsConsent, trackAnalyticsPage } from '@/lib/google-analytics'
import { monitorMarketFollowup } from '@/lib/market-analytics'
import { stopClarity, syncClarity } from '@/lib/microsoft-clarity'
import { monitorSitePage } from '@/lib/site-analytics'

const preferences = {
  en: {
    title: 'Analytics preferences',
    description: 'Analytics cookies help Google Analytics and Microsoft Clarity recognize the same browser across pages and visits.',
    cookies: 'Allow analytics cookies',
    cookieless: 'Use analytics without cookies',
    denied: 'Stop analytics',
  },
  ar: {
    title: 'تفضيلات التحليلات',
    description: 'تساعد ملفات تعريف ارتباط التحليلات Google Analytics وMicrosoft Clarity على التعرّف على المتصفح نفسه عبر الصفحات والزيارات.',
    cookies: 'السماح بملفات تعريف ارتباط التحليلات',
    cookieless: 'استخدام التحليلات بدون ملفات تعريف الارتباط',
    denied: 'إيقاف التحليلات',
  },
  fr: {
    title: 'Préférences d’analyse',
    description: 'Les cookies d’analyse aident Google Analytics et Microsoft Clarity à reconnaître le même navigateur sur plusieurs pages et visites.',
    cookies: 'Autoriser les cookies d’analyse',
    cookieless: 'Utiliser la mesure sans cookies',
    denied: 'Arrêter la mesure',
  },
  zh: {
    title: '分析偏好设置',
    description: '分析 Cookie 可帮助 Google Analytics 和 Microsoft Clarity 在不同页面和访问中识别同一浏览器。',
    cookies: '允许分析 Cookie',
    cookieless: '使用无 Cookie 分析',
    denied: '停止分析',
  },
}

function getServerPreference() {
  return undefined
}

export function AnalyticsPreferences({ lang, compact = false }: { lang: string; compact?: boolean }) {
  const preference = useSyncExternalStore(subscribeToAnalyticsPreference, getAnalyticsPreference, getServerPreference)
  if (!analyticsEnabled || (preference !== undefined && !isAnalyticsHost())) return null

  const copy = preferences[lang as keyof typeof preferences] ?? preferences.en
  return (
    <details className={compact ? "relative" : "w-full"} data-analytics-ignore>
      <summary className="mx-auto w-fit cursor-pointer underline underline-offset-2 hover:text-foreground">
        {copy.title}
      </summary>
      <div role="group" aria-label={copy.title} className={compact ? "absolute bottom-full right-0 z-10 mb-2 grid w-56 gap-2 rounded-md border border-border bg-card p-2 shadow-lg" : "mt-2 flex flex-wrap justify-center gap-2"}>
        <p className="basis-full">{copy.description}</p>
        {(['cookies', 'cookieless', 'denied'] as const).map(option => (
          <button
            key={option}
            type="button"
            aria-pressed={preference === option}
            className="cursor-pointer rounded-md border border-border px-3 py-2 hover:text-foreground aria-pressed:border-current"
            onClick={() => setAnalyticsPreference(option)}
          >
            {copy[option]}
          </button>
        ))}
      </div>
    </details>
  )
}

function applyAnalyticsPreference() {
  const preference = getAnalyticsPreference()
  if (preference === undefined) {
    loadAnalyticsDefault()
    return
  }
  if (preference !== 'denied') {
    syncGoogleAnalyticsConsent()
    syncClarity()
    return
  }
  stopAnalytics()
  stopClarity()
}

function syncIdentity() {
  refreshAnalyticsIdentity()
  syncClarity()
}

export function AnalyticsSession({ userId }: { userId?: string | null }) {
  useEffect(() => {
    setAnalyticsSession(userId)
    if (isAnalyticsActive()) syncIdentity()
  }, [userId])

  return null
}

export default function Analytics() {
  const pathname = usePathname()
  const query = useSearchParams()
  const page = describeAnalyticsPage(pathname, query)
  const { path, group, language, title, listingPage } = page
  const reportPage = useMemo(() => ({ path, group, language, title, listingPage }), [path, group, language, title, listingPage])
  const trackingActive = useSyncExternalStore(subscribeToAnalyticsPreference, isAnalyticsActive, getServerPreference)
  useLayoutEffect(() => {
    // Queue consent before the afterInteractive scripts can execute.
    if (trackingActive) syncGoogleAnalyticsConsent()
  }, [trackingActive])

  useEffect(() => {
    if (!trackingActive) return
    const viewId = trackAnalyticsPage(reportPage)
    syncClarity()
    if (viewId) return monitorSitePage(reportPage, viewId)
  }, [trackingActive, pathname, reportPage])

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
    const unsubscribe = subscribeToAnalyticsPreference(applyAnalyticsPreference)
    if (!isAnalyticsActive()) applyAnalyticsPreference()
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

  if (!trackingActive) return null

  return (
    <>
      {gtmContainerId && (
        <Script
          id="agriguru-google-tag-manager"
          src={`https://www.googletagmanager.com/gtm.js?id=${gtmContainerId}`}
          strategy="afterInteractive"
        />
      )}
      {gaMeasurementId && (
        <Script
          id="agriguru-google-analytics"
          src={`https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}`}
          strategy="afterInteractive"
          onReady={markAnalyticsTagReady}
        />
      )}
    </>
  )
}
