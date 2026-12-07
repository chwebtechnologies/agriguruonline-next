import { getUserFromClientCookie } from '@/lib/membership-status'
import { PRIVATE_SEO_ROUTES } from '@/lib/seo-policy'

const configuredId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? ''
export const gaMeasurementId = /^G-[A-Z0-9]+$/.test(configuredId) ? configuredId : ''

const consentKey = 'ag_analytics_consent'
const pendingEventKey = 'ag_analytics_auth_event'
const preferenceChanged = 'analytics-preference-change'
export const openAnalyticsPreferences = 'open-analytics-preferences'

type Consent = 'granted' | 'denied'
type AuthEvent = 'login' | 'sign_up'
type AuthMethod = 'email' | 'google' | 'apple'

interface PendingAuthEvent {
  event: AuthEvent
  method: AuthMethod
  expiresAt: number
  userId: string | null
  pageLocation: string
}

type Tag = (...args: unknown[]) => void

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: Tag
    [key: `ga-disable-${string}`]: boolean | undefined
  }
}

let inMemoryConsent: Consent | undefined
let initialized = false
let tagReady = false
let previousPage = ''
let previousPathname = ''
let previousUserId: string | null = null
let fallbackAccountId: string | null | undefined
let pendingAuthEvent: PendingAuthEvent | null = null

export function readAnalyticsConsent(): Consent | null {
  if (!gaMeasurementId) return null
  try {
    const value = window.localStorage.getItem(consentKey)
    return value === 'granted' || value === 'denied' ? value : inMemoryConsent ?? null
  } catch {
    return inMemoryConsent ?? null
  }
}

export function subscribeToAnalyticsConsent(callback: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === consentKey || event.key === null) callback()
  }

  window.addEventListener(preferenceChanged, callback)
  window.addEventListener('storage', onStorage)
  window.addEventListener('pageshow', callback)
  return () => {
    window.removeEventListener(preferenceChanged, callback)
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('pageshow', callback)
  }
}

export function setAnalyticsConsent(value: Consent) {
  try {
    window.localStorage.setItem(consentKey, value)
    inMemoryConsent = undefined
  } catch {
    // Remember the choice for this page when storage is unavailable.
    inMemoryConsent = value
  }
  if (value === 'denied') stopAnalytics()
  window.dispatchEvent(new Event(preferenceChanged))
}

export function stopAnalytics() {
  if (!gaMeasurementId) return
  const win = window
  const wasDisabled = win[`ga-disable-${gaMeasurementId}`]
  win[`ga-disable-${gaMeasurementId}`] = true
  if (initialized && !wasDisabled) {
    win.gtag?.('consent', 'update', { analytics_storage: 'denied' })
    syncAnalyticsIdentity(null)
  }
  previousPage = ''
  previousPathname = ''
  pendingAuthEvent = null
  try {
    window.sessionStorage.removeItem(pendingEventKey)
  } catch {
    // Browser storage can be disabled.
  }
}

export function getAnalyticsAccountId(accountId: unknown) {
  // Only use internal numeric, UUID, or ObjectId account identifiers.
  const id = typeof accountId === 'string' || typeof accountId === 'number' ? String(accountId) : ''
  return /^(?:\d{1,30}|[a-f\d]{24}|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})$/i.test(id) ? id : null
}

export function setAnalyticsSession(userId: string | null | undefined) {
  fallbackAccountId = getUserFromClientCookie() ? undefined : userId
  refreshAnalyticsIdentity()
}

function getAnalyticsIdentity() {
  const user = getUserFromClientCookie()
  if (user) {
    fallbackAccountId = undefined
    return { userId: getAnalyticsAccountId(user.id || user.customer_id), authState: 'signed_in' }
  }
  return {
    userId: fallbackAccountId ?? null,
    authState: fallbackAccountId === undefined ? 'guest' : 'signed_in',
  }
}

function syncAnalyticsIdentity(userId: string | null) {
  if (previousUserId === userId) return
  window.gtag?.('set', { user_id: userId })
  previousUserId = userId
}

export function refreshAnalyticsIdentity() {
  if (initialized && readAnalyticsConsent() === 'granted') {
    syncAnalyticsIdentity(getAnalyticsIdentity().userId)
  }
}

