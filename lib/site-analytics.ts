import { describeAnalyticsPage, type AnalyticsPage } from '@/lib/analytics-page'
import { getAnalyticsContext, trackFeatureEvent } from '@/lib/google-analytics'
import { trackClarityEvent } from '@/lib/microsoft-clarity'

const controls = [
  '[data-analytics-action]', 'a[href]', 'button', 'summary', 'label[for]',
  'input:not([type="hidden"])', 'textarea', 'select', '[contenteditable="true"]',
  '[role="button"]', '[role="link"]', '[role="tab"]', '[role="menuitem"]',
  '[role="option"]', '[role="checkbox"]', '[role="switch"]', '[role="slider"]',
  '[role="radio"]', '[role="combobox"]',
].join(',')
const actionEvents = ['click', 'auxclick', 'submit', 'change'] as const
const idleAfter = 60_000
const flushEvery = 15_000

function authoredName(value: string | null | undefined) {
  return value && /^[a-z][a-z0-9_-]{1,39}$/.test(value) ? value : undefined
}

function sectionName(target: Element | null) {
  const label = authoredName(target?.closest('[data-analytics-section]')?.getAttribute('data-analytics-section'))
  if (label) return label
  const element = target?.closest('[role="dialog"], header, footer, nav, main')
  return element?.matches('[role="dialog"]') ? 'dialog' : element?.localName ?? 'page_content'
}

function visibleSection() {
  // The middle of the viewport follows the content as it scrolls, and the
  // topmost element at each point accounts for dialogs and other overlays.
  const width = document.documentElement.clientWidth
  const height = document.documentElement.clientHeight
  const counts = new Map<string, number>()
  let best = 'page_content'
  let most = 0
  for (const [x, y] of [[0.5, 0.5], [0.25, 0.5], [0.75, 0.5], [0.5, 0.3], [0.5, 0.7]]) {
    const name = sectionName(document.elementFromPoint(width * x, height * y))
    const count = (counts.get(name) ?? 0) + 1
    counts.set(name, count)
    if (count > most) {
      best = name
      most = count
    }
  }
  return best
}

function linkDestination(element: Element) {
  if (!(element instanceof HTMLAnchorElement)) return undefined
  const href = element.getAttribute('href')
  if (!href) return undefined
  if (href.startsWith('#')) return 'page_anchor'
  try {
    const url = new URL(href, window.location.href)
    if (url.protocol === 'mailto:') return 'email_link'
    if (url.protocol === 'tel:') return 'phone_link'
    if (url.origin !== window.location.origin) return 'external_link'
    return describeAnalyticsPage(url.pathname, url.searchParams).group
  } catch {
    return undefined
  }
}

function trackInteraction(event: Event) {
  if (!getAnalyticsContext()) return
  if (!event.isTrusted || !(event.target instanceof Element)) return
  if (event.type === 'auxclick' && (event as MouseEvent).button !== 1) return
  const submitter = event.type === 'submit' ? (event as SubmitEvent).submitter : null
  const element = event.type === 'submit' ? event.target : event.target.closest(controls)
  if (!element || element.closest('[data-analytics-ignore]') || submitter?.closest('[data-analytics-ignore]')) return

  if (event.type === 'change' && !element.matches('input, select, textarea, [contenteditable]')) return
  const section = sectionName(element)
  const destination = linkDestination(element)
  const action = authoredName(element.getAttribute('data-analytics-action')) ??
    (destination ? 'open_link' : element.localName)
  trackFeatureEvent('ui_interaction', {
    ui_action: action,
    ui_kind: event.type === 'auxclick' ? 'click' : event.type,
    ui_target: destination,
    target_listing_page: element.hasAttribute('data-analytics-destination-page')
      ? Number(element.getAttribute('data-analytics-destination-page'))
      : undefined,
    site_section: section,
  })
}

export function trackAuthStep(step: 'email' | 'otp' | 'register') {
  trackFeatureEvent('auth_step_view', { flow_step: step })
  trackClarityEvent(`auth_step_${step}`)
}

export function trackSiteOutcome(action: string, success: boolean) {
  trackFeatureEvent('feature_result', { ui_action: action, result: success ? 'success' : 'failure' })
  trackClarityEvent(`${action}_${success ? 'success' : 'failure'}`)

  if (success && (action === 'contact_submit' || action === 'inquiry_submit')) {
    trackFeatureEvent('generate_lead', { lead_source: action })
  }
  if (success && (action === 'trial_activation' || action === 'paid_membership_activation')) {
    trackFeatureEvent(`${action}_success`, {})
  }
}

export function monitorSitePage(page: AnalyticsPage, viewId: string) {
  let identity = getAnalyticsContext()
  let visible = document.visibilityState === 'visible' && document.hasFocus()
  let sampledAt = performance.now()
  let lastActivity = sampledAt
  let lastFlush = sampledAt
  let section = visibleSection()
  const elapsedBySection = new Map<string, number>()

  function sample(now: number) {
    const elapsed = Math.min(now, lastActivity + idleAfter) - sampledAt
    if (visible && identity && elapsed > 0) {
      elapsedBySection.set(section, (elapsedBySection.get(section) ?? 0) + elapsed)
    }
    sampledAt = now
  }

  function flush(now: number) {
    if (identity) {
      for (const [name, elapsed] of elapsedBySection) {
        const seconds = Math.round(elapsed / 100) / 10
        if (seconds > 0) {
          trackFeatureEvent('site_engagement', { site_section: name, active_seconds: seconds }, { page, viewId, identity })
        }
      }
    }
    elapsedBySection.clear()
    lastFlush = now
  }

  function sync() {
    const now = performance.now()
    sample(now)
    const next = getAnalyticsContext()
    if (identity?.userId !== next?.userId || identity?.authState !== next?.authState ||
        identity?.consentEpoch !== next?.consentEpoch) {
      flush(now)
      identity = next
    }
    const isVisible = document.visibilityState === 'visible' && document.hasFocus()
    if (visible && !isVisible) flush(now)
    if (!visible && isVisible) lastActivity = now
    visible = isVisible
    if (visible && now < lastActivity + idleAfter) section = visibleSection()
    if (now - lastFlush >= flushEvery) flush(now)
  }

  function activity() {
    const now = performance.now()
    sample(now)
    if (visible && now >= lastActivity + idleAfter) section = visibleSection()
    lastActivity = now
  }

  function hide() {
    const now = performance.now()
    sample(now)
    flush(now)
    visible = false
  }

  const activityEvents = ['pointerdown', 'keydown', 'wheel', 'scroll', 'touchstart', 'focusin'] as const
  const syncEvents = ['focus', 'blur', 'pageshow', 'auth-state-change', 'storage'] as const
  for (const event of actionEvents) document.addEventListener(event, trackInteraction, true)
  for (const event of activityEvents) document.addEventListener(event, activity, { capture: true, passive: true })
  for (const event of syncEvents) window.addEventListener(event, sync)
  document.addEventListener('visibilitychange', sync)
  window.addEventListener('pagehide', hide)
  const interval = window.setInterval(sync, 1000)

  return () => {
    hide()
    window.clearInterval(interval)
    for (const event of actionEvents) document.removeEventListener(event, trackInteraction, true)
    for (const event of activityEvents) document.removeEventListener(event, activity, true)
    for (const event of syncEvents) window.removeEventListener(event, sync)
    document.removeEventListener('visibilitychange', sync)
    window.removeEventListener('pagehide', hide)
  }
}
