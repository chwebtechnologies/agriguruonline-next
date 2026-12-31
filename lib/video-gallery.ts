import type { MediaVideoItem } from '@/types/videoGallery'

type VideoFields = Partial<Pick<MediaVideoItem,
  'slug' | 'title' | 'url' | 'video_url' | 'video_type' | 'image' | 'video_thumbnail' | 'thumbnail'
>>

function getYouTubeId(value?: string) {
  const input = value?.trim() || ''
  const idPattern = /^[\w-]{11}$/
  if (idPattern.test(input)) return input
  if (!input) return null

  try {
    const url = new URL(/^(https?:)?\/\//i.test(input) ? input.replace(/^\/\//, 'https://') : `https://${input}`)
    const host = url.hostname.replace(/^(www|m|music)\./, '')
    const [, format, pathId] = url.pathname.split('/')
    const id = host === 'youtu.be' ? format
      : host === 'youtube.com' || host === 'youtube-nocookie.com'
        ? format === 'watch' ? url.searchParams.get('v')
          : ['embed', 'shorts', 'live', 'v', 'vi'].includes(format) ? pathId : null
        : null
    return id && idPattern.test(id) ? id : null
  } catch {
    return null
  }
}

export function getGalleryVideo(video: VideoFields, imageBaseUrl: string, fallback = '/logo.webp') {
  const primaryUrl = video.url?.trim()
  const alternateUrl = video.video_url?.trim()
  const primaryId = getYouTubeId(primaryUrl)
  const youtubeId = primaryId || getYouTubeId(alternateUrl)
  const videoUrl = (youtubeId && !primaryId ? alternateUrl : primaryUrl || alternateUrl) || ''
  const isShort = Boolean(youtubeId && (
    /^shorts?$/i.test(video.video_type?.trim() || '') || /\/shorts\/|[?&]type=shorts\b/i.test(videoUrl)
  ))

  const image = video.image || video.video_thumbnail || video.thumbnail
  const thumbnail = youtubeId
    ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`
    : image
      ? /^https?:\/\//i.test(image) ? image : `${imageBaseUrl.replace(/\/+$/, '')}/${image.replace(/^\/+/, '')}`
      : fallback

  return {
    slug: video.slug,
    title: video.title || '',
    videoUrl,
    youtubeId,
    isShort,
    thumbnail,
  }
}

export function getVideoSearchMetadata(video: MediaVideoItem, imageBaseUrl: string) {
  const { videoUrl, youtubeId, thumbnail } = getGalleryVideo(video, imageBaseUrl, '')
  const embedUrl = youtubeId ? `https://www.youtube.com/embed/${youtubeId}` : undefined
  const contentUrl = !youtubeId && /^https?:\/\//i.test(videoUrl) ? videoUrl : undefined
  const date = video.created_at ? new Date(video.created_at) : null
  const uploadDate = date && Number.isFinite(date.getTime()) ? date.toISOString() : undefined

  return { thumbnail, embedUrl, contentUrl, uploadDate }
}

export type GalleryVideo = ReturnType<typeof getGalleryVideo>
