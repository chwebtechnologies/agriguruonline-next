import { getAnalyticsContext, trackFeatureEvent } from '@/lib/google-analytics'
import { subscribeToAnalyticsPreference } from '@/lib/analytics-consent'

export type MarketSurface = 'home_watchlist' | 'product_charts' | 'freight_charts' | 'product_detail' | 'product_catalog'
export type MarketTab = 'product_price' | 'freight_rate'
export type MarketContext = { surface: MarketSurface; market_tab: MarketTab }

export function createMarketId() {
  // getRandomValues is also available on a local HTTP development origin.
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (value) => value.toString(16).padStart(2, '0')).join('')
}

export function catalogId(value: unknown) {
  const id = typeof value === 'number' || typeof value === 'string' ? String(value) : ''
  return /^(?:\d{1,30}|[a-f\d]{24}|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})$/i.test(id) ? id : undefined
}

export function marketReason(indication: unknown, message?: string) {
  if (indication === 'LOGIN_REQUIRED' || (message && /unauthori[sz]ed|unauthenticated/i.test(message))) return 'login_required'
  if (indication === 'NOT_VERIFIED' || indication === 'KYC_REQUIRED') return 'verification_required'
  if (indication === 'MEMBERSHIP_REQUIRED') return 'membership_required'
  if (indication === 'LIMIT_OVER' || indication === 'LIMIT_REACHED') return 'limit_reached'
  return 'request_failed'
}

const followupKey = 'ag_market_product_followup'
export const marketFollowupChanged = 'ag-market-followup-change'
type Identity = NonNullable<ReturnType<typeof getAnalyticsContext>>
export function sameMarketIdentity(previous: Identity, current: Identity) {
  return previous.userId === current.userId && previous.authState === current.authState && previous.consentEpoch === current.consentEpoch
}

type Followup = Identity & {
  journeyId: string
  productId?: string
  expiresAt: number
  arrived: boolean
}
let followup: Followup | null = null
let cleanupInstalled = false

function clearFollowup() {
  followup = null
  try { sessionStorage.removeItem(followupKey) } catch {}
}

function readFollowup() {
  const identity = getAnalyticsContext()
  if (!identity) return null
  if (!followup) {
    try {
      const stored = JSON.parse(sessionStorage.getItem(followupKey) ?? 'null')
      if (stored) followup = { ...stored, consentEpoch: identity.consentEpoch }
    } catch {}
  }
  if (!followup) return null
  if (!sameMarketIdentity(followup, identity) || followup.expiresAt <= Date.now() ||
      !/^[a-f\d]{32}$/i.test(followup.journeyId)) {
    clearFollowup()
    return null
  }
  return followup
}

function saveFollowup(value: Followup) {
  followup = value
  try { sessionStorage.setItem(followupKey, JSON.stringify(value)) } catch {}
}

export function monitorMarketFollowup() {
  if (cleanupInstalled) return
  cleanupInstalled = true
  const clearIfDisabled = () => {
    if (!getAnalyticsContext()) clearFollowup()
  }
  clearIfDisabled()
  subscribeToAnalyticsPreference(clearIfDisabled)
  window.addEventListener('auth-state-change', clearFollowup)
}

const followupDuration = 30 * 60_000

export function startWatchlistFollowup(journeyId: string, productId?: string) {
  const identity = getAnalyticsContext()
  if (!identity) return
  saveFollowup({ ...identity, journeyId, productId, expiresAt: Date.now() + followupDuration, arrived: false })
  window.dispatchEvent(new Event(marketFollowupChanged))
}

export function markWatchlistArrival() {
  const value = readFollowup()
  if (!value || value.arrived) return
  if (trackFeatureEvent('add_product_watchlist_arrive', {
    surface: 'home_watchlist',
    market_tab: 'product_price',
    journey_id: value.journeyId,
    product_id: value.productId,
    elapsed_seconds: (Date.now() - (value.expiresAt - followupDuration)) / 1000,
  })) saveFollowup({ ...value, arrived: true })
}

export function marketAttribution(surface: MarketSurface) {
  const value = surface !== 'product_catalog' ? readFollowup() : null
  return value?.arrived ? {
    journey_id: value.journeyId,
    journey_phase: 'after_add',
    added_product_id: value.productId,
  } : {}
}

type MarketAction =
  | 'tab_select' | 'view_all' | 'disclaimer' | 'card_options' | 'chart_select'
  | 'inquiry' | 'alert' | 'predict' | 'remove_prompt' | 'remove' | 'field_select'
  | 'add_open' | 'add_submit' | 'chart_tab' | 'time_range' | 'specifications'
  | 'comment_open' | 'history_filter' | 'history_search' | 'alert_submit'
  | 'chart_back' | 'prediction_open' | 'alert_edit' | 'history_clear'
  | 'chart_brush' | 'inquiry_result' | 'chart_close'

export function trackMarketAction(
  context: MarketContext,
  action: MarketAction,
  details: {
    action_value?: string
    chart_section?: string
    chart_mode?: 'overlay' | 'page'
    product_id?: string
    outcome?: 'success' | 'failure' | 'blocked'
    field_name?: string
    option_id?: string
    attempt_id?: string
  } = {},
) {
  trackFeatureEvent('market_action', {
    ...context,
    ...marketAttribution(context.surface),
    action_name: action,
    ...details,
  })
}
