import { getIndexableHostname } from '@/lib/seo-policy'

export function GET(request: Request) {
  const hostname = request.headers.get('host')?.toLowerCase()
  const key = process.env.INDEXNOW_KEY?.trim()
  const headers = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }

  if (!hostname || hostname !== getIndexableHostname() || !key || !/^[a-z0-9-]{8,128}$/i.test(key)) {
    return new Response('Not found', { status: 404, headers })
  }

  return new Response(key, { headers })
}
