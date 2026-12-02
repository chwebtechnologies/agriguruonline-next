import { unstable_cache } from 'next/cache';
import { getMediaEntries, thumbnailId } from '@/lib/media-coverage/entries';
import { resolveThumbnail } from '@/lib/media-coverage/preview';

class ThumbnailUnavailable extends Error {}

const getCachedThumbnail = unstable_cache(
  async (url: string, override?: string) => {
    const thumbnail = await resolveThumbnail(url, override);
    if (!thumbnail) throw new ThumbnailUnavailable('Publisher thumbnail is unavailable.');
    return thumbnail;
  },
  ['media-coverage-thumbnail-v3'],
  { revalidate: 3600 },
);

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{32}$/.test(id)) return new Response(null, { status: 404 });

  const entries = await getMediaEntries().catch(() => null);
  if (!entries) return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  const entry = entries.find((item) => thumbnailId(item) === id);
  if (!entry) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });

  try {
    const thumbnail = await getCachedThumbnail(entry.url, entry.thumbnailUrl);
    return new Response(Uint8Array.from(Buffer.from(thumbnail, 'base64')), {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  } catch (error) {
    if (!(error instanceof ThumbnailUnavailable)) throw error;
    return new Response(null, {
      status: 404,
      headers: { 'Cache-Control': 'public, max-age=15' },
    });
  }
}
