'use client'

import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { appStores } from '@/lib/app-stores'
import { isUserLoggedIn } from '@/lib/auth-client'
import type { SupportedLanguage } from '@/lib/seo'
import styles from './GuestAppPromo.module.css'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const VISIT_KEY = 'ag_app_promo_visit_started'
const COOLDOWN_KEY = 'ag_app_promo_cooldown'
const DESKTOP_QUERY = '(min-width: 1024px) and (min-height: 500px) and (hover: hover) and (pointer: fine)'

const translations = {
  en: {
    headline: 'Take the market with you',
    offer: '90 days of free Silver membership',
    noCard: 'No credit card or any Bank Details required',
    description: 'Check live commodity prices, ocean freight rates, and trade inquiries-offers, smart documentation and many more features on the AgriGuru Online app.',
    download: 'Download app',
    scan: 'Scan with your phone or choose a store',
    close: 'Close app offer',
  },
  ar: {
    headline: 'تابع السوق أينما كنت',
    offer: 'عضوية فضية مجانية لمدة 90 يومًا',
    noCard: 'لا حاجة إلى بطاقة ائتمان',
    description: 'اطّلع على أسعار السلع المباشرة وأسعار الشحن البحري والاستفسارات التجارية عبر تطبيق AgriGuru Online.',
    download: 'تنزيل التطبيق',
    scan: 'امسح الرمز بهاتفك أو اختر متجرًا',
    close: 'إغلاق عرض التطبيق',
  },
  fr: {
    headline: 'Suivez le marché où que vous soyez',
    offer: '90 jours d’abonnement Silver offerts',
    noCard: 'Sans carte bancaire',
    description: 'Consultez les cours des matières premières en direct, les tarifs du fret maritime et les demandes commerciales dans l’application AgriGuru Online.',
    download: 'Télécharger',
    scan: 'Scannez avec votre téléphone ou choisissez une boutique',
    close: 'Fermer l’offre de l’application',
  },
  zh: {
    headline: '随时随地掌握市场动态',
    offer: '免费享受 90 天银卡会员',
    noCard: '无需信用卡',
    description: '在 AgriGuru Online 应用中查看实时商品价格、海运费率和贸易询盘。',
    download: '下载应用',
    scan: '用手机扫码或选择应用商店',
    close: '关闭应用优惠',
  },
}

type Copy = (typeof translations)[SupportedLanguage]

interface Cooldown {
  dismissals: number
  until: number
}

function readCooldown(): Cooldown | null {
  try {
    const raw = localStorage.getItem(COOLDOWN_KEY)
    if (raw) {
      const value = JSON.parse(raw) as Cooldown | null
      if (value && Number.isSafeInteger(value.dismissals) && value.dismissals >= 0 && Number.isFinite(value.until)) {
        return value
      }
    }
  } catch {
    // The current tab can still enforce the cooldown if storage is unavailable.
  }
  return null
}

function subscribeToDesktop(onChange: () => void) {
  const media = window.matchMedia(DESKTOP_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

function isDesktop() {
  return window.matchMedia(DESKTOP_QUERY).matches
}

function getDeviceStore() {
  if (/Android/i.test(navigator.userAgent)) return appStores.android
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return appStores.ios
  }
  return null
}

function CloseButton({ label, onClose }: { label: string; onClose: () => void }) {
  return (
    <button type="button" className={styles.close} data-no-focus-outline aria-label={label} onClick={onClose}>
      <i className="fa-solid fa-xmark" aria-hidden="true" />
    </button>
  )
}

function DesktopPromo({ copy, dismiss, download }: { copy: Copy; dismiss: () => void; download: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="app-promo-title"
      aria-describedby="app-promo-description"
      onCancel={(event) => {
        event.preventDefault()
        dismiss()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) dismiss()
      }}
    >
      <div className={styles.desktopLayout}>
        <CloseButton label={copy.close} onClose={dismiss} />
        <div className={styles.desktopCopy}>
          <p className={styles.brand}>
            <Image src="/logo-128.png" alt="" width={32} height={32} unoptimized loading="eager" />
            AgriGuru Online
          </p>
          <h2 id="app-promo-title">{copy.headline}</h2>
          <div className={styles.offer}>
            <i className="fa-solid fa-gift" aria-hidden="true" />
            <div>
              <p>{copy.offer}</p>
              <span>{copy.noCard}</span>
            </div>
          </div>
          <p className={styles.description} id="app-promo-description">{copy.description}</p>
          <p className={styles.downloadHeading}>{copy.download}</p>
          <p className={styles.scanHint}>{copy.scan}</p>
          <div className={styles.stores}>
            {Object.values(appStores).map((store) => (
              <a key={store.name} href={store.href} target="_blank" rel="noopener noreferrer" onClick={download}>
                <Image src={store.qr} alt="" width={68} height={68} unoptimized className={styles.qr} />
                <Image src={store.badge} alt={store.name} width={128} height={40} unoptimized className={styles.badge} />
              </a>
            ))}
          </div>
        </div>
        <div className={styles.preview} aria-hidden="true">
          <Image
            src="/download-app/pop-up.png"
            alt=""
            width={1080}
            height={1920}
            sizes="(max-height: 705px) 34dvh, 240px"
            className={styles.previewImage}
          />
        </div>
      </div>
    </dialog>
  )
}

