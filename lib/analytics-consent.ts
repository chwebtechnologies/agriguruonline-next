const googleId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? ''
const clarityId = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID?.trim() ?? ''

export const gaMeasurementId = /^G-[A-Z0-9]+$/.test(googleId) ? googleId : ''
export const clarityProjectId = /^[a-z0-9]{5,32}$/i.test(clarityId) ? clarityId : ''
export const analyticsEnabled = Boolean(gaMeasurementId || clarityProjectId)

const legacyConsentKey = 'ag_analytics_consent'
const consentKey = 'ag_analytics_consent_v2'
const preferenceChanged = 'analytics-preference-change'
export const openAnalyticsPreferences = 'open-analytics-preferences'

export type AnalyticsConsent = 'granted' | 'denied'
let inMemoryConsent: AnalyticsConsent | undefined

export function readAnalyticsConsent(): AnalyticsConsent | null {
  if (!analyticsEnabled) return null
  if (inMemoryConsent) return inMemoryConsent

  try {
    const saved = window.localStorage.getItem(consentKey)
    if (saved === 'denied') return 'denied'
    if (saved === 'both' || (saved === 'google' && !clarityProjectId) || (saved === 'clarity' && !gaMeasurementId)) {
      return 'granted'
    }
    if (saved) return null

    const legacy = window.localStorage.getItem(legacyConsentKey)
    if (legacy === 'denied') return 'denied'
    if (legacy === 'granted' && !clarityProjectId) return 'granted'
  } catch {
    // Optional analytics stays off when the saved preference cannot be read.
  }
  return null
}

export function subscribeToAnalyticsConsent(callback: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === consentKey || event.key === legacyConsentKey || event.key === null) {
      inMemoryConsent = undefined
      callback()
    }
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

export function setAnalyticsConsent(value: AnalyticsConsent) {
  try {
    const providers = gaMeasurementId && clarityProjectId ? 'both' : clarityProjectId ? 'clarity' : 'google'
    window.localStorage.setItem(consentKey, value === 'granted' ? providers : 'denied')
    inMemoryConsent = undefined
  } catch {
    inMemoryConsent = value
  }
  window.dispatchEvent(new Event(preferenceChanged))
}
