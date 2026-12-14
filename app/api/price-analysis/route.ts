import { NextRequest, NextResponse } from 'next/server';
import { getSafeLang, getTradingApiUrl, sanitizeErrorMessage } from '@/lib/api-utils';
import { getValidAuthToken } from '@/lib/auth-token';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const unavailable = 'AI Price Analysis is temporarily unavailable. Please try again shortly.';

async function forwardResponse(response: Response) {
  if (response.ok && response.headers.get('content-type')?.includes('text/event-stream')) {
    return new NextResponse(response.body, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
      },
    });
  }

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    return NextResponse.json({
      success: false,
      response_indication: data?.response_indication ?? data?.data?.response_indication,
      message: response.status >= 500 ? unavailable : sanitizeErrorMessage(data?.message || data?.error, unavailable),
    }, { status: response.status });
  }
  return data
    ? NextResponse.json(data, { status: response.status })
    : NextResponse.json({ success: false, message: unavailable }, { status: 502 });
}

export async function POST(req: NextRequest) {
  try {
    const token = await getValidAuthToken();
    if (!token) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const formData = await req.formData().catch(() => null);
    const recordId = formData?.get('favourite_record_id');
    const type = formData?.get('type');
    const chart = formData?.get('chart');
    if (!formData || typeof recordId !== 'string' || !recordId.trim() ||
        (type !== 'PRODUCT' && type !== 'FREIGHT') ||
        !(chart instanceof File) || chart.type !== 'image/png' || chart.size < 24) {
      return NextResponse.json({ success: false, message: 'A chart PNG, record ID and analysis type are required.' }, { status: 400 });
    }

    const png = Buffer.from(await chart.slice(0, 24).arrayBuffer());
    if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' ||
        png.toString('ascii', 12, 16) !== 'IHDR' ||
        png.readUInt32BE(16) < 2 || png.readUInt32BE(20) < 2) {
      return NextResponse.json({ success: false, message: 'The chart image could not be read. Please try again.' }, { status: 400 });
    }

    const lang = getSafeLang(req.nextUrl.searchParams.get('lang_code') || 'en');
    const response = await fetch(`${getTradingApiUrl()}/v2/price-analysis?lang_code=${lang}&source=web`, {
      method: 'POST',
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(25_000)]),
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      body: formData,
    });
    return await forwardResponse(response);
  } catch (error) {
    console.error('Price analysis creation failed:', error);
    return NextResponse.json({ success: false, message: unavailable }, { status: 502 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const token = await getValidAuthToken();
    if (!token) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const params = req.nextUrl.searchParams;
    const action = params.get('action');
    const lang = getSafeLang(params.get('lang_code') || 'en');
    const type = params.get('type')?.toLowerCase() === 'freight' ? 'freight' : 'product';
    const jobId = params.get('job_id');

    if (!jobId || jobId === '.' || jobId === '..' || (action !== 'status' && action !== 'stream')) {
      return NextResponse.json({ success: false, message: 'A valid job ID and action are required.' }, { status: 400 });
    }

    const endpoint = action === 'status' ? 'job-status' : 'stream';
    const response = await fetch(
      `${getTradingApiUrl()}/price-analysis/${endpoint}/${type}/${encodeURIComponent(jobId)}?lang_code=${lang}&source=web`,
      {
        cache: 'no-store',
        signal: AbortSignal.any([req.signal, AbortSignal.timeout(action === 'stream' ? 60_000 : 10_000)]),
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: action === 'stream' ? 'text/event-stream' : 'application/json',
        },
      }
    );
    return await forwardResponse(response);
  } catch (error) {
    console.error('Price analysis job request failed:', error);
    return NextResponse.json({ success: false, message: unavailable }, { status: 502 });
  }
}
