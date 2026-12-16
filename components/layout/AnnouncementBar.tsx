import { getDictionary } from '@/app/[lang]/dictionaries'
import { lang } from 'next/root-params'
import AnnouncementBarClient from './AnnouncementBarClient'
import { cmsService } from '@/lib/api';
import { getSafeLanguage } from '@/lib/seo';
import { PRODUCTION_APEX_HOSTNAME } from '@/lib/seo-policy';

export default async function AnnouncementBar() {
  const rawLang = await lang()
  const activeLang = getSafeLanguage(rawLang)
  const rawDict = await getDictionary(activeLang)

  const defaultHeader = {
    download_app: "Download Application",
    contact_us: "Contact Us",
  }

  const dict = {
    header: {
      ...defaultHeader,
      download_app: rawDict.header.download_app || defaultHeader.download_app,
      contact_us: rawDict.header.contact_us || defaultHeader.contact_us,
    }
  }

  // Fetch announcements from dynamic CMS endpoint
  let announcements = await cmsService.getMarketingHeaders(activeLang);

  // Fallback to static values if API is down/empty to prevent layout breakage
  if (announcements.length === 0) {
    announcements = [
      {
        id: 'default-ann-1',
        title: "Your AgriTrade & Our AgriTech",
        label: dict.header.download_app,
        link: `/${activeLang}/download-application`,
      }
    ]
  }

  const mappedAnnouncements = announcements.map((ann: any) => {
    let destination: URL | undefined
    if (typeof ann.link === 'string') {
      try {
        destination = new URL(ann.link, `https://${PRODUCTION_APEX_HOSTNAME}`)
      } catch {}
    }
    const isAppDownload = destination &&
      [PRODUCTION_APEX_HOSTNAME, `www.${PRODUCTION_APEX_HOSTNAME}`].includes(destination.hostname) &&
      /^\/(?:en\/|ar\/|zh\/|fr\/)?download-app(?:lication)?\/?$/.test(destination.pathname)

    const translation = ann.translations?.find((entry: { lang_code: string }) => entry.lang_code === activeLang)
    return {
      id: ann.id,
      title: translation?.title || ann.title,
      label: isAppDownload ? dict.header.download_app : translation?.label || ann.label,
      link: isAppDownload && destination ? `/${activeLang}/download-application${destination.search}${destination.hash}` : ann.link,
    }
  })

  return (
    <AnnouncementBarClient 
      announcements={mappedAnnouncements as any} 
      dict={dict} 
      activeLang={activeLang} 
    />
  )
}
