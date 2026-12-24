import { getGalleryVideo } from '@/lib/video-gallery'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PageHeader } from '@/components/ui/PageHeader'
import { ShareButton } from '@/components/ui/ShareButton'
import { getAssetsUrl, withTimeout } from '@/lib/api-utils'
import { cmsService } from '@/lib/api/cms.service'
import { Suspense } from 'react'
import { getDictionary } from '../../dictionaries'
import { getAlternates, getSafeLanguage, getSiteUrl, serializeJsonLd } from '@/lib/seo'
import YouTubeEmbedPlayer from '@/components/ui/YouTubeEmbedPlayer'
import VideoGalleryCard from '@/components/video-gallery/VideoGalleryCard'
import { VideoLightboxClient } from '@/components/video-gallery/VideoLightboxClient'
import Link from '@/components/ui/FastLink'

export const revalidate = 60;

export async function generateMetadata(
  props: { params: Promise<{ lang: string; slug: string }> }
): Promise<Metadata> {
  const params = await props.params
  const lang = getSafeLanguage(params.lang)
  const slug = params.slug

  const video = await withTimeout(cmsService.getMediaVideoDetail(slug).catch(() => null), 2500, null)
  const title = video?.title || 'Agri Video'
  const fullTitle = `${title} | AgriGuru Online`
  const description = video?.description || `Watch expert agricultural video insights and market updates on AgriGuru Online.`
  const alternates = getAlternates(`video-gallery/${slug}`, lang)
  const siteUrl = getSiteUrl()
  const { thumbnail: imageUrl, youtubeId } = getGalleryVideo(
    video || {},
    getAssetsUrl(),
    `${siteUrl}/social-preview/video-gallery.png`,
  )

  return {
    title,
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
      locale: lang,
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

async function VideoDetailContent({ slug, lang }: { slug: string; lang: string }) {
  const moreVideos = withTimeout(cmsService.getMediaVideos({ lang, page: 1, limit: 5 }).catch(() => null), 2500, null)
  const [video, dict] = await Promise.all([
    withTimeout(cmsService.getMediaVideoDetail(slug).catch(() => null), 3000, null),
    getDictionary(lang).catch(() => ({} as any))
  ]);

  const siteUrl = getSiteUrl();
  const assetsUrl = getAssetsUrl();
  const defaultBaseUrl = assetsUrl.endsWith('/') ? assetsUrl : `${assetsUrl}/`;

  if (!video) notFound();

  const { videoUrl: rawVideoUrl, youtubeId, isShort, thumbnail: thumbUrl } = getGalleryVideo(
    video, defaultBaseUrl, `${siteUrl}/logo.png`,
  );
  const embedUrl = youtubeId ? `https://www.youtube.com/embed/${youtubeId}` : undefined;
  const shareUrl = `/${lang}/video-gallery/${video.slug}`;
  const uploadIso = video.created_at
    ? (!isNaN(new Date(video.created_at).getTime()) ? new Date(video.created_at).toISOString() : new Date().toISOString())
    : new Date().toISOString();

  return (
    <>
      <PageHeader 
        title={video.title} 
        backText={dict?.header?.video_gallery || "Video Gallery"} 
        backHref={`/${lang}/video-gallery`}
        reserveBackSpace
      />

      <div className="mt-4 flex flex-col items-center">
        {/* Video Player Display */}
        <div className={`w-full overflow-hidden rounded-2xl bg-black border border-border shadow-lg ${isShort ? 'max-w-sm aspect-[9/16]' : 'max-w-4xl aspect-video'}`}>
          {youtubeId ? (
            <YouTubeEmbedPlayer videoId={youtubeId} title={video.title} mutedAutoplay />
          ) : (
            <video
              className="w-full h-full object-contain"
              src={rawVideoUrl}
              controls
              autoPlay
              muted
              poster={video.image || video.video_thumbnail || video.thumbnail ? thumbUrl : undefined}
              playsInline
            />
          )}
        </div>

        {/* Video Details Bar */}
        <div className="w-full max-w-4xl mt-5 bg-card border border-border rounded-2xl p-4 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
            <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
              {video.title}
            </h1>
            <div className="shrink-0">
              <ShareButton title={video.title} url={shareUrl} />
            </div>
          </div>

          {video.description && (
            <div className="mt-4 text-sm sm:text-base text-foreground/80 leading-relaxed whitespace-pre-line">
              {video.description}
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
                  "name": video.title,
                  "item": `${siteUrl}/${lang}/video-gallery/${slug}`,
                },
              ],
            },
            {
              "@context": "https://schema.org",
              "@type": "VideoObject",
              "name": video.title,
              "description": video.description || video.title,
              "thumbnailUrl": [thumbUrl],
              "uploadDate": uploadIso,
              ...(rawVideoUrl ? { "contentUrl": rawVideoUrl } : {}),
              ...(embedUrl ? { "embedUrl": embedUrl } : {}),
            },
          ]),
        }}
      />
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

  const slides = otherVideos.map((video) => getGalleryVideo(video, imageBaseUrl));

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
              index={idx}
              lang={lang}
              dict={dict}
            />
          </div>
        ))}
      </div>

      <VideoLightboxClient slides={slides} />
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

  return (
    <div className="bg-background text-foreground">
      <div className="w-full pad-for-badges">
        <div className="max-w-7xl mx-auto pt-3 pb-5">
          <Suspense fallback={<VideoDetailSkeleton />}>
            <VideoDetailContent slug={slug} lang={lang} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
