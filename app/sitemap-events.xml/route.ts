import { editorialSitemapResponse } from '@/lib/editorial-sitemap'

export function GET() {
  return editorialSitemapResponse('events')
}
