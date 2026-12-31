import { getEditorialAlternates, getEditorialDescription, getEditorialLanguages, getEditorialVariant } from '@/lib/editorial-metadata'
import { formatSeoTitle } from '@/lib/seo-text'
import { getGalleryVideo, getVideoSearchMetadata } from '@/lib/video-gallery'
import { getYouTubeUploadDate } from '@/lib/youtube-upload-date'
import type { Metadata } from 'next'
import type { MediaVideoItem } from '@/types/videoGallery'
import { notFound } from 'next/navigation'
import { PageHeader } from '@/components/ui/PageHeader'
import { ShareButton } from '@/components/ui/ShareButton'
import { getAssetsUrl, withTimeout } from '@/lib/api-utils'
import { cmsService } from '@/lib/api/cms.service'
import { Suspense } from 'react'
import { getDictionary } from '../../dictionaries'
import { getSafeLanguage, getSiteUrl, serializeJsonLd } from '@/lib/seo'
import YouTubeEmbedPlayer from '@/components/ui/YouTubeEmbedPlayer'
import VideoGalleryCard from '@/components/video-gallery/VideoGalleryCard'
import Link from '@/components/ui/FastLink'

export const revalidate = 60;

async function VideoStructuredData({
  video, imageBaseUrl, youtubeId, title, description,
}: {
  video: MediaVideoItem
  imageBaseUrl: string
  youtubeId: string | null
  title: string
  description: string
}) {
  const { thumbnail, embedUrl, contentUrl, uploadDate } = getVideoSearchMetadata(video, imageBaseUrl)
  if (!thumbnail || (!embedUrl && !contentUrl)) return null

  const verifiedDate = uploadDate ?? (youtubeId ? await getYouTubeUploadDate(youtubeId) : null)
  if (!verifiedDate) return null

  return <script type="application/ld+json" dangerouslySetInnerHTML={{
    __html: serializeJsonLd({
      "@context": "https://schema.org",
      "@type": "VideoObject",
      name: title,
      description,
      thumbnailUrl: [thumbnail],
      uploadDate: verifiedDate,
      embedUrl,
      contentUrl,
    }),
  }} />
}

export async function generateMetadata(
  props: { params: Promise<{ lang: string; slug: string }> }
): Promise<Metadata> {
  const params = await props.params
  const lang = getSafeLanguage(params.lang)
  const slug = params.slug

  const video = await cmsService.getMediaVideoDetail(slug)
  if (!video) notFound()
  const languages = getEditorialLanguages(video)
  const language = languages.includes(lang) ? lang : 'en'
  const variant = getEditorialVariant(video, language)
  const title = variant.title || slug.replace(/-/g, ' ')
  const fullTitle = formatSeoTitle(title, language)
  const description = getEditorialDescription('video-gallery', language, title, variant.description)
  const alternates = getEditorialAlternates(`video-gallery/${encodeURIComponent(video.slug || slug)}`, lang, languages)
  const siteUrl = getSiteUrl()
  const { thumbnail: imageUrl, youtubeId } = getGalleryVideo(
    video || {},
    getAssetsUrl(),
    `${siteUrl}/social-preview/video-gallery.png`,
  )

  return {
    title: { absolute: fullTitle },
    description,
    openGraph: {
      title: fullTitle,
      description,
      url: alternates.canonical,
      siteName: 'AgriGuru Online',
      images: [
        {
          url: imageUrl,
          width: youtubeId ? 480 : 1200,
          height: youtubeId ? 360 : 630,
          alt: title,
        },
      ],
      locale: language,
      type: 'video.other',
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [imageUrl],
      site: '@AgriGuruOnline',
      creator: '@AgriGuruOnline',
    },
    alternates,
  }
}

