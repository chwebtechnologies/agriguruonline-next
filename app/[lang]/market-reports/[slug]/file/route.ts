import { getValidAuthToken } from '@/lib/auth-token'
import { getMarketReportFile } from '@/lib/market-report-access'
import { isValidLanguage } from '@/lib/seo'

const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex',
}

export async function GET(request: Request, { params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang, slug } = await params
  if (!isValidLanguage(lang)) return new Response(null, { status: 404, headers: privateHeaders })

  const token = await getValidAuthToken()
  if (!token) return new Response(null, { status: 401, headers: privateHeaders })

  const file = await getMarketReportFile(lang, slug, token)
  if (!file) return new Response(null, { status: 403, headers: privateHeaders })

  const headers = new Headers({ 'Accept-Encoding': 'identity' })
  const range = request.headers.get('Range')
  if (range) headers.set('Range', range)

  try {
    const upstream = await fetch(file.url, {
      cache: 'no-store',
      redirect: 'error',
      headers,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(30_000)]),
    })
    const responseHeaders = new Headers(privateHeaders)
    const contentRange = upstream.headers.get('Content-Range')
    if (contentRange) responseHeaders.set('Content-Range', contentRange)
    if (upstream.status === 416) return new Response(null, { status: 416, headers: responseHeaders })
    if (!upstream.ok || !upstream.body) {
      return new Response(null, { status: 502, headers: privateHeaders })
    }

    responseHeaders.set('Content-Type', file.isPdf ? 'application/pdf' : 'application/octet-stream')
    const filename = encodeURIComponent(slug).replace(/['()]/g, (value) => '%' + value.charCodeAt(0).toString(16))
    const disposition = file.isPdf ? 'inline' : 'attachment'
    responseHeaders.set('Content-Disposition', `${disposition}; filename*=UTF-8''${filename}${file.isPdf ? '.pdf' : file.extension}`)
    const acceptRanges = upstream.headers.get('Accept-Ranges')
    const length = upstream.headers.get('Content-Length')
    if (acceptRanges) responseHeaders.set('Accept-Ranges', acceptRanges)
    if (length && !upstream.headers.has('Content-Encoding')) responseHeaders.set('Content-Length', length)

    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders })
  } catch {
    return new Response(null, { status: 502, headers: privateHeaders })
  }
}
