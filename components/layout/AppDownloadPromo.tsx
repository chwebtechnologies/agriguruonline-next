import Image from 'next/image'
import downloadAppleBadge from '@/public/download-app/download-apple.svg'
import downloadAndroidBadge from '@/public/download-app/download-android.svg'
import appStoreQr from '@/public/download-app/app-store-qr.png'
import googlePlayQr from '@/public/download-app/google-play-qr.png'

export const whatsappUrl = 'https://wa.me/918980131000?text=Hey%2C%20I%20want%20to%20connect!'

const stores = [
  {
    name: 'App Store',
    href: 'https://apps.apple.com/in/app/agriguru-online/id6472804536',
    badge: downloadAppleBadge,
    qr: appStoreQr,
  },
  {
    name: 'Google Play',
    href: 'https://play.google.com/store/apps/details?id=com.app.agriguruonline&hl=en_IN',
    badge: downloadAndroidBadge,
    qr: googlePlayQr,
  },
]

const socials = [
  { name: 'Facebook', icon: 'fa-facebook-f', href: 'https://www.facebook.com/AgriGuruOnline/', color: 'bg-[#0866ff]' },
  {
    name: 'Instagram',
    icon: 'fa-instagram',
    href: 'https://www.instagram.com/agriguruonline/',
    color: 'bg-[radial-gradient(circle_at_25%_100%,#ffdc80_0%,#f77737_24%,#e1306c_52%,#833ab4_78%,#405de6_100%)]',
  },
  { name: 'X', icon: 'fa-x-twitter', href: 'https://x.com/AgriGuruOnline1?lang=en', color: 'bg-black ring-1 ring-inset ring-white/15' },
  { name: 'YouTube', icon: 'fa-youtube', href: 'https://youtube.com/@agriguruonline', color: 'bg-[#ff0033]' },
  { name: 'LinkedIn', icon: 'fa-linkedin-in', href: 'https://www.linkedin.com/company/102360932/agriguruonline', color: 'bg-[#0a66c2]' },
  { name: 'WhatsApp', icon: 'fa-whatsapp', href: whatsappUrl, color: 'bg-[#25d366]' },
]

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-blue'

interface PromoCopy {
  tagline: string
  download_today: string
  scan_to_download: string
  connect_with_us: string
}

const defaultCopy: PromoCopy = {
  tagline: '"Your AgriTrade & Our AgriTech"',
  download_today: 'Download AgriGuru Online Today!',
  scan_to_download: 'Scan to download',
  connect_with_us: 'Connect with us',
}

export default function AppDownloadPromo({ copy }: { copy: Partial<PromoCopy> }) {
  const labels = { ...defaultCopy, ...copy }

  return (
    <section
      aria-labelledby="app-download-heading"
      className="w-full border-t border-border bg-background bg-linear-to-br from-brand-blue/10 via-background to-brand-green/10 px-(--ag-container-px) py-6 text-center dark:from-brand-blue/15 dark:via-background dark:to-brand-green/15"
    >
      <p className="text-sm font-semibold text-brand-blue sm:text-base dark:text-sky-300">
        {labels.tagline}
      </p>
      <h2 id="app-download-heading" className="mx-auto mt-1.5 max-w-4xl text-2xl leading-tight font-extrabold tracking-tight text-balance text-foreground sm:text-4xl">
        {labels.download_today}
      </h2>

      <div className="mx-auto mt-3 grid max-w-[21rem] grid-cols-2 items-center justify-items-center gap-x-3 gap-y-2 lg:mt-4 lg:max-w-4xl lg:grid-cols-3">
        <div className="col-span-2 lg:col-span-1 lg:col-start-2 lg:row-start-1">
          <Image
            src="/logo.png"
            alt=""
            width={168}
            height={168}
            sizes="(min-width: 1024px) 168px, 96px"
            className="size-[96px] [clip-path:circle(45.2%)] lg:size-42"
          />
        </div>
        {stores.map(({ name, href, badge, qr }) => (
          <div key={name} className="flex w-[136px] min-w-0 max-w-full flex-col items-center gap-2 lg:row-start-1 lg:w-36">
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex min-h-[44px] w-full items-center rounded-lg transition-opacity hover:opacity-85 max-[430px]:min-h-[60px] ${focusRing}`}
            >
              <Image src={badge} alt={name} width={201} height={62} unoptimized className="h-auto w-full" />
            </a>
            <Image
              src={qr}
              alt={`${labels.scan_to_download} · ${name}`}
              width={144}
              height={144}
              unoptimized
              className="hidden h-auto w-full rounded-lg lg:block"
            />
          </div>
        ))}
      </div>

      <ul aria-label={labels.connect_with_us} className="mt-3 flex flex-wrap justify-center gap-2 sm:gap-3 lg:mt-4">
        {socials.map(({ name, icon, href, color }) => (
          <li key={name}>
            <a
              href={href}
              aria-label={name}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex size-[44px] items-center justify-center rounded-full text-[16px] text-white shadow-sm transition-opacity hover:opacity-80 max-[430px]:size-[60px] max-[430px]:text-[20px] sm:text-lg ${color} ${focusRing}`}
            >
              <i className={`fa-brands ${icon}`} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
