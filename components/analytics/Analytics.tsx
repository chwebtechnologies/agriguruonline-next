'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import Script from 'next/script'
import { usePathname } from 'next/navigation'
import {
  analyticsEnabled,
  gaMeasurementId,
  openAnalyticsPreferences,
  readAnalyticsConsent,
  setAnalyticsConsent,
  subscribeToAnalyticsConsent,
  type AnalyticsConsent,
} from '@/lib/analytics-consent'
import { setAnalyticsSession } from '@/lib/analytics-identity'
import { markAnalyticsTagReady, refreshAnalyticsIdentity, stopAnalytics, trackAnalyticsPage } from '@/lib/google-analytics'
import { monitorMarketFollowup } from '@/lib/market-analytics'
import { stopClarity, syncClarity } from '@/lib/microsoft-clarity'

const messages = {
  en: {
    title: 'Cookie Consent & Privacy Preferences',
    preferences: 'Analytics preferences',
    description:
      'We use cookies to ensure our platform functions properly, maintains security, and improves your experience.\n\nEssential cookies are required for login, account security, session management, and payment processing. Optional cookies may be used for analytics, preferences, and platform improvements.\n\nBy accepting, you consent to the use of optional cookies.',
    privacy: 'Privacy policy',
    allow: 'Accept All Cookies',
    decline: 'Decline Optional Cookies',
    close: 'Close cookie choices',
  },
  ar: {
    title: 'خيارات ملفات تعريف الارتباط',
    preferences: 'تفضيلات التحليلات',
    description: 'تساعد ملفات تعريف الارتباط الأساسية في حماية موقع AgriGuru Online وإبقائك مسجلاً للدخول. وبإذنك، نستخدم ملفات تعريف ارتباط اختيارية لفهم كيفية استخدام الموقع وتحسينه.',
    privacy: 'سياسة الخصوصية',
    allow: 'السماح بالملفات الاختيارية',
    decline: 'الأساسية فقط',
    close: 'إغلاق خيارات ملفات تعريف الارتباط',
  },
  fr: {
    title: 'Vos choix de cookies',
    preferences: 'Préférences d’analyse',
    description: 'Les cookies essentiels protègent AgriGuru Online et vous aident à rester connecté. Avec votre accord, nous utilisons des cookies facultatifs pour comprendre comment le site est utilisé et l’améliorer.',
    privacy: 'Politique de confidentialité',
    allow: 'Autoriser les cookies facultatifs',
    decline: 'Cookies essentiels',
    close: 'Fermer les choix de cookies',
  },
  zh: {
    title: '您的 Cookie 选项',
    preferences: '分析偏好设置',
    description: '必要的 Cookie 有助于保护 AgriGuru Online 的安全并保持您的登录状态。经您同意，我们会使用可选 Cookie 了解网站的使用情况并加以改进。',
    privacy: '隐私政策',
    allow: '允许可选 Cookie',
    decline: '仅使用必要 Cookie',
    close: '关闭 Cookie 选项',
  },
}

function getMessages(lang: string) {
  return messages[lang as keyof typeof messages] ?? messages.en
}

export function AnalyticsPreferencesButton({ lang }: { lang: string }) {
  if (!analyticsEnabled) return null
  return (
    <button
      type="button"
      className="cursor-pointer underline underline-offset-2 hover:text-foreground"
      onClick={() => window.dispatchEvent(new Event(openAnalyticsPreferences))}
    >
      {getMessages(lang).preferences}
    </button>
  )
}

function getServerConsent() {
  return undefined
}

function stopTrackingIfDeclined() {
  if (readAnalyticsConsent() === 'granted') return
  stopAnalytics()
  stopClarity()
}

function syncIdentity() {
  refreshAnalyticsIdentity()
  syncClarity()
}

