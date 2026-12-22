'use client'

import { useCallback, useEffect, useEffectEvent, useRef, useSyncExternalStore } from 'react'
import { gaMeasurementId, isAnalyticsActive, subscribeToAnalyticsPreference } from '@/lib/analytics-consent'
import { getAnalyticsContext, trackFeatureEvent } from '@/lib/google-analytics'
import { trackClarityEvent } from '@/lib/microsoft-clarity'
import { catalogId, createMarketId, sameMarketIdentity, startWatchlistFollowup, type MarketSurface } from '@/lib/market-analytics'

const fields = ['category', 'country', 'product', 'ship_by', 'incoterm', 'loading_port', 'destination_port'] as const
type Field = typeof fields[number]
type Selections = Record<Field, string>
type Entry = 'catalog_button' | 'form_button' | 'inline_fields' | 'market_ticker' | 'open_form'
type FormMode = 'inline' | 'modal' | 'catalog_modal'
type Identity = NonNullable<ReturnType<typeof getAnalyticsContext>>

type AddJourney = {
  id: string
  identity: Identity
  surface: MarketSurface
  entry: Entry
  formMode: FormMode
  pathname: string
  startedAt: number
  opened: boolean
  submitted: boolean
  submitCount: number
  fieldCount: number
  finished: boolean
  observed: Partial<Selections>
  manual: Partial<Selections>
  ready: boolean
  productId?: string
  productName?: string
}

function active(journey: AddJourney | null | undefined): journey is AddJourney {
  const identity = getAnalyticsContext()
  return Boolean(journey && identity && sameMarketIdentity(journey.identity, identity))
}

function emit(journey: AddJourney, event: string, parameters: Record<string, string | number | undefined> = {}) {
  if (!active(journey)) return
  trackFeatureEvent(event, {
    surface: journey.surface,
    market_tab: 'product_price',
    journey_id: journey.id,
    entry_point: journey.entry,
    form_mode: journey.formMode,
    product_id: journey.productId,
    elapsed_seconds: Math.round((performance.now() - journey.startedAt)) / 1000,
    ...parameters,
  }, journey.pathname)
}

export function startAddProductJourney(
  surface: MarketSurface, entry: Entry, formMode: FormMode, productId?: unknown,
) {
  const identity = getAnalyticsContext()
  if (!identity) return null
  const journey: AddJourney = {
    id: createMarketId(), identity, surface, entry, formMode, pathname: window.location.pathname,
    startedAt: performance.now(), opened: false, submitted: false, submitCount: 0, fieldCount: 0, finished: false,
    observed: {}, manual: {}, ready: false, productId: catalogId(productId),
  }
  if (entry !== 'inline_fields' && entry !== 'open_form') emit(journey, 'add_product_click')
  return journey
}

export function trackAddProductGate(journey: AddJourney | null, action: 'shown' | 'login' | 'continue' | 'closed' | 'error', reason?: string) {
  if (journey) emit(journey, 'add_product_gate', { action_name: action, reason })
}

const getServerPreference = () => false
const subscribeToFormPreference = gaMeasurementId ? subscribeToAnalyticsPreference : () => () => {}

