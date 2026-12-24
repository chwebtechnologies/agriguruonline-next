import { PRODUCTION_APEX_HOSTNAME } from '@/lib/seo-policy'

const analyticsTestMode = process.env.NEXT_PUBLIC_ANALYTICS_TEST_MODE === 'true'
const allowLocalhost = process.env.NEXT_PUBLIC_ANALYTICS_ALLOW_LOCALHOST === 'true'
// Public IDs for the website stream, GTM container and Clarity project.
const productionGoogleId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim() ?? 'G-PR8FF61L5P'
const productionGtmId = process.env.NEXT_PUBLIC_GTM_CONTAINER_ID?.trim() ?? 'GTM-W9Z354LW'
const productionClarityId = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID?.trim() ?? 'x4a3yvf1fh'
const testGoogleId = process.env.NEXT_PUBLIC_TEST_GA_MEASUREMENT_ID?.trim() ?? ''
const testGtmId = process.env.NEXT_PUBLIC_TEST_GTM_CONTAINER_ID?.trim() ?? ''
const testClarityId = process.env.NEXT_PUBLIC_TEST_CLARITY_PROJECT_ID?.trim() ?? ''
const googleId = analyticsTestMode ? (testGoogleId !== productionGoogleId ? testGoogleId : '') : productionGoogleId
const gtmId = analyticsTestMode ? (testGtmId !== productionGtmId ? testGtmId : '') : productionGtmId
const clarityId = analyticsTestMode ? (testClarityId !== productionClarityId ? testClarityId : '') : productionClarityId

export const gaMeasurementId = /^G-[A-Z0-9]+$/.test(googleId) ? googleId : ''
export const gtmContainerId = /^GTM-[A-Z0-9]+$/.test(gtmId) ? gtmId : ''
export const clarityProjectId = /^[a-z0-9]{5,32}$/i.test(clarityId) ? clarityId : ''
export const analyticsEnabled = Boolean(gaMeasurementId || gtmContainerId || clarityProjectId)

function isLoopbackHost(hostname: string) {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
}

export function isAnalyticsHost() {
  if (typeof window === 'undefined') return false
  const hostname = window.location.hostname
  const productionHost = hostname === PRODUCTION_APEX_HOSTNAME || hostname === `www.${PRODUCTION_APEX_HOSTNAME}`
  if (analyticsTestMode) return !productionHost
  return productionHost || (allowLocalhost && isLoopbackHost(hostname))
}

const legacyConsentKey = 'ag_analytics_consent'
const consentKey = 'ag_analytics_consent_v2'
const preferenceChanged = 'analytics-preference-change'

export type AnalyticsPreference = 'cookieless' | 'cookies' | 'denied'
export type AnalyticsConsentSource =
  | 'saved_preference'
  | 'geo_non_restricted'
  | 'geo_restricted'
  | 'geo_unavailable'
  | 'loopback_dev'

// Clarity requires an affirmative choice in the EEA, UK, and Switzerland.
const consentRequiredCountries = new Set([
  'AT', 'BE', 'BG', 'CH', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'EU', 'FI', 'FR',
  'GB', 'GR', 'HR', 'HU', 'IE', 'IS', 'IT', 'LI', 'LT', 'LU', 'LV', 'MT',
  'NL', 'NO', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK', 'UK',
])

let inMemoryPreference: AnalyticsPreference | undefined
let regionalDefault: AnalyticsPreference | undefined
let regionalConsentSource: AnalyticsConsentSource | undefined
let regionalDefaultRequest: Promise<void> | undefined

export function getAnalyticsConsentSource(): AnalyticsConsentSource | undefined {
  if (!analyticsEnabled || !isAnalyticsHost()) return undefined
  if (inMemoryPreference !== undefined) return 'saved_preference'
  try {
    const saved = window.localStorage.getItem(consentKey)
    if (saved === 'cookies' || saved === 'cookieless' || saved === 'denied') return 'saved_preference'
    if (saved === null && window.localStorage.getItem(legacyConsentKey) === 'denied') return 'saved_preference'
    if (isLoopbackHost(window.location.hostname)) return 'loopback_dev'
    return regionalConsentSource
  } catch {
    return undefined
  }
}

export function getAnalyticsPreference(): AnalyticsPreference | undefined {
  if (!analyticsEnabled || !isAnalyticsHost()) return 'denied'
  if (inMemoryPreference !== undefined) return inMemoryPreference

  try {
    const saved = window.localStorage.getItem(consentKey)
    if (saved === 'cookies' || saved === 'cookieless' || saved === 'denied') return saved
    if (saved === null && window.localStorage.getItem(legacyConsentKey) === 'denied') return 'denied'
    // An enabled loopback host is a developer test and has no ingress country.
    if (isLoopbackHost(window.location.hostname)) return 'cookies'
    return regionalDefault
  } catch {
    // An existing opt-out cannot be checked if storage is inaccessible.
    return 'denied'
  }
}

export function isAnalyticsActive() {
  const preference = getAnalyticsPreference()
  return preference === 'cookies' || preference === 'cookieless'
}

export function loadAnalyticsDefault() {
  if (!analyticsEnabled || !isAnalyticsHost()) return
  regionalDefaultRequest ??= (async () => {
    // Use the same-origin country endpoint. Unknown locations use cookieless measurement.
    let preference: AnalyticsPreference = 'cookieless'
    let source: AnalyticsConsentSource = 'geo_unavailable'
    try {
      const response = await fetch('/api/geo', { cache: 'no-store', signal: AbortSignal.timeout(3000) })
      if (response.ok) {
        const { country } = await response.json()
        if (typeof country === 'string' && /^[A-Z]{2}$/.test(country) && country !== 'XX' && country !== 'ZZ') {
          if (consentRequiredCountries.has(country)) {
            source = 'geo_restricted'
          } else {
            preference = 'cookies'
            source = 'geo_non_restricted'
          }
        }
      }
    } catch {
      // The site can measure page views when the country endpoint is unavailable.
      source = 'geo_unavailable'
    }
    regionalDefault = preference
    regionalConsentSource = source
    window.dispatchEvent(new Event(preferenceChanged))
  })()
}

export function subscribeToAnalyticsPreference(callback: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === consentKey || event.key === legacyConsentKey || event.key === null) {
      inMemoryPreference = undefined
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

export function setAnalyticsPreference(preference: AnalyticsPreference) {
  if (!isAnalyticsHost()) return
  try {
    window.localStorage.setItem(consentKey, preference)
    inMemoryPreference = undefined
  } catch {
    inMemoryPreference = preference
  }
  window.dispatchEvent(new Event(preferenceChanged))
}