export default function Analytics({ lang, userId }: { lang: string; userId?: string | null }) {
  const pathname = usePathname()
  const consent = useSyncExternalStore(subscribeToAnalyticsConsent, readAnalyticsConsent, getServerConsent)
  const [showPreferences, setShowPreferences] = useState(false)
  const panel = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLElement | null>(null)
  const copy = getMessages(lang)

  useEffect(() => {
    setAnalyticsSession(userId)
    syncIdentity()
  }, [userId])

  useEffect(() => {
    if (consent !== 'granted') return
    trackAnalyticsPage()
    syncClarity()
  }, [consent, pathname])

  useEffect(() => {
    if (gaMeasurementId) monitorMarketFollowup()
    const openPreferences = () => {
      trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      setShowPreferences(true)
    }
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
    window.addEventListener(openAnalyticsPreferences, openPreferences)
    window.addEventListener('auth-state-change', syncAuthChange)
    window.addEventListener('storage', syncAuthStorage)
    window.addEventListener('pageshow', syncIdentity)
    document.addEventListener('visibilitychange', syncOnReturn)
    return () => {
      unsubscribe()
      window.removeEventListener(openAnalyticsPreferences, openPreferences)
      window.removeEventListener('auth-state-change', syncAuthChange)
      window.removeEventListener('storage', syncAuthStorage)
      window.removeEventListener('pageshow', syncIdentity)
      document.removeEventListener('visibilitychange', syncOnReturn)
    }
  }, [])

  useEffect(() => {
    if (showPreferences) panel.current?.focus()
  }, [showPreferences])

  const close = () => {
    setShowPreferences(false)
    trigger.current?.focus()
    trigger.current = null
  }

  const choose = (choice: AnalyticsConsent) => {
    setAnalyticsConsent(choice)
    close()
  }

  return (
    <>
      {gaMeasurementId && consent === 'granted' && (
        <Script
          id="agriguru-google-analytics"
          src={`https://www.googletagmanager.com/gtag/js?id=${gaMeasurementId}`}
          strategy="afterInteractive"
          onReady={markAnalyticsTagReady}
        />
      )}
      {analyticsEnabled && (consent === null || showPreferences) && (
        <aside
          id="analytics-preferences-panel"
          ref={panel}
          tabIndex={-1}
          aria-labelledby="analytics-preferences-title"
          aria-describedby="analytics-preferences-description"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && showPreferences) close()
          }}
          className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[85] mx-auto max-h-[calc(100dvh-6rem-env(safe-area-inset-bottom))] max-w-2xl overflow-y-auto rounded-xl border border-border border-t-2 border-t-brand-blue bg-card px-5 py-3.5 text-sm text-foreground shadow-xl lg:left-auto lg:right-20 lg:bottom-[calc(1.5rem+env(safe-area-inset-bottom))]"
        >
          <div className="flex items-start justify-between gap-2">
            <h2 id="analytics-preferences-title" className="text-base font-semibold">{copy.title}</h2>
            {showPreferences && consent !== null && (
              <button type="button" aria-label={copy.close} onClick={close} className="cursor-pointer rounded px-2 hover:bg-muted">
                <span aria-hidden="true">×</span>
              </button>
            )}
          </div>
          <p id="analytics-preferences-description" className="mt-1 whitespace-pre-line text-muted-foreground">{copy.description}</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <Link href={`/${lang}/privacy-policy`} className="font-medium underline underline-offset-2 hover:text-brand-blue">
              {copy.privacy}
            </Link>
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:ms-auto">
              <button type="button" className="min-h-11 cursor-pointer rounded-md border border-border px-3 py-2 font-semibold hover:bg-muted" onClick={() => choose('denied')}>
                {copy.decline}
              </button>
              <button type="button" className="min-h-11 cursor-pointer rounded-md bg-brand-blue px-3 py-2 font-semibold text-white transition-colors hover:bg-brand-blue-hover" onClick={() => choose('granted')}>
                {copy.allow}
              </button>
            </div>
          </div>
        </aside>
      )}
    </>
  )
}