export function useAddProductAnalytics(
  surface: MarketSurface, formMode: FormMode, selections: Selections, ready: boolean, podRequired: boolean,
  open: boolean, initialJourney?: AddJourney | null,
) {
  const ref = useRef(initialJourney ?? null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const trackingActive = useSyncExternalStore(subscribeToFormPreference, isAnalyticsActive, getServerPreference)

  function begin(entry: Entry, productId?: unknown, mode = formMode) {
    close()
    ref.current = startAddProductJourney(surface, entry, mode, productId)
    return ref.current
  }

  function opened(mode = formMode) {
    let journey = ref.current
    if (!active(journey) || journey.finished) {
      journey = begin(mode === 'inline' ? 'inline_fields' : 'open_form', selections.product, mode)
    }
    if (!journey || journey.opened) return journey
    journey.formMode = mode
    journey.opened = true
    emit(journey, 'add_product_form_open')
    trackClarityEvent('add_product_form_open')
    return journey
  }

  function field(fieldName: Field, value: string) {
    const journey = opened(formMode)
    if (!journey || journey.observed[fieldName] === value) return
    journey.manual[fieldName] = value
    journey.observed[fieldName] = value
    if (fieldName === 'product') journey.productId = catalogId(value)
    journey.fieldCount += 1
    emit(journey, 'add_product_field', {
      field_index: journey.fieldCount, field_name: fieldName, field_source: 'manual', field_state: value ? 'selected' : 'cleared',
      option_id: catalogId(value),
    })
  }

  const observe = useEffectEvent(() => {
    const form = open ? opened() : ref.current
    if (!active(form) || !form.opened || form.finished || form.submitted) return
    for (const fieldName of fields) {
      const value = selections[fieldName]
      const previous = form.observed[fieldName]
      if ((previous ?? '') === value) continue
      form.observed[fieldName] = value
      if (fieldName === 'product') form.productId = catalogId(value)
      form.fieldCount += 1
      emit(form, 'add_product_field', {
        field_index: form.fieldCount, field_name: fieldName,
        field_source: 'automatic',
        field_state: value ? 'selected' : 'cleared',
        option_id: catalogId(value),
      })
    }
    if (ready && !form.ready) emit(form, 'add_product_ready', summary(selections, podRequired))
    form.ready = ready
  })

  useEffect(() => {
    observe()
  }, [trackingActive, open, selections.category, selections.country, selections.product, selections.ship_by,
    selections.incoterm, selections.loading_port, selections.destination_port, ready, podRequired])

  function submit(actualSelections = selections, catalogProductName?: string) {
    const journey = opened()
    if (!journey) return null
    journey.productId = catalogId(actualSelections.product)
    const name = catalogProductName?.trim().slice(0, 100)
    journey.productName = name && /^[\p{L}\p{M}\p{N} .,&()'\u2019+%/\-]+$/u.test(name) ? name : undefined
    journey.submitted = true
    journey.submitCount += 1
    emit(journey, 'add_product_submit', {
      ...summary(actualSelections, podRequired), submit_attempt: journey.submitCount,
    })
    return journey
  }

  function result(journey: AddJourney | null, outcome: 'success' | 'failure', reason?: string, toWatchlist = false) {
    if (!active(journey) || !journey.submitted) return
    journey.submitted = false
    journey.finished = outcome === 'success'
    emit(journey, 'add_product_result', {
      outcome, reason, submit_attempt: journey.submitCount,
      product_name: journey.productName,
      destination: outcome === 'success' ? (toWatchlist ? 'home_watchlist' : 'current_page') : undefined,
    })
    if (outcome === 'success') emit(journey, 'watchlist_product_added', { product_name: journey.productName })
    if (toWatchlist && outcome === 'success') startWatchlistFollowup(journey.id, journey.productId)
  }

  function close() {
    const journey = ref.current
    ref.current = null
    if (!journey || journey.finished || !journey.opened || journey.submitted) return
    journey.finished = true
    emit(journey, 'add_product_abandon', {
      fields_filled: Object.values(journey.observed).filter(Boolean).length,
      fields_manual: Object.values(journey.manual).filter(Boolean).length,
      form_ready: journey.ready ? 'yes' : 'no',
    })
  }

  const closeOnExit = useEffectEvent(close)
  useEffect(() => {
    if (!gaMeasurementId) return
    clearTimeout(closeTimer.current)
    const exit = (event: PageTransitionEvent) => {
      if (!event.persisted) closeOnExit()
    }
    window.addEventListener('pagehide', exit)
    return () => {
      window.removeEventListener('pagehide', exit)
      closeTimer.current = setTimeout(() => closeOnExit(), 0)
    }
  }, [])

  const getJourneyId = useCallback(() => active(ref.current) ? ref.current.id : undefined, [])
  return { begin, field, submit, result, close, getJourneyId }
}

function summary(selections: Selections, podRequired: boolean) {
  return {
    category_id: catalogId(selections.category),
    country_id: catalogId(selections.country),
    product_id: catalogId(selections.product),
    container_id: catalogId(selections.ship_by),
    incoterm_id: catalogId(selections.incoterm),
    loading_port_id: catalogId(selections.loading_port),
    destination_port_id: podRequired ? catalogId(selections.destination_port) : undefined,
    pod_required: podRequired ? 'yes' : 'no',
    fields_filled: fields.filter((field) => Boolean(selections[field]) && (field !== 'destination_port' || podRequired)).length,
  }
}
