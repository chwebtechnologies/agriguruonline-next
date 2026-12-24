import {
  gaMeasurementId,
  getAnalyticsConsentSource,
  getAnalyticsPreference,
  gtmContainerId,
  isAnalyticsActive,
} from '@/lib/analytics-consent'
import { getAnalyticsIdentity } from '@/lib/analytics-identity'
import { trackClarityAuthEvent } from '@/lib/microsoft-clarity'
import { describeAnalyticsPage, type AnalyticsPage } from '@/lib/analytics-page'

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
let tagReady = false
let previousPage = ''
let previousPathname = ''
let pageViewId: string | undefined
let pendingAuthEvent: PendingAuthEvent | null = null
let consentEpoch = 0
let analyticsStorage: 'granted' | 'denied' | undefined
let gtmAnalyticsActive: boolean | undefined
let gtmStarted = false

export function syncGoogleAnalyticsConsent() {
  if (!gaMeasurementId && !gtmContainerId) return
  const preference = getAnalyticsPreference()
  const active = preference === 'cookies' || preference === 'cookieless'
  if (analyticsStorage === undefined && !active) return

  const win = window
  const storage = preference === 'cookies' ? 'granted' : 'denied'
  if (analyticsStorage === undefined) {
    win.dataLayer ??= []
    win.gtag ??= function gtag() {
      // The Google tag consumes queued commands in the arguments-object format.
      // eslint-disable-next-line prefer-rest-params
      win.dataLayer?.push(arguments)
    }
    win.gtag('consent', 'default', {
      analytics_storage: storage,
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    })
    if (gtmContainerId) {
      win.dataLayer.push({ agriguru_analytics_active: active })
      gtmAnalyticsActive = active
      if (!gtmStarted) {
        // Standard GTM initialization event required for Container Loaded / All Pages triggers.
        win.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' })
        gtmStarted = true
      }
    }
    win.gtag('js', new Date())
  } else {
    if (storage !== analyticsStorage) win.gtag?.('consent', 'update', { analytics_storage: storage })
    if (gtmContainerId && active !== gtmAnalyticsActive) {
      win.dataLayer?.push({ agriguru_analytics_active: active })
      gtmAnalyticsActive = active
    }
  }
  analyticsStorage = storage
  if (initialized && active) win[`ga-disable-${gaMeasurementId}`] = false
}

export function stopAnalytics() {
  syncGoogleAnalyticsConsent()
  if (!gaMeasurementId) return
  const win = window
  const wasDisabled = win[`ga-disable-${gaMeasurementId}`]
  if (!wasDisabled) consentEpoch += 1
  win[`ga-disable-${gaMeasurementId}`] = true
  previousPage = ''
  previousPathname = ''
  pageViewId = undefined
  pendingAuthEvent = null
  try {
    window.sessionStorage.removeItem(pendingEventKey)
  } catch {
    // Browser storage can be disabled.
  }
}

export function refreshAnalyticsIdentity() {
  if (initialized && isAnalyticsActive()) {
    window.gtag?.('set', { auth_state: getAnalyticsIdentity().authState })
  }
}

export function getAnalyticsContext() {
  if (!gaMeasurementId || !isAnalyticsActive()) return null
  const { userId, authState } = getAnalyticsIdentity()
  return { userId, authState, consentEpoch }
}

type AnalyticsContext = NonNullable<ReturnType<typeof getAnalyticsContext>>
type AnalyticsEventParamValue =
  | string
  | number
  | boolean
  | undefined
  | Array<Record<string, string | number | undefined>>

export function trackFeatureEvent(
  name: string,
  parameters: Record<string, AnalyticsEventParamValue>,
  source?: string | { page: AnalyticsPage; viewId?: string; identity?: AnalyticsContext },
) {
  const snapshot = typeof source === 'object' ? source : undefined
  const current = getAnalyticsContext()
  if (!current || (snapshot?.identity && snapshot.identity.consentEpoch !== current.consentEpoch)) return false
  const context = snapshot?.identity ?? current
  try {
    const url = new URL(window.location.href)
    const pathname = typeof source === 'string' ? source : url.pathname
    const page = snapshot?.page ?? describeAnalyticsPage(pathname, pathname === url.pathname ? url.searchParams : new URLSearchParams())
    const location = url.origin + page.path
    const needsPage = !snapshot && pathname === url.pathname &&
      (previousPage !== location || previousPathname !== pathname)
    if (!initialized || needsPage) trackAnalyticsPage()
    window.gtag?.('event', name, {
      ...parameters,
      auth_state: context.authState,
      ...pageParameters(page, url.origin),
      ag_page_view_id: snapshot?.viewId ?? (previousPage === location ? pageViewId : undefined),
      send_to: gaMeasurementId,
    })
    return true
  } catch {
    // Measurement must never block a user interaction.
    return false
  }
}

