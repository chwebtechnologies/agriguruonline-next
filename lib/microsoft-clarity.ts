import { clarityProjectId, readAnalyticsConsent, type AnalyticsConsent } from '@/lib/analytics-consent'
import { getAnalyticsIdentity } from '@/lib/analytics-identity'

type AuthEvent = 'login' | 'sign_up'
type ClarityCommand =
  | ['consentv2', { ad_Storage: 'denied'; analytics_Storage: AnalyticsConsent }]
  | ['set', 'auth_state', 'guest' | 'signed_in']
  | ['identify', string]
  | ['event', AuthEvent | 'logout']

type Clarity = ((...command: ClarityCommand) => unknown) & { q?: ClarityCommand[]; v?: string }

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
let revoking = false
let analyticsStorage: AnalyticsConsent | undefined
let previousPathname: string | undefined
let previousIdentity: ReturnType<typeof getAnalyticsIdentity> | undefined
let pendingAuthEvent: PendingAuthEvent | null = null

function sendConsent(consent: AnalyticsConsent) {
  window.clarity?.('consentv2', { ad_Storage: 'denied', analytics_Storage: consent })
}

export function syncClarity() {
  if (!clarityProjectId || revoking) return
  const consent = readAnalyticsConsent()
  if (consent === 'denied') return
  const storage = consent ?? 'denied'

  if (!tag) {
    const queue: Clarity = (...command) => { queue.q?.push(command) }
    queue.q = []
    window.clarity ??= queue
    sendConsent(storage)
    analyticsStorage = storage

    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.clarity.ms/tag/${clarityProjectId}`
    script.onload = syncClarity
    script.onerror = () => {
      script.remove()
      tag = undefined
      previousPathname = undefined
      if (window.clarity === queue) delete window.clarity
    }
    tag = script
    document.head.appendChild(script)
  } else if (analyticsStorage !== storage) {
    sendConsent(storage)
    analyticsStorage = storage
  }

  if (consent !== 'granted') {
    previousPathname = undefined
    previousIdentity = undefined
    return
  }
  const identity = getAnalyticsIdentity()
  const pathname = window.location.pathname
  if (
    previousPathname !== pathname ||
    previousIdentity?.authState !== identity.authState ||
    previousIdentity?.userId !== identity.userId
  ) {
    window.clarity?.('set', 'auth_state', identity.authState)
    if (identity.userId) {
      const result = window.clarity?.('identify', identity.userId)
      void Promise.resolve(result).catch(() => {})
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
    pending.expiresAt > Date.now() && identity.authState === 'signed_in' &&
    identity.userId === pending.userId
  ) {
    window.clarity('event', pending.event)
  }
}

export function trackClarityAuthEvent(event: AuthEvent) {
  if (!clarityProjectId || readAnalyticsConsent() !== 'granted') return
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

  if (!tag || revoking) return
  revoking = true
  if (window.clarity?.q) window.clarity.q.length = 0
  tag.onload = null
  try {
    sendConsent('denied')
  } finally {
    // Clarity can still record cookieless interactions in denial mode. Reload
    // into a document where optional analytics scripts never load.
    window.location.reload()
  }
}
