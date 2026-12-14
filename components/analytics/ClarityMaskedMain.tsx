'use client'

import { useLayoutEffect, type ReactNode } from 'react'
import { useSelectedLayoutSegment } from 'next/navigation'
import { PRIVATE_SEO_ROUTES } from '@/lib/seo-policy'

export default function ClarityMaskedMain({ children }: { children: ReactNode }) {
  const segment = useSelectedLayoutSegment()
  const mask = segment === 'membership' || PRIVATE_SEO_ROUTES.some((route) => route === segment)

  useLayoutEffect(() => {
    if (!mask) return

    // Include private dialogs rendered in portals directly under the body.
    document.body.setAttribute('data-clarity-mask', 'true')
    return () => document.body.removeAttribute('data-clarity-mask')
  }, [mask])

  return (
    <main className="flex-grow w-full relative" data-clarity-mask={mask ? 'true' : undefined}>
      {children}
    </main>
  )
}
