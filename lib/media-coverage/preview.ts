import { lookup } from 'node:dns';
import { Agent, request, type RequestOptions } from 'node:https';
import type { IncomingMessage } from 'node:http';
import { BlockList, isIP } from 'node:net';
import { defaultTreeAdapter, parse } from 'parse5';
import sharp from 'sharp';
import { publicHttpsUrl, youtubeVideoId } from './urls';

const publisherAgent = new Agent({ keepAlive: true, maxFreeSockets: 2, timeout: 5000 });

const blockedIPv4 = new BlockList();
const nonPublicIPv4: [string, number][] = [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 3],
];
for (const [address, prefix] of nonPublicIPv4) blockedIPv4.addSubnet(address, prefix);

const globalIPv6 = new BlockList();
globalIPv6.addSubnet('2000::', 3, 'ipv6');
const blockedIPv6 = new BlockList();
blockedIPv6.addSubnet('2001::', 23, 'ipv6');
blockedIPv6.addSubnet('2001:db8::', 32, 'ipv6');
blockedIPv6.addSubnet('2002::', 16, 'ipv6');
blockedIPv6.addSubnet('3fff::', 20, 'ipv6');

function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blockedIPv4.check(address);
  return family === 6
    && globalIPv6.check(address, 'ipv6')
    && !blockedIPv6.check(address, 'ipv6');
}

function requestPublisher(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(hostname) && !isPublicAddress(hostname)) {
    return Promise.reject(new Error('Thumbnail destination is not public.'));
  }

  return new Promise((resolve, reject) => {
    const options: RequestOptions & { autoSelectFamily: boolean } = {
      signal,
      agent: publisherAgent,
      autoSelectFamily: false,
      // The socket uses this exact vetted address while TLS verifies the publisher hostname.
      lookup(host, _options, callback) {
        lookup(host, { all: true }, (error, addresses) => {
          if (error) return callback(error, '', 0);
          const address = addresses.find((entry) => isPublicAddress(entry.address));
          if (!address) return callback(new Error('Thumbnail destination is not public.'), '', 0);
          callback(null, address.address, address.family);
        });
      },
      headers: {
        Accept: 'text/html, application/xhtml+xml, image/*;q=0.9',
        'Accept-Encoding': 'identity',
        'User-Agent': 'Mozilla/5.0 (compatible; AgriGuruMediaPreview/1.0)',
      },
    };
    const outgoing = request(url, options, resolve);
    outgoing.once('error', reject);
    outgoing.end();
  });
}

const htmlType = /^(text\/html|application\/xhtml\+xml)$/i;
const imageType = /^image\/(jpe?g|png|webp|gif|avif)$/i;

async function fetchPublisher(
  initialUrl: URL,
  allowHtml: boolean,
  signal: AbortSignal,
): Promise<{ url: URL; content: Buffer; isImage: boolean }> {
  let url = initialUrl;
  for (let redirects = 0; redirects <= 4; redirects++) {
    const response = await requestPublisher(url, signal);
    const status = response.statusCode ?? 0;
    if ([301, 302, 303, 307, 308].includes(status)) {
      response.destroy();
      const location = response.headers.location;
      const next = location && publicHttpsUrl(location, url);
      if (!next) throw new Error('Invalid thumbnail redirect.');
      url = next;
      continue;
    }

    const type = response.headers['content-type']?.split(';')[0].trim() ?? '';
    const isImage = imageType.test(type);
    const encoding = response.headers['content-encoding'];
    if (status !== 200 || (!isImage && !(allowHtml && htmlType.test(type))) ||
        (encoding && encoding.toLowerCase() !== 'identity')) {
      response.destroy();
      throw new Error('Unsupported thumbnail response.');
    }

    const maxBytes = isImage ? 5 * 1024 * 1024 : 512 * 1024;
    const chunks: Buffer[] = [];
    let total = 0;
    for await (const chunk of response as AsyncIterable<Buffer>) {
      if (total + chunk.length > maxBytes) {
        if (isImage) throw new Error('Thumbnail exceeds the size limit.');
        chunks.push(chunk.subarray(0, maxBytes - total));
        break;
      }
      chunks.push(chunk);
      total += chunk.length;
    }
    return { url, content: Buffer.concat(chunks), isImage };
  }
  throw new Error('Too many thumbnail redirects.');
}

