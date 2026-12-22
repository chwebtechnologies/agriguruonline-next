'use client'

import dynamic from 'next/dynamic'
import type { SupportedLanguage } from '@/lib/seo'

const OfflineNotification = dynamic(() => import('@/components/layout/OfflineNotification'), { ssr: false })
const GuestAppPromo = dynamic(() => import('@/components/modals/GuestAppPromo'), { ssr: false })
const NotificationPermissionPopup = dynamic(
  () => import('@/components/modals/NotificationPermissionPopup').then((mod) => mod.NotificationPermissionPopup),
  { ssr: false },
)
const Toaster = dynamic(() => import('sonner').then((mod) => mod.Toaster), { ssr: false })

export function DeferredOfflineNotification() {
  return <OfflineNotification />
}

export function DeferredLayoutOverlays({ lang }: { lang: SupportedLanguage }) {
  return (
    <>
      <GuestAppPromo lang={lang} />
      <div role="region" aria-label="Notifications">
        <Toaster position="top-right" richColors closeButton />
        <NotificationPermissionPopup />
      </div>
    </>
  )
}
