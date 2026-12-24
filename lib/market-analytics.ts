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

const GA_MAX_STRING_LENGTH = 100

export function cleanAnalyticsLabel(value: unknown, maxLength = GA_MAX_STRING_LENGTH): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.replace(/\s+/g, ' ').trim()
  if (!trimmed || trimmed === '-' || trimmed.toLowerCase() === 'n/a') return undefined
  return trimmed.slice(0, maxLength)
}

function slugifyRouteSegment(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
}

function isPodApplicableTerm(term?: string): boolean {
  if (!term) return false
  const normalized = term.trim().toUpperCase()
  return normalized === 'CNF' || normalized === 'CIF'
}

export interface ProductVariationInput {
  productId?: unknown
  product?: string
  category?: string
  country?: string
  shipBy?: string
  term?: string
  pol?: string
  pod?: string
}

export interface FreightVariationInput {
  shipBy?: string
  pol?: string
  pod?: string
}

export interface MarketVariationParams {
  product_id?: string
  product_name?: string
  origin_country?: string
  ship_by?: string
  shipping_term?: string
  loading_port?: string
  destination_port?: string
}

export function buildProductVariationParams(item?: ProductVariationInput | null): MarketVariationParams {
  if (!item) return {}
  const productId = catalogId(item.productId)
  const productName = cleanAnalyticsLabel(item.product)
  const originCountry = cleanAnalyticsLabel(item.country)
  const shipBy = cleanAnalyticsLabel(item.shipBy)
  const shippingTerm = cleanAnalyticsLabel(item.term)?.toUpperCase()
  const loadingPort = cleanAnalyticsLabel(item.pol)
  const destinationPort = isPodApplicableTerm(shippingTerm) ? cleanAnalyticsLabel(item.pod) : undefined
  return {
    ...(productId && { product_id: productId }),
    ...(productName && { product_name: productName }),
    ...(originCountry && { origin_country: originCountry }),
    ...(shipBy && { ship_by: shipBy }),
    ...(shippingTerm && { shipping_term: shippingTerm }),
    ...(loadingPort && { loading_port: loadingPort }),
    ...(destinationPort && { destination_port: destinationPort }),
  }
}

export function buildFreightVariationParams(item?: FreightVariationInput | null): MarketVariationParams {
  if (!item) return {}
  const shipBy = cleanAnalyticsLabel(item.shipBy)
  const loadingPort = cleanAnalyticsLabel(item.pol)
  const destinationPort = cleanAnalyticsLabel(item.pod)
  return {
    ...(shipBy && { ship_by: shipBy }),
    ...(loadingPort && { loading_port: loadingPort }),
    ...(destinationPort && { destination_port: destinationPort }),
  }
}

type SnapshotItem = Record<string, string | number | undefined>

export function buildProductSnapshotItem(item: ProductVariationInput): SnapshotItem {
  const itemId = catalogId(item.productId)
  const itemName = cleanAnalyticsLabel(item.product)
  const itemCategory = cleanAnalyticsLabel(item.category)
  const originCountry = cleanAnalyticsLabel(item.country)
  const shipBy = cleanAnalyticsLabel(item.shipBy)
  const shippingTerm = cleanAnalyticsLabel(item.term)?.toUpperCase()
  const loadingPort = cleanAnalyticsLabel(item.pol)
  const destinationPort = isPodApplicableTerm(shippingTerm) ? cleanAnalyticsLabel(item.pod) : undefined
  return {
    ...(itemId && { item_id: itemId }),
    ...(itemName && { item_name: itemName }),
    ...(itemCategory && { item_category: itemCategory }),
    ...(originCountry && { origin_country: originCountry }),
    ...(shipBy && { ship_by: shipBy }),
    ...(shippingTerm && { shipping_term: shippingTerm }),
    ...(loadingPort && { loading_port: loadingPort }),
    ...(destinationPort && { destination_port: destinationPort }),
  }
}

export function buildFreightSnapshotItem(item: FreightVariationInput): SnapshotItem {
  const shipBy = cleanAnalyticsLabel(item.shipBy)
  const loadingPort = cleanAnalyticsLabel(item.pol)
  const destinationPort = cleanAnalyticsLabel(item.pod)
  const routeKey = [shipBy, loadingPort, destinationPort]
    .filter((part): part is string => Boolean(part))
    .map(slugifyRouteSegment)
    .filter(Boolean)
    .join(':')
    .slice(0, GA_MAX_STRING_LENGTH)
  const itemName = loadingPort && destinationPort
    ? cleanAnalyticsLabel(`${loadingPort} -> ${destinationPort}`)
    : cleanAnalyticsLabel(loadingPort || destinationPort)
  return {
    ...(routeKey && { item_id: routeKey }),
    ...(itemName && { item_name: itemName }),
    ...(shipBy && { ship_by: shipBy }),
    ...(loadingPort && { loading_port: loadingPort }),
    ...(destinationPort && { destination_port: destinationPort }),
  }
}

const snapshotCache = new Map<string, string>()
let snapshotCleanupInstalled = false

export function clearWatchlistSnapshotCache() {
  snapshotCache.clear()
}

function ensureSnapshotCacheLifecycle() {
  if (snapshotCleanupInstalled || typeof window === 'undefined') return
  snapshotCleanupInstalled = true
  const clearIfDisabled = () => {
    if (!getAnalyticsContext()) clearWatchlistSnapshotCache()
  }
  subscribeToAnalyticsPreference(clearIfDisabled)
  window.addEventListener('auth-state-change', clearWatchlistSnapshotCache)
  window.addEventListener('storage', clearIfDisabled)
}

function snapshotSignature(items: SnapshotItem[]): string {
  return items.map((item) => [
    item.item_id ?? '',
    item.item_name ?? '',
    item.item_category ?? '',
    item.origin_country ?? '',
    item.ship_by ?? '',
    item.shipping_term ?? '',
    item.loading_port ?? '',
    item.destination_port ?? '',
  ].join('|')).join('||')
}

export function trackWatchlistSnapshot(
  context: MarketContext,
  rawItems: SnapshotItem[],
): boolean {
  ensureSnapshotCacheLifecycle()
  const identity = getAnalyticsContext()
  if (!identity) return false
  const items = rawItems.slice(0, 200)
  const identityKey = `${identity.userId ?? ''}|${identity.authState}|${identity.consentEpoch}`
  const cacheKey = `${context.surface}:${context.market_tab}`
  const signature = `${identityKey}#${rawItems.length}#${snapshotSignature(items)}`
  if (snapshotCache.get(cacheKey) === signature) return false
  const sent = trackFeatureEvent('watchlist_snapshot', {
    ...context,
    ...marketAttribution(context.surface),
    item_count: rawItems.length,
    items,
  })
  if (sent) snapshotCache.set(cacheKey, signature)
  return sent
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
    if (!getAnalyticsContext()) {
      clearFollowup()
      clearWatchlistSnapshotCache()
    }
  }
  clearIfDisabled()
  subscribeToAnalyticsPreference(clearIfDisabled)
  window.addEventListener('auth-state-change', () => {
    clearFollowup()
    clearWatchlistSnapshotCache()
  })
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
    product_name?: string
    origin_country?: string
    ship_by?: string
    shipping_term?: string
    loading_port?: string
    destination_port?: string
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