function safePageLocation(url: URL) {
  return url.origin + describeAnalyticsPage(url.pathname, url.searchParams).path
}

function pageParameters(page: AnalyticsPage, origin: string) {
  return {
    page_location: origin + page.path,
    page_title: page.title,
    page_group: page.group,
    site_language: page.language,
    listing_page: page.listingPage,
  }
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

function landingCampaign(query: URLSearchParams) {
  function campaignLabel(key: string) {
    const values = query.getAll(key)
    const value = values.length === 1 ? values[0].trim() : ''
    return /^[a-z0-9][a-z0-9 ._+/\-]{0,79}$/i.test(value) ? value : undefined
  }

  // Keep the tracked URL sanitized while passing ordinary campaign labels to GA4.
  const id = campaignLabel('utm_id')
  const source = campaignLabel('utm_source')
  const medium = campaignLabel('utm_medium')
  const name = campaignLabel('utm_campaign')
  const term = campaignLabel('utm_term')
  const content = campaignLabel('utm_content')
  return {
    ...(id && { campaign_id: id }),
    ...(source && { campaign_source: source }),
    ...(medium && { campaign_medium: medium }),
    ...(name && { campaign_name: name }),
    ...(term && { campaign_term: term }),
    ...(content && { campaign_content: content }),
  }
}

type LandingCampaign = ReturnType<typeof landingCampaign>
let landingCampaignSnapshot: LandingCampaign | undefined

function getLandingCampaignSnapshot(currentQuery: URLSearchParams): LandingCampaign {
  if (landingCampaignSnapshot !== undefined) return landingCampaignSnapshot
  landingCampaignSnapshot = landingCampaign(currentQuery)
  return landingCampaignSnapshot
}

// Snapshot initial landing attribution synchronously before /api/geo resolves
// so fast internal navigation cannot drop campaign parameters.
if (typeof window !== 'undefined') {
  try {
    landingCampaignSnapshot = landingCampaign(new URL(window.location.href).searchParams)
  } catch {
    landingCampaignSnapshot = {}
  }
}

export function trackAnalyticsPage(route?: AnalyticsPage) {
  if (!gaMeasurementId || !isAnalyticsActive()) return
  const win = window
  win[`ga-disable-${gaMeasurementId}`] = false

  const url = new URL(window.location.href)
  route ??= describeAnalyticsPage(url.pathname, url.searchParams)
  const page = pageParameters(route, url.origin)
  const pageChanged = previousPage !== page.page_location || previousPathname !== url.pathname
  const location = { page_location: page.page_location, page_title: page.page_title, page_referrer: previousPage || initialReferrer() }
  const { authState } = getAnalyticsIdentity()
  const consentSource = getAnalyticsConsentSource()

  if (!initialized) {
    syncGoogleAnalyticsConsent()
    win.gtag?.('set', location)
    win.gtag?.('config', gaMeasurementId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      ...(consentSource ? { consent_source: consentSource } : {}),
      ...getLandingCampaignSnapshot(url.searchParams),
    })
    initialized = true
  } else if (pageChanged) {
    win.gtag?.('set', location)
  }

  win.gtag?.('set', {
    auth_state: authState,
    page_group: route.group,
    site_language: route.language,
    ...(consentSource ? { consent_source: consentSource } : {}),
  })
  if (pageChanged) {
    pageViewId = typeof window.crypto?.randomUUID === 'function'
      ? window.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
    win.gtag?.('event', 'page_view', {
      ...page,
      page_referrer: location.page_referrer,
      auth_state: authState,
      ...(consentSource ? { consent_source: consentSource } : {}),
      ag_page_view_id: pageViewId,
      send_to: gaMeasurementId,
    })
    previousPage = page.page_location
    previousPathname = url.pathname
  }
  flushAuthEvent()
  return pageViewId
}

function flushAuthEvent() {
  if (!tagReady || !initialized || !isAnalyticsActive()) return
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

  if (event.event === 'login' && authState !== 'signed_in') return
  trackFeatureEvent(event.event, { method: event.method }, { page: describeAnalyticsPage(url.pathname, url.searchParams) })
}

export function markAnalyticsTagReady() {
  tagReady = true
  flushAuthEvent()
}

export function trackAnalyticsException(description: string, fatal = false) {
  trackFeatureEvent('exception', {
    description: description.slice(0, 150),
    fatal,
  })
}

export function trackSuccessfulAuth(event: AuthEvent, method: AuthMethod) {
  try {
    trackClarityAuthEvent(event)
  } catch {
    // A third-party tag must never delay sign-in or interfere with GA4.
  }
  if (!gaMeasurementId || !isAnalyticsActive()) return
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
