import 'server-only'
import { unstable_cache } from 'next/cache'

export const getYouTubeUploadDate = unstable_cache(async (videoId: string): Promise<string | null> => {
  if (!/^[\w-]{11}$/.test(videoId)) return null

  try {
    const url = new URL('https://www.youtube.com/watch')
    url.searchParams.set('v', videoId)
    const response = await fetch(url, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    })
    if (!response.ok) return null

    const html = await response.text()
    const value = /<meta\s+itemprop="uploadDate"\s+content="([^"]+)"/i.exec(html)?.[1]
    const time = value ? Date.parse(value) : NaN
    return Number.isFinite(time) ? new Date(time).toISOString() : null
  } catch {
    return null
  }
}, ['youtube-public-upload-date'], { revalidate: 86400 })
