import { clarityProjectId, getAnalyticsPreference, isAnalyticsActive } from '@/lib/analytics-consent'
import { describeAnalyticsPage } from '@/lib/analytics-page'
import { getAnalyticsIdentity } from '@/lib/analytics-identity'
import { isHomePagePath } from '@/lib/watchlist-utils'

type AuthEvent = 'login' | 'sign_up'
type AnalyticsStorage = 'granted' | 'denied'
type ClarityCommand =
  | ['consentv2', { ad_Storage: 'denied'; analytics_Storage: AnalyticsStorage }]
  | ['set', string, string]
  | ['event', string]
  | ['upgrade', string]

type Clarity = ((...command: ClarityCommand) => unknown) & { q?: ClarityCommand[]; v?: string }

const releaseValue = process.env.NEXT_PUBLIC_ANALYTICS_RELEASE
const releaseTag = releaseValue && /^[a-z0-9._-]{1,40}$/i.test(releaseValue) ? releaseValue : undefined

declare global {
  interface Window {
    clarity?: Clarity
  }
}

interface PendingAuthEvent {
  event: AuthEvent
  userId: string | null
  expiresAt: number
}

const authEventKey = 'ag_clarity_auth_event'
let tag: HTMLScriptElement | undefined
let cancelStartup: (() => void) | undefined
let revoking = false
let analyticsStorage: AnalyticsStorage | undefined
let previousPathname: string | undefined
let previousIdentity: ReturnType<typeof getAnalyticsIdentity> | undefined
let pendingAuthEvent: PendingAuthEvent | null = null

