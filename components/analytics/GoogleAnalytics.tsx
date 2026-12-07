'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import Script from 'next/script'
import { usePathname } from 'next/navigation'
import {
  gaMeasurementId,
  markAnalyticsTagReady,
  openAnalyticsPreferences,
  readAnalyticsConsent,
  refreshAnalyticsIdentity,
  setAnalyticsConsent,
  setAnalyticsSession,
  stopAnalytics,
  subscribeToAnalyticsConsent,
  trackAnalyticsPage,
} from '@/lib/google-analytics'

const messages = {
  en: {
    title: 'Analytics preferences',
    description: 'Allow optional Google Analytics cookies to help us understand how visitors use AgriGuru Online.',
    allow: 'Allow analytics',
    decline: 'Decline analytics',
  },
  ar: {
    title: 'تفضيلات التحليلات',
    description: 'اسمح بملفات تعريف الارتباط الاختيارية من Google Analytics لمساعدتنا على فهم كيفية استخدام الزوار لموقع AgriGuru Online.',
    allow: 'السماح بالتحليلات',
    decline: 'رفض التحليلات',
  },
  fr: {
    title: 'Préférences d’analyse',
    description: 'Autorisez les cookies facultatifs de Google Analytics pour nous aider à comprendre comment les visiteurs utilisent AgriGuru Online.',
    allow: 'Autoriser les cookies',
    decline: 'Refuser les cookies',
  },
  zh: {
    title: '分析偏好设置',
    description: '允许使用可选的 Google Analytics Cookie，帮助我们了解访客如何使用 AgriGuru Online。',
    allow: '允许分析',
    decline: '拒绝分析',
  },
}

function getMessages(lang: string) {
  return messages[lang as keyof typeof messages] ?? messages.en
}

export function AnalyticsPreferencesButton({ lang }: { lang: string }) {
  if (!gaMeasurementId) return null
  return (
    <button
      type="button"
      className="cursor-pointer underline underline-offset-2 hover:text-foreground"
      onClick={() => window.dispatchEvent(new Event(openAnalyticsPreferences))}
    >
      {getMessages(lang).title}
    </button>
  )
}

export default function GoogleAnalytics({ lang, userId }: { lang: string; userId?: string | null }) {
  const pathname = usePathname()
  const consent = useSyncExternalStore(subscribeToAnalyticsConsent, readAnalyticsConsent, () => undefined)
  const [showPreferences, setShowPreferences] = useState(false)
  const copy = getMessages(lang)

  useEffect(() => setAnalyticsSession(userId), [userId])

  useEffect(() => {
    if (consent === undefined) return
    if (consent === 'granted') trackAnalyticsPage()
    else stopAnalytics()
  }, [consent, pathname])

  useEffect(() => {
    const openPreferences = () => setShowPreferences(true)
    const syncAuthChange = () => setAnalyticsSession(undefined)
    window.addEventListener(openAnalyticsPreferences, openPreferences)
    window.addEventListener('auth-state-change', syncAuthChange)
    window.addEventListener('pageshow', refreshAnalyticsIdentity)
    document.addEventListener('visibilitychange', refreshAnalyticsIdentity)
    return () => {
      window.removeEventListener(openAnalyticsPreferences, openPreferences)
      window.removeEventListener('auth-state-change', syncAuthChange)
      window.removeEventListener('pageshow', refreshAnalyticsIdentity)
      document.removeEventListener('visibilitychange', refreshAnalyticsIdentity)
    }
  }, [])

  const choose = (choice: 'granted' | 'denied') => {
    setAnalyticsConsent(choice)
    setShowPreferences(false)
  }

  return (
    <>
      {consent === 'granted' && (
        <Script
          id="agriguru-google-analytics"
          src={`https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}`}
          strategy="afterInteractive"
          onReady={markAnalyticsTagReady}
        />
      )}
      {(consent === null || showPreferences) && (
        <aside
          aria-label={copy.title}
          className="fixed inset-x-3 bottom-3 z-[85] mx-auto max-w-lg rounded-xl border border-border bg-card p-4 text-sm text-foreground shadow-xl sm:inset-auto sm:inset-s-4 sm:bottom-4"
        >
          <p className="font-semibold">{copy.title}</p>
          <p className="mt-1 text-muted-foreground">{copy.description}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="cursor-pointer rounded-md border border-border px-3 py-2 font-medium hover:bg-muted" onClick={() => choose('denied')}>
              {copy.decline}
            </button>
            <button type="button" className="cursor-pointer rounded-md border border-border bg-muted px-3 py-2 font-medium hover:bg-accent" onClick={() => choose('granted')}>
              {copy.allow}
            </button>
          </div>
        </aside>
      )}
    </>
  )
}
