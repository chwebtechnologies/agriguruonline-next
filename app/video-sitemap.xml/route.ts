import { sitemapResponse } from '@/lib/editorial-sitemap'
import { generateVideoSitemapXml, SITEMAP_REVALIDATE_SECONDS } from '@/lib/sitemap-generator'

export function GET() {
  return sitemapResponse(
    'Video',
    generateVideoSitemapXml,
    `public, s-maxage=${SITEMAP_REVALIDATE_SECONDS}, stale-while-revalidate=43200`,
  )
}
