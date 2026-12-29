'use client'

import Link from 'next/link'
import { useRef, useState, useSyncExternalStore, type ComponentProps } from 'react'
import { reduceTrafficBeforeHydration, shouldReduceBackgroundTraffic, subscribeToConnectionPreference } from '@/lib/connection-preference'
import { getEditorialRoute } from '@/lib/navigation-utils'

export const NAVIGATION_START_EVENT = 'agriguru:navigation-start'

export function notifyNavigationStart(href: string): boolean {
  return window.dispatchEvent(new CustomEvent<string>(NAVIGATION_START_EVENT, {
    detail: href,
    cancelable: true,
  }))
}

export default function FastLink({
  onClick, onFocus, onMouseEnter, onNavigate, onTouchStart, prefetch, ...props
}: ComponentProps<typeof Link>) {
  const reduceTraffic = useSyncExternalStore(subscribeToConnectionPreference, shouldReduceBackgroundTraffic, reduceTrafficBeforeHydration)
  const destination = useRef<string | null>(null)
  const [intendedHref, setIntendedHref] = useState<ComponentProps<typeof Link>['href'] | null>(null)
  const hasIntent = intendedHref === props.href
  const isEditorial = typeof props.href === 'string' && Boolean(getEditorialRoute(props.href))
  const intentPrefetch = isEditorial ? true : 'auto'
  const prefetchMode = prefetch === undefined ? (hasIntent ? intentPrefetch : false) : prefetch

  const prepareNavigation = () => {
    if (prefetch === undefined && !reduceTraffic) setIntendedHref(props.href)
  }

  return (
    <Link
      {...props}
      prefetch={reduceTraffic ? false : prefetchMode}
      onFocus={(event) => {
        onFocus?.(event)
        if (!event.defaultPrevented) prepareNavigation()
      }}
      onMouseEnter={(event) => {
        onMouseEnter?.(event)
        if (!event.defaultPrevented) prepareNavigation()
      }}
      onTouchStart={(event) => {
        onTouchStart?.(event)
        if (!event.defaultPrevented) prepareNavigation()
      }}
      onClick={(event) => {
        destination.current = event.currentTarget.href
        onClick?.(event)
      }}
      onNavigate={(event) => {
        let cancelled = false
        onNavigate?.({
          preventDefault() {
            cancelled = true
            event.preventDefault()
          },
        })

        if (cancelled || !destination.current) return

        if (!notifyNavigationStart(destination.current)) event.preventDefault()
      }}
    />
  )
}