function safePageLocation(url: URL) {
  const segments = url.pathname.split('/').filter(Boolean)
  const [lang, route] = segments
  if (!/^(en|ar|fr|zh)$/.test(lang ?? '')) return url.origin

  if (route && (PRIVATE_SEO_ROUTES.some((name) => name === route) || route === 'author')) {
    return `${url.origin}/${lang}/${route}`
  }

  const safeSegments = segments.map((segment) => {
    try {
      return /^[\p{L}\p{M}\p{N}_-]{1,160}$/u.test(decodeURIComponent(segment)) ? segment : '_'
    } catch {
      return '_'
    }
  })
  return `${url.origin}/${safeSegments.join('/')}`
}

function initialReferrer() {
  try {
    const url = new URL(document.referrer)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return ''
    return url.origin === window.location.origin ? safePageLocation(url) : url.origin
  } catch {
    return ''
  }
}

export function trackAnalyticsPage() {
  if (!gaMeasurementId || readAnalyticsConsent() !== 'granted') return
  const win = window
  const wasDisabled = win[`ga-disable-${gaMeasurementId}`]
  win[`ga-disable-${gaMeasurementId}`] = false

  const url = new URL(window.location.href)
  const pageLocation = safePageLocation(url)
  const pageChanged = previousPathname !== url.pathname
  const { userId, authState } = getAnalyticsIdentity()
  const page = {
    page_location: pageLocation,
    page_referrer: previousPage || initialReferrer(),
    page_title: new URL(pageLocation).pathname,
  }

  if (!initialized) {
    win.dataLayer ??= []
    win.gtag ??= function gtag() {
      // The Google tag consumes queued commands in the arguments-object format.
      // eslint-disable-next-line prefer-rest-params
      win.dataLayer?.push(arguments)
    }
    win.gtag('consent', 'default', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    })
    win.gtag('consent', 'update', { analytics_storage: 'granted' })
    win.gtag('js', new Date())
    win.gtag('set', page)
    syncAnalyticsIdentity(userId)
    win.gtag('config', gaMeasurementId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    })
    initialized = true
  } else {
    if (wasDisabled) win.gtag?.('consent', 'update', { analytics_storage: 'granted' })
    syncAnalyticsIdentity(userId)
    if (pageChanged) win.gtag?.('set', page)
  }

  if (pageChanged) {
    win.gtag?.('event', 'page_view', { ...page, auth_state: authState, send_to: gaMeasurementId })
    previousPathname = url.pathname
    previousPage = pageLocation
  }
  flushAuthEvent()
}

function flushAuthEvent() {
  if (!tagReady || !initialized || readAnalyticsConsent() !== 'granted') return
  let event = pendingAuthEvent
  pendingAuthEvent = null
  try {
    const storedEvent = window.sessionStorage.getItem(pendingEventKey)
    window.sessionStorage.removeItem(pendingEventKey)
    if (!event && storedEvent) event = JSON.parse(storedEvent)
  } catch {
    // The in-memory event still works when browser storage is disabled.
  }

  if (!event || typeof event.expiresAt !== 'number' || event.expiresAt <= Date.now()) return
  if (!['login', 'sign_up'].includes(event.event) || !['email', 'google', 'apple'].includes(event.method)) return
  if (typeof event.pageLocation !== 'string') return
  let url: URL
  try {
    url = new URL(event.pageLocation)
  } catch {
    return
  }
  if (url.origin !== window.location.origin) return
  const { userId, authState } = getAnalyticsIdentity()
  if (userId !== event.userId) return

  syncAnalyticsIdentity(userId)
  const pageLocation = safePageLocation(url)
  window.gtag?.('event', event.event, {
    method: event.method,
    auth_state: authState,
    page_location: pageLocation,
    page_title: new URL(pageLocation).pathname,
    send_to: gaMeasurementId,
  })
}

export function markAnalyticsTagReady() {
  tagReady = true
  flushAuthEvent()
}

export function trackSuccessfulAuth(event: AuthEvent, method: AuthMethod) {
  if (!gaMeasurementId || readAnalyticsConsent() !== 'granted') return
  try {
    pendingAuthEvent = {
      event,
      method,
      userId: getAnalyticsIdentity().userId,
      pageLocation: safePageLocation(new URL(window.location.href)),
      expiresAt: Date.now() + 60_000,
    }
    if (initialized && tagReady) {
      flushAuthEvent()
    } else {
      // Preserve a completed auth event if the app redirects before the tag loads.
      window.sessionStorage.setItem(pendingEventKey, JSON.stringify(pendingAuthEvent))
    }
  } catch {
    // Storage and analytics must never delay or block authentication.
  }
}
