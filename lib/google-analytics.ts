import { gaMeasurementId, readAnalyticsConsent, type AnalyticsConsent } from '@/lib/analytics-consent'
import { getAnalyticsIdentity } from '@/lib/analytics-identity'
import { trackClarityAuthEvent } from '@/lib/microsoft-clarity'
import { PRIVATE_SEO_ROUTES } from '@/lib/seo-policy'

const pendingEventKey = 'ag_analytics_auth_event'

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

let initialized = false
let analyticsStorage: AnalyticsConsent = 'denied'
let tagReady = false
let previousPage = ''
let previousPathname = ''
let previousUserId: string | null = null
let pendingAuthEvent: PendingAuthEvent | null = null
let consentEpoch = 0

export function stopAnalytics() {
  if (!gaMeasurementId) return
  const win = window
  const wasDisabled = win[`ga-disable-${gaMeasurementId}`]
  if (!wasDisabled) consentEpoch += 1
  win[`ga-disable-${gaMeasurementId}`] = true
  if (initialized && !wasDisabled) {
    win.gtag?.('consent', 'update', { analytics_storage: 'denied' })
    analyticsStorage = 'denied'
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

export function getAnalyticsContext() {
  if (!gaMeasurementId || readAnalyticsConsent() !== 'granted') return null
  const { userId, authState } = getAnalyticsIdentity()
  return { userId, authState, consentEpoch }
}

export function trackFeatureEvent(
  name: string,
  parameters: Record<string, string | number | undefined>,
  pathname = window.location.pathname,
) {
  const context = getAnalyticsContext()
  if (!context) return false
  try {
    // Queue behind the Google tag while it loads, including on fast client navigation.
    if (!initialized || analyticsStorage !== 'granted' || window[`ga-disable-${gaMeasurementId}`]) trackAnalyticsPage()
    syncAnalyticsIdentity(context.userId)
    const url = new URL(window.location.origin)
    url.pathname = pathname
    const pageLocation = safePageLocation(url)
    window.gtag?.('event', name, {
      ...parameters,
      auth_state: context.authState,
      page_location: pageLocation,
      page_title: new URL(pageLocation).pathname,
      send_to: gaMeasurementId,
    })
    return true
  } catch {
    // Measurement must never block a user interaction.
    return false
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
  if (!gaMeasurementId) return
  const consent = readAnalyticsConsent()
  if (consent === 'denied') return
  const storage = consent ?? 'denied'
  const win = window
  win[`ga-disable-${gaMeasurementId}`] = false

  const url = new URL(window.location.href)
  const pageLocation = safePageLocation(url)
  const pageChanged = previousPathname !== url.pathname
  const identity = consent === 'granted' ? getAnalyticsIdentity() : null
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
    if (storage === 'granted') win.gtag('consent', 'update', { analytics_storage: storage })
    analyticsStorage = storage
    win.gtag('js', new Date())
    win.gtag('set', page)
    syncAnalyticsIdentity(identity?.userId ?? null)
    win.gtag('config', gaMeasurementId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    })
    initialized = true
  } else {
    if (analyticsStorage !== storage) {
      if (storage === 'denied') consentEpoch += 1
      win.gtag?.('consent', 'update', { analytics_storage: storage })
      analyticsStorage = storage
    }
    syncAnalyticsIdentity(identity?.userId ?? null)
    if (pageChanged) win.gtag?.('set', page)
  }

  if (pageChanged) {
    win.gtag?.('event', 'page_view', {
      ...page,
      ...(identity && { auth_state: identity.authState }),
      send_to: gaMeasurementId,
    })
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
  try {
    trackClarityAuthEvent(event)
  } catch {
    // A third-party tag must never delay sign-in or interfere with GA4.
  }
  if (!gaMeasurementId || readAnalyticsConsent() !== 'granted') return
  try {
    pendingAuthEvent = {
      event,
      method,
      userId: getAnalyticsIdentity().userId,
      pageLocation: safePageLocation(new URL(window.location.href)),
      expiresAt: Date.now() + 60_000,
    }
    if (initialized && tagReady && analyticsStorage === 'granted') {
      flushAuthEvent()
    } else {
      // Preserve a completed auth event if the app redirects before the tag loads.
      window.sessionStorage.setItem(pendingEventKey, JSON.stringify(pendingAuthEvent))
    }
  } catch {
    // Storage and analytics must never delay or block authentication.
  }
}
