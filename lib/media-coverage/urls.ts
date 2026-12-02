export function publicHttpsUrl(value: string, base?: URL): URL | undefined {
  try {
    const url = new URL(value, base);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.port) return url;
  } catch {
    // Ignore malformed URLs from editorial data or publisher metadata.
  }
}

export function youtubeVideoId(url: URL): string | undefined {
  const [, format, id] = url.pathname.split('/');
  const host = url.hostname.replace(/^(www|m)\./, '');
  let candidate: string | null | undefined;
  if (host === 'youtu.be') {
    candidate = format;
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    candidate = format === 'watch' ? url.searchParams.get('v')
      : ['shorts', 'embed', 'live', 'v'].includes(format) ? id : undefined;
  }
  if (candidate && /^[\w-]{11}$/.test(candidate)) return candidate;
}

export function isVerticalVideoUrl(url: URL): boolean {
  const host = url.hostname.replace(/^(www|m)\./, '');
  const path = url.pathname.toLowerCase();
  return (host === 'instagram.com' && /^\/reels?\//.test(path))
    || (host === 'youtube.com' && path.startsWith('/shorts/'))
    || host === 'tiktok.com' || host.endsWith('.tiktok.com');
}
