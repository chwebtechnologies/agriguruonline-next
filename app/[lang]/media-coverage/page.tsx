import type { Metadata } from 'next';
import { connection } from 'next/server';
import CoverageThumbnail from './CoverageThumbnail';
import { PageHeader } from '@/components/ui/PageHeader';
import { getMediaEntries, thumbnailId, type MediaEntry } from '@/lib/media-coverage/entries';
import { MediaCoverageError } from '@/lib/media-coverage/sheets';
import { isVerticalVideoUrl, youtubeVideoId } from '@/lib/media-coverage/urls';
import { getAlternates, getRobotsMetadata, getSafeLanguage, getSiteUrl, serializeJsonLd } from '@/lib/seo';

type Props = { params: Promise<{ lang: string }> };
const PAGE_TITLE = 'Media & Coverage';
const SEO_TITLE = 'Media & Coverage — Press, Interviews & Events';
const PAGE_DESCRIPTION =
  'AgriGuru Online in the news: press coverage, leadership interviews, industry events, and video highlights on AI-powered agricultural commodity trade.';
const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const lang = getSafeLanguage(rawLang);
  const siteUrl = getSiteUrl();
  const canonical = `${siteUrl}/${lang}/media-coverage`;
  const socialTitle = `${SEO_TITLE} | AgriGuru Online`;
  const socialImage = `${siteUrl}/social-preview/news.png`;

  return {
    title: SEO_TITLE,
    description: PAGE_DESCRIPTION,
    keywords: [
      'AgriGuru Online media coverage',
      'AgriGuru Online press',
      'agri-commodity trade news',
      'AI agricultural market intelligence',
      'AgriGuru interviews',
      'AgriGuru events',
    ],
    alternates: getAlternates(lang, '/media-coverage'),
    robots: getRobotsMetadata(),
    openGraph: {
      type: 'website',
      title: socialTitle,
      description: PAGE_DESCRIPTION,
      url: canonical,
      siteName: 'AgriGuru Online',
      locale: lang,
      images: [{ url: socialImage, width: 1200, height: 630, alt: socialTitle }],
    },
    twitter: {
      card: 'summary_large_image',
      title: socialTitle,
      description: PAGE_DESCRIPTION,
      images: [socialImage],
    },
  };
}

function formatCoverage(entries: MediaEntry[]) {
  return entries.map((item) => {
    const url = new URL(item.url);
    const domain = url.hostname.replace(/^www\./, '');
    const isShortForm = isVerticalVideoUrl(url);
    const isYouTube = Boolean(youtubeVideoId(url));
    const date = item.date ? new Date(item.date) : null;
    const validDate = date && !Number.isNaN(date.valueOf()) ? date : null;
    const orientation = item.orientation ?? (isShortForm ? 'portrait' : 'landscape');

    return {
      ...item,
      sequence: item.sequence ?? Number.MIN_SAFE_INTEGER,
      title: item.title || domain,
      publisher: item.publisher || (isYouTube ? 'YouTube' : domain),
      type: item.type || (isShortForm ? 'Reel' : isYouTube ? 'Video' : 'Coverage'),
      image: `/api/media-coverage/thumbnail/${thumbnailId(item)}?v=3`,
      isVideo: isYouTube || item.type?.toLowerCase() === 'video' || isShortForm,
      orientation,
      displayDate: validDate ? dateFormat.format(validDate) : null,
      sortTime: validDate?.getTime() ?? 0,
    };
  }).sort((a, b) => b.sequence - a.sequence || b.sortTime - a.sortTime);
}

type CoverageItem = ReturnType<typeof formatCoverage>[number];

function CoverageCards({ items, portrait = false }: { items: CoverageItem[]; portrait?: boolean }) {
  if (items.length === 0) return null;

  return (
    <ul className={portrait
      ? 'grid grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fit,minmax(0,17rem))] sm:justify-center sm:gap-5'
      : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3'}>
      {items.map((item) => (
        <li key={item.url} className="min-w-0">
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition hover:border-primary/60 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <CoverageThumbnail
              key={item.image}
              src={item.image}
              isVideo={item.isVideo}
              orientation={item.orientation}
            />
            <div className={`flex flex-1 flex-col ${portrait ? 'p-4' : 'p-4 sm:p-5'}`}>
              <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs leading-relaxed text-muted-foreground">
                <span className="font-semibold text-primary">{item.type}</span>
                <span>{item.publisher}</span>
                {item.displayDate && <time dateTime={item.date}>{item.displayDate}</time>}
              </p>
              <h2 className={`mt-2 font-semibold leading-snug text-foreground group-hover:underline ${portrait ? 'text-sm sm:text-base' : 'text-lg'}`}>
                {item.title}
              </h2>
              {!portrait && item.description && (
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
              )}
              <span aria-hidden="true" className="mt-auto flex items-center gap-2 pt-4 text-sm font-semibold text-primary">
                {item.isVideo ? 'Watch video' : 'Visit source'}
                <i className="fa-solid fa-arrow-up-right-from-square text-[0.625rem]" />
              </span>
            </div>
          </a>
        </li>
      ))}
    </ul>
  );
}

export default async function MediaCoveragePage({ params }: Props) {
  const { lang: rawLang } = await params;
  const lang = getSafeLanguage(rawLang);
  await connection();
  const entries = await getMediaEntries().catch((error: unknown) => {
    const reason = error instanceof MediaCoverageError ? error.message : 'Unexpected error loading entries.';
    // The production compiler strips console calls.
    process.stderr.write(`[Media Coverage] ${reason}\n`);
    return null;
  });
  const coverage = formatCoverage(entries ?? []);

  const landscapeCoverage = coverage.filter((item) => item.orientation === 'landscape');
  const portraitCoverage = coverage.filter((item) => item.orientation === 'portrait');

  const siteUrl = getSiteUrl();
  const canonical = `${siteUrl}/${lang}/media-coverage`;

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonical}#webpage`,
        url: canonical,
        name: `${PAGE_TITLE} | AgriGuru Online`,
        description: PAGE_DESCRIPTION,
        inLanguage: lang,
        breadcrumb: { '@id': `${canonical}#breadcrumbs` },
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: coverage.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: item.url,
            name: item.title,
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonical}#breadcrumbs`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${siteUrl}/${lang}` },
          { '@type': 'ListItem', position: 2, name: PAGE_TITLE, item: canonical },
        ],
      },
    ],
  };

  return (
    <div className="bg-background text-foreground">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />
      <div className="w-full pad-for-badges">
        <div className="max-w-7xl mx-auto pt-3 pb-5">
          <PageHeader title={PAGE_TITLE} backText="Back" backHref={`/${lang}`} />

          {coverage.length === 0 && (
            <p className="py-4 text-sm text-muted-foreground">
              {entries ? 'No media coverage has been published yet.' : 'Media coverage is temporarily unavailable.'}
            </p>
          )}

          <div className="space-y-7">
            <CoverageCards items={landscapeCoverage} />
            <CoverageCards items={portraitCoverage} portrait />
          </div>
        </div>
      </div>
    </div>
  );
}
