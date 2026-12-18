import { newsSitemapResponse } from '@/lib/editorial-sitemap'

export async function GET(_request: Request, { params }: RouteContext<'/sitemap-news.xml/[part]'>) {
  const { part } = await params
  const partNumber = Number(part)
  if (!/^[1-9]\d*$/.test(part) || !Number.isSafeInteger(partNumber)) {
    return new Response('Sitemap not found', { status: 404 })
  }
  return newsSitemapResponse(partNumber)
}