async function VideoDetailContent({ video, slug, lang }: { video: MediaVideoItem; slug: string; lang: string }) {
  const moreVideos = withTimeout(cmsService.getMediaVideos({ lang, page: 1, limit: 5 }).catch(() => null), 2500, null)
  const dict = await getDictionary(lang)

  const siteUrl = getSiteUrl();
  const assetsUrl = getAssetsUrl();
  const defaultBaseUrl = assetsUrl.endsWith('/') ? assetsUrl : `${assetsUrl}/`;

  const { videoUrl: rawVideoUrl, youtubeId, isShort } = getGalleryVideo(video, defaultBaseUrl);
  const { thumbnail } = getVideoSearchMetadata(video, defaultBaseUrl);
  const language = getSafeLanguage(lang);
  const { title: localizedTitle, description } = getEditorialVariant(video, language);
  const title = localizedTitle || slug.replace(/-/g, ' ')
  const shareUrl = `/${lang}/video-gallery/${video.slug}`;

  return (
    <>
      <PageHeader 
        title={title}
        backText={dict?.header?.video_gallery || "Video Gallery"} 
        backHref={`/${lang}/video-gallery`}
        headingTag="div"
        reserveBackSpace
      />

      <div className="mt-4 flex flex-col items-center">
        {/* Video Player Display */}
        <div className={`w-full overflow-hidden rounded-2xl bg-black border border-border shadow-lg ${isShort ? 'max-w-[min(24rem,36svh)] aspect-[9/16]' : 'max-w-4xl aspect-video'}`}>
          {youtubeId ? (
            <YouTubeEmbedPlayer videoId={youtubeId} title={title} mutedAutoplay />
          ) : (
            <video
              className="w-full h-full object-contain"
              src={rawVideoUrl}
              controls
              autoPlay
              muted
              poster={thumbnail || undefined}
              playsInline
            />
          )}
        </div>

        {/* Video Details Bar */}
        <div className="w-full max-w-4xl mt-5 bg-card border border-border rounded-2xl p-4 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
            <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
              {title}
            </h1>
            <div className="shrink-0">
              <ShareButton title={title} url={shareUrl} />
            </div>
          </div>

          {description && (
            <div className="mt-4 text-sm sm:text-base text-foreground/80 leading-relaxed whitespace-pre-line">
              {description}
            </div>
          )}
        </div>

        <Suspense fallback={null}>
          <MoreVideos moreVideos={moreVideos} slug={slug} lang={lang} dict={dict} imageBaseUrl={defaultBaseUrl} />
        </Suspense>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd([
            {
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              "itemListElement": [
                {
                  "@type": "ListItem",
                  "position": 1,
                  "name": dict?.navigation?.home || "Home",
                  "item": `${siteUrl}/${lang}`,
                },
                {
                  "@type": "ListItem",
                  "position": 2,
                  "name": dict?.header?.video_gallery || "Video Gallery",
                  "item": `${siteUrl}/${lang}/video-gallery`,
                },
                {
                  "@type": "ListItem",
                  "position": 3,
                  "name": title,
                  "item": `${siteUrl}/${lang}/video-gallery/${slug}`,
                },
              ],
            },
          ]),
        }}
      />
      <Suspense fallback={null}>
        <VideoStructuredData
          video={video}
          imageBaseUrl={defaultBaseUrl}
          youtubeId={youtubeId}
          title={title}
          description={getEditorialDescription('video-gallery', language, title, description)}
        />
      </Suspense>
    </>
  );
}

async function MoreVideos({ moreVideos, slug, lang, dict, imageBaseUrl }: {
  moreVideos: ReturnType<typeof cmsService.getMediaVideos>
  slug: string
  lang: string
  dict: Partial<Awaited<ReturnType<typeof getDictionary>>>
  imageBaseUrl: string
}) {
  const moreVideosRes = await moreVideos
  const otherVideos = (moreVideosRes?.data?.media_videos || []).filter((v) => v.slug !== slug).slice(0, 4);

  if (otherVideos.length === 0) return null

  return (
    <div className="w-full max-w-7xl mt-10">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg sm:text-xl font-bold text-foreground">
          More Videos
        </h2>
        <Link
          href={`/${lang}/video-gallery`}
          className="text-xs sm:text-sm font-semibold text-primary hover:underline"
        >
          {dict.home?.view_all_videos || "View All"}
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {otherVideos.map((item, idx) => (
          <div key={item.slug || idx} className="h-full flex flex-col">
            <VideoGalleryCard
              video={item}
              lang={lang}
              dict={dict}
              imageBaseUrl={imageBaseUrl}
            />
          </div>
        ))}
      </div>

    </div>
  )
}

function VideoDetailSkeleton() {
  return (
    <div className="w-full animate-pulse">
      <div className="py-1 sm:py-1.5 flex items-center justify-between w-full mb-1 sm:mb-1.5 border-b border-border/40">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-muted" />
          <div className="w-48 h-6 bg-muted rounded-md" />
        </div>
        <div className="w-20 h-8 bg-muted rounded-full" />
      </div>

      <div className="flex flex-col items-center mt-4">
        <div className="w-full max-w-4xl aspect-video bg-muted rounded-2xl" />
        <div className="w-full max-w-4xl mt-5 bg-card border border-border rounded-2xl p-6 space-y-4">
          <div className="w-3/4 h-7 bg-muted rounded" />
          <div className="w-full h-16 bg-muted rounded" />
        </div>
      </div>
    </div>
  );
}

export default async function VideoDetailPage(props: {
  params: Promise<{ lang: string; slug: string }>
}) {
  const params = await props.params;
  const lang = params.lang || 'en';
  const slug = params.slug;
  const video = await cmsService.getMediaVideoDetail(slug);
  if (!video) notFound();

  return (
    <div className="bg-background text-foreground">
      <div className="w-full pad-for-badges">
        <div className="max-w-7xl mx-auto pt-3 pb-5">
          <Suspense fallback={<VideoDetailSkeleton />}>
            <VideoDetailContent video={video} slug={slug} lang={lang} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