function socialImages(html: string, pageUrl: URL): URL[] {
  const { isElementNode, getAttrList, getChildNodes } = defaultTreeAdapter;
  const root = getChildNodes(parse(html)).find(isElementNode);
  const head = root && getChildNodes(root).filter(isElementNode).find((node) => node.tagName === 'head');
  if (!head) return [];

  const openGraph: string[] = [];
  const twitter: string[] = [];
  const imageLinks: string[] = [];
  for (const tag of getChildNodes(head).filter(isElementNode)) {
    if (tag.tagName !== 'meta' && tag.tagName !== 'link') continue;
    const attributes = new Map(getAttrList(tag).map(({ name, value }) => [name, value]));
    const name = (attributes.get('property') ?? attributes.get('name') ?? attributes.get('rel'))?.toLowerCase();
    const value = (tag.tagName === 'link' ? attributes.get('href') : attributes.get('content'))?.trim();
    if (!value) continue;
    if (name === 'og:image' || name === 'og:image:url' || name === 'og:image:secure_url') {
      openGraph.push(value);
    } else if (name === 'twitter:image' || name === 'twitter:image:src') {
      twitter.push(value);
    } else if (tag.tagName === 'link' && name?.split(/\s+/).includes('image_src')) {
      imageLinks.push(value);
    }
  }

  const urls = new Map<string, URL>();
  for (const raw of [...openGraph, ...twitter, ...imageLinks]) {
    const candidate = publicHttpsUrl(raw.replace(/^http:\/\//i, 'https://'), pageUrl);
    if (candidate) urls.set(candidate.href, candidate);
  }
  return [...urls.values()];
}

function optimizeImage(content: Buffer): Promise<Buffer> {
  return sharp(content, { limitInputPixels: 20_000_000 })
    .rotate()
    .resize({ width: 960, height: 960, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 79 })
    .timeout({ seconds: 2 })
    .toBuffer();
}

export async function resolveThumbnail(link: string, override?: string): Promise<string | null> {
  const url = publicHttpsUrl(link);
  if (!url) return null;
  // Publisher images load independently of the Sheet-backed cards.
  const budget = AbortSignal.timeout(7000);

  async function tryImage(candidate: URL): Promise<string | null> {
    try {
      const signal = AbortSignal.any([budget, AbortSignal.timeout(3000)]);
      const { content } = await fetchPublisher(candidate, false, signal);
      return (await optimizeImage(content)).toString('base64');
    } catch {
      return null;
    }
  }

  const overrideUrl = override && publicHttpsUrl(override);
  if (overrideUrl) {
    const manual = await tryImage(overrideUrl);
    if (manual) return manual;
  }

  const videoId = youtubeVideoId(url);
  if (videoId) {
    for (const name of ['hq720', 'mqdefault', 'hqdefault']) {
      const thumbnail = await tryImage(new URL(`https://i.ytimg.com/vi/${videoId}/${name}.jpg`));
      if (thumbnail || budget.aborted) return thumbnail;
    }
    return null;
  }

  try {
    const page = await fetchPublisher(url, true, budget);
    if (page.isImage) return (await optimizeImage(page.content)).toString('base64');

    for (const image of socialImages(page.content.toString('utf8'), page.url).slice(0, 4)) {
      const thumbnail = await tryImage(image);
      if (thumbnail) return thumbnail;
      if (budget.aborted) break;
    }
  } catch {
    // An unavailable publisher leaves the card's built-in placeholder visible.
  }
  return null;
}