function MobilePromo({ copy, lang, dismiss, download }: { copy: Copy; lang: SupportedLanguage; dismiss: () => void; download: () => void }) {
  const store = getDeviceStore()

  return (
    <aside className={styles.banner} aria-labelledby="app-promo-brand">
      <CloseButton label={copy.close} onClose={dismiss} />
      <div className={styles.bannerContent}>
        <div className={styles.appIcon} aria-hidden="true">
          <Image src="/logo-128.png" alt="" width={44} height={44} unoptimized loading="eager" />
          <span className={styles.phoneIcon}>
            <i className="fa-solid fa-mobile-screen-button" />
          </span>
        </div>
        <div>
          <h2 id="app-promo-brand">AgriGuru Online</h2>
          <p className={styles.bannerOffer}>{copy.offer}</p>
          <p className={styles.bannerNoCard}>{copy.noCard}</p>
        </div>
      </div>
      <a
        href={store?.href ?? `/${lang}/download-application`}
        className={styles.bannerCta}
        onClick={download}
      >
        {copy.download}
        <i className="fa-solid fa-download" aria-hidden="true" />
      </a>
    </aside>
  )
}

export default function GuestAppPromo({ lang }: { lang: SupportedLanguage }) {
  const pathname = usePathname()
  const page = pathname?.split('/')[2]
  const eligiblePage = page !== 'login' && page !== 'register' && page !== 'download-application'
  const desktop = useSyncExternalStore(subscribeToDesktop, isDesktop, () => false)
  const visitStart = useRef(0)
  const [lastAction, setLastAction] = useState<Cooldown | null>(null)
  const [show, setShow] = useState(false)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>

    function check() {
      clearTimeout(timer)
      if (isUserLoggedIn()) {
        setShow(false)
        return
      }

      if (!visitStart.current) {
        visitStart.current = Date.now()
        try {
          const existing = Number(sessionStorage.getItem(VISIT_KEY))
          if (existing > 0 && existing <= visitStart.current) {
            visitStart.current = existing
          } else {
            sessionStorage.setItem(VISIT_KEY, String(visitStart.current))
          }
        } catch {
          // Keep the visit timer in memory when session storage is unavailable.
        }
      }

      const cooldown = readCooldown() ?? lastAction
      const remaining = Math.max(visitStart.current + MINUTE, cooldown?.until ?? 0) - Date.now()
      const ready = eligiblePage && remaining <= 0 && document.visibilityState === 'visible'
      setShow(ready)
      if (eligiblePage && remaining > 0) timer = setTimeout(check, Math.min(remaining, DAY))
    }

    function onStorage(event: StorageEvent) {
      if (event.key === COOLDOWN_KEY || event.key === null) check()
    }

    timer = setTimeout(check, 0)
    window.addEventListener('auth-state-change', check)
    window.addEventListener('focus', check)
    window.addEventListener('pageshow', check)
    window.addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', check)

    return () => {
      clearTimeout(timer)
      window.removeEventListener('auth-state-change', check)
      window.removeEventListener('focus', check)
      window.removeEventListener('pageshow', check)
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', check)
    }
  }, [eligiblePage, lastAction])

  function defer(downloaded: boolean) {
    const previous = readCooldown() ?? lastAction
    const dismissals = Math.min((previous?.dismissals ?? 0) + (downloaded ? 0 : 1), 2)
    const delay = downloaded || dismissals >= 2 ? DAY : 15 * MINUTE
    const cooldown = { dismissals, until: Date.now() + delay }
    try {
      localStorage.setItem(COOLDOWN_KEY, JSON.stringify(cooldown))
    } catch {
      // Keep the cooldown in memory for this tab.
    }
    setLastAction(cooldown)
    setShow(false)
  }

  if (!show || !eligiblePage) return null

  const copy = translations[lang]
  const dismiss = () => defer(false)
  const download = () => defer(true)

  return desktop
    ? <DesktopPromo copy={copy} dismiss={dismiss} download={download} />
    : <MobilePromo copy={copy} lang={lang} dismiss={dismiss} download={download} />
}
