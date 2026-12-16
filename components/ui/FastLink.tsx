'use client'

import Link from 'next/link'
import { useRef, useSyncExternalStore, type ComponentProps } from 'react'
import { reduceTrafficBeforeHydration, shouldReduceBackgroundTraffic, subscribeToConnectionPreference } from '@/lib/connection-preference'

export const NAVIGATION_START_EVENT = 'agriguru:navigation-start'

export default function FastLink({ onClick, onNavigate, ...props }: ComponentProps<typeof Link>) {
  const reduceTraffic = useSyncExternalStore(subscribeToConnectionPreference, shouldReduceBackgroundTraffic, reduceTrafficBeforeHydration)
  const destination = useRef<string | null>(null)

  return (
    <Link
      {...props}
      prefetch={!reduceTraffic && props.prefetch === true}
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

        const shouldNavigate = window.dispatchEvent(new CustomEvent<string>(NAVIGATION_START_EVENT, {
          detail: destination.current,
          cancelable: true,
        }))
        if (!shouldNavigate) event.preventDefault()
      }}
    />
  )
}