function expireClarityCookies() {
  try {
    const host = window.location.hostname
    const domainParts = host.split('.')
    const domains = ['', `; domain=${host}`]
    if (domainParts.length >= 2 && !/^\d+(\.\d+){3}$/.test(host)) {
      domains.push(`; domain=.${domainParts.slice(-2).join('.')}`)
    }
    for (const name of ['_clck', '_clsk']) {
      for (const domain of domains) {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`
      }
    }
  } catch {
    // Cookie access may be restricted by browser policy.
  }
}

function ensureClarityQueue() {
  if (typeof window === 'undefined') return
  if (window.clarity) return
  const queue: Clarity = (...command) => { queue.q?.push(command) }
  queue.q = []
  window.clarity = queue
}

function syncConsent(storage: AnalyticsStorage) {
  if (analyticsStorage === storage) return
  if (analyticsStorage === 'granted' && storage === 'denied') {
    expireClarityCookies()
  }
  const commands: ClarityCommand[] = [
    ['consentv2', { ad_Storage: 'denied', analytics_Storage: storage }],
    ['set', 'analytics_mode', storage === 'granted' ? 'cookies' : 'cookieless'],
    ...(releaseTag ? [['set', 'release', releaseTag] as ClarityCommand] : []),
  ]
  // Ensure consentv2 and mode tags precede any events queued before syncClarity() ran.
  if (analyticsStorage === undefined && window.clarity?.q && window.clarity.q.length > 0 && !window.clarity.v) {
    window.clarity.q.unshift(...commands)
  } else {
    for (const command of commands) window.clarity?.(...command)
  }
  analyticsStorage = storage
}

export function syncClarity() {
  const preference = getAnalyticsPreference()
  if (!clarityProjectId || revoking || preference === undefined || preference === 'denied') return
  const storage = preference === 'cookies' ? 'granted' : 'denied'

  if (!tag) {
    ensureClarityQueue()
    const queue = window.clarity
    syncConsent(storage)

    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.clarity.ms/tag/${clarityProjectId}`
    script.onload = () => {
      previousPathname = undefined
      syncClarity()
    }
    script.onerror = () => {
      script.remove()
      tag = undefined
      analyticsStorage = undefined
      previousPathname = undefined
      if (window.clarity === queue) delete window.clarity
    }
    tag = script
    const path = window.location.pathname
    if (isHomePagePath(path, document.documentElement.lang)) {
      let idle: number | undefined
      function cleanup() {
        window.removeEventListener('load', afterLoad)
        window.removeEventListener('pointerdown', start, true)
        window.removeEventListener('keydown', start, true)
        window.removeEventListener('scroll', start, true)
        if (idle !== undefined) window.cancelIdleCallback(idle)
        cancelStartup = undefined
      }
      function start() {
        cleanup()
        if (isAnalyticsActive() && !revoking) document.head.appendChild(script)
      }
      function afterLoad() {
        if ('requestIdleCallback' in window) idle = window.requestIdleCallback(start, { timeout: 1000 })
        else start()
      }
      cancelStartup = cleanup
      window.addEventListener('pointerdown', start, { once: true, capture: true, passive: true })
      window.addEventListener('keydown', start, { once: true, capture: true })
      window.addEventListener('scroll', start, { once: true, capture: true, passive: true })
      if (document.readyState === 'complete') afterLoad()
      else window.addEventListener('load', afterLoad, { once: true })
    } else {
      document.head.appendChild(script)
    }
  } else {
    syncConsent(storage)
  }

  const identity = getAnalyticsIdentity()
  const url = new URL(window.location.href)
  const page = describeAnalyticsPage(url.pathname, url.searchParams)
  const pathname = page.path
  if (
    previousPathname !== pathname ||
    previousIdentity?.authState !== identity.authState ||
    previousIdentity?.userId !== identity.userId
  ) {
    window.clarity?.('set', 'auth_state', identity.authState)
    window.clarity?.('set', 'page_group', page.group)
    window.clarity?.('set', 'site_language', page.language)
    if (page.listingPage) {
      window.clarity?.('set', 'listing_view', page.title)
    }
    if (previousIdentity?.authState === 'signed_in' && identity.authState === 'guest') {
      window.clarity?.('event', 'logout')
    }
    previousPathname = pathname
    previousIdentity = identity
  }

  flushAuthEvent(identity)
}

function flushAuthEvent(identity: ReturnType<typeof getAnalyticsIdentity>) {
  // Wait for the vendor API so a redirect during loading can carry the event forward.
  if (!window.clarity?.v) return
  let pending = pendingAuthEvent
  pendingAuthEvent = null
  try {
    const stored = window.sessionStorage.getItem(authEventKey)
    window.sessionStorage.removeItem(authEventKey)
    if (!pending && stored) pending = JSON.parse(stored)
  } catch {
    // Keep analytics independent of storage restrictions.
  }

  if (
    pending && (pending.event === 'login' || pending.event === 'sign_up') &&
    pending.expiresAt > Date.now() && (pending.event === 'sign_up' || identity.authState === 'signed_in') &&
    identity.userId === pending.userId
  ) {
    window.clarity('event', pending.event)
  }
}

export function trackClarityAuthEvent(event: AuthEvent) {
  if (!clarityProjectId || !isAnalyticsActive()) return
  const { userId } = getAnalyticsIdentity()
  pendingAuthEvent = { event, userId, expiresAt: Date.now() + 60_000 }
  try {
    window.sessionStorage.setItem(authEventKey, JSON.stringify(pendingAuthEvent))
  } catch {
    // The event can still be sent on the current page.
  }
  syncClarity()
}

export function stopClarity() {
  if (!clarityProjectId) return
  pendingAuthEvent = null
  try {
    window.sessionStorage.removeItem(authEventKey)
  } catch {
    // Storage can be unavailable.
  }

  if (cancelStartup) {
    cancelStartup()
    tag = undefined
    analyticsStorage = undefined
    previousPathname = undefined
    previousIdentity = undefined
    delete window.clarity
    return
  }

  if (!tag || revoking) return
  revoking = true
  if (window.clarity?.q) window.clarity.q.length = 0
  tag.onload = null
  try {
    window.clarity?.('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' })
  } finally {
    // Clarity can still record cookieless interactions in denial mode. Reload
    // into a document where optional analytics scripts never load.
    window.location.reload()
  }
}

export function trackClarityEvent(name: string) {
  if (!clarityProjectId || !isAnalyticsActive()) return
  try {
    ensureClarityQueue()
    window.clarity?.('event', name)
  } catch {
    // The app action has already run independently of the vendor.
  }
}

export function upgradeClaritySession(reason: string) {
  if (!clarityProjectId || !isAnalyticsActive()) return
  try {
    ensureClarityQueue()
    window.clarity?.('upgrade', reason)
  } catch {
    // Session prioritization must never disrupt user flows.
  }
}
