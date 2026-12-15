import appStoreQr from '@/public/download-app/app-store-qr.png'
import appStoreBadge from '@/public/download-app/download-apple.svg'
import googlePlayBadge from '@/public/download-app/download-android.svg'
import googlePlayQr from '@/public/download-app/google-play-qr.png'

export const appStores = {
  ios: {
    name: 'App Store',
    href: 'https://apps.apple.com/in/app/agriguru-online/id6472804536',
    badge: appStoreBadge,
    qr: appStoreQr,
  },
  android: {
    name: 'Google Play',
    href: 'https://play.google.com/store/apps/details?id=com.app.agriguruonline&hl=en_IN',
    badge: googlePlayBadge,
    qr: googlePlayQr,
  },
} as const
