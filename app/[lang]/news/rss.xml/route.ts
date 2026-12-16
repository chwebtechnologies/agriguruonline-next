import { generateNewsRss } from '@/lib/news-rss'
import { NEWS_RSS_TYPE } from '@/lib/news-rss-links'
import { isValidLanguage } from '@/lib/seo'

export async function GET(_request: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params
  if (!isValidLanguage(lang)) return new Response('Not found', { status: 404 })

  try {
    return new Response(await generateNewsRss(lang), {
      headers: {
        'Content-Type': `${NEWS_RSS_TYPE}; charset=utf-8`,
        'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
      },
    })
  } catch (error) {
    console.error('[news RSS]', error)
    return new Response('News feed temporarily unavailable', {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' },
    })
  }
}
