import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import CoverageThumbnail from './CoverageThumbnail';
import { getDictionary } from '@/app/[lang]/dictionaries';
import { getMediaEntries, thumbnailId, type MediaEntry } from '@/lib/media-coverage/entries';
import { MediaCoverageError } from '@/lib/media-coverage/sheets';
import { isVerticalVideoUrl, youtubeVideoId } from '@/lib/media-coverage/urls';
import { getAlternates, getSafeLanguage, getStandardMetadata, resolveSocialPreview, SEO_DICTIONARY, serializeJsonLd, type SupportedLanguage } from '@/lib/seo';

type Props = { params: Promise<{ lang: string }> };
const pathname = '/media-coverage';
const pageKey = 'media_coverage';
const socialLocales = { en: 'en_IN', ar: 'ar_SA', zh: 'zh_CN', fr: 'fr_FR' };
const labels = {
  en: {
    breadcrumb: 'Breadcrumb',
    reel: 'Short video',
    video: 'Video',
    coverage: 'Coverage',
    watch: 'Watch video',
    visit: 'Visit source',
    empty: 'No media coverage has been published yet.',
    unavailable: 'Media coverage is temporarily unavailable.',
  },
  ar: {
    breadcrumb: 'مسار التنقل',
    reel: 'فيديو قصير',
    video: 'فيديو',
    coverage: 'تغطية',
    watch: 'شاهد الفيديو',
    visit: 'زيارة المصدر',
    empty: 'لم تُنشر أي تغطية إعلامية بعد.',
    unavailable: 'التغطية الإعلامية غير متاحة مؤقتًا.',
  },
  zh: {
    breadcrumb: '面包屑导航',
    reel: '短视频',
    video: '视频',
    coverage: '报道',
    watch: '观看视频',
    visit: '查看来源',
    empty: '暂无已发布的媒体报道。',
    unavailable: '媒体报道暂时无法加载。',
  },
  fr: {
    breadcrumb: 'Fil d’Ariane',
    reel: 'Vidéo courte',
    video: 'Vidéo',
    coverage: 'Couverture',
    watch: 'Voir la vidéo',
    visit: 'Consulter la source',
    empty: 'Aucune couverture médiatique n’a encore été publiée.',
    unavailable: 'La couverture médiatique est temporairement indisponible.',
  },
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = getSafeLanguage((await params).lang);
  const metadata = getStandardMetadata({ pageKey, pathname, lang });
  const { url } = resolveSocialPreview({ pageKey });

  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      type: 'website',
      locale: socialLocales[lang],
      alternateLocale: Object.values(socialLocales).filter((locale) => locale !== socialLocales[lang]),
    },
    twitter: {
      ...metadata.twitter,
      card: 'summary_large_image',
      site: '@AgriGuruOnline1',
      creator: '@AgriGuruOnline1',
      images: [{ url, alt: SEO_DICTIONARY[pageKey][lang].title }],
    },
  };
}

function formatCoverage(entries: MediaEntry[], lang: SupportedLanguage) {
  const dateFormat = new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeZone: 'UTC' });
  const copy = labels[lang];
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
      type: item.type || (isShortForm ? copy.reel : isYouTube ? copy.video : copy.coverage),
      image: `/api/media-coverage/thumbnail/${thumbnailId(item)}?v=3`,
      isVideo: isYouTube || item.type?.toLowerCase() === 'video' || isShortForm,
      orientation,
      displayDate: validDate ? dateFormat.format(validDate) : null,
      sortTime: validDate?.getTime() ?? 0,
    };
  }).sort((a, b) => b.sequence - a.sequence || b.sortTime - a.sortTime);
}

type CoverageItem = ReturnType<typeof formatCoverage>[number];

function CoverageCards({ items, lang, portrait = false }: { items: CoverageItem[]; lang: SupportedLanguage; portrait?: boolean }) {
  if (items.length === 0) return null;

  const copy = labels[lang];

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
                <span className="wrap-break-word font-semibold text-primary dark:text-sky-300">{item.type}</span>
                <bdi className="wrap-break-word">{item.publisher}</bdi>
                {item.displayDate && <time dateTime={item.date}>{item.displayDate}</time>}
              </p>
              <h2 dir="auto" className={`mt-2 wrap-break-word font-semibold leading-snug text-foreground group-hover:underline ${portrait ? 'text-sm sm:text-base' : 'text-lg'}`}>
                {item.title}
              </h2>
              {item.description && (
                <p dir="auto" className="mt-2 wrap-break-word text-sm leading-relaxed text-muted-foreground">{item.description}</p>
              )}
              <span aria-hidden="true" className="mt-auto flex items-center gap-2 pt-4 text-sm font-semibold text-primary dark:text-sky-300">
                {item.isVideo ? copy.watch : copy.visit}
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
  const lang = getSafeLanguage((await params).lang);
  const { header } = await getDictionary(lang);
  const pageTitle = header.media_coverage;
  const description = SEO_DICTIONARY[pageKey][lang].description;
  const copy = labels[lang];
  await connection();
  const entries = await getMediaEntries().catch((error: unknown) => {
    const reason = error instanceof MediaCoverageError ? error.message : 'Unexpected error loading entries.';
    // The production compiler strips console calls.
    process.stderr.write(`[Media Coverage] ${reason}\n`);
    return null;
  });
  const coverage = formatCoverage(entries ?? [], lang);

  const landscapeCoverage = coverage.filter((item) => item.orientation === 'landscape');
  const portraitCoverage = coverage.filter((item) => item.orientation === 'portrait');

  const { canonical } = getAlternates(pathname, lang);
  const home = `/${lang}`;

  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonical}#webpage`,
        url: canonical,
        name: `${pageTitle} | AgriGuru Online`,
        description,
        inLanguage: lang,
        breadcrumb: { '@id': `${canonical}#breadcrumbs` },
        ...(coverage.length > 0 && {
          mainEntity: {
            '@type': 'ItemList',
            itemListElement: [...landscapeCoverage, ...portraitCoverage].map((item, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              url: item.url,
              name: item.title,
            })),
          },
        }),
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonical}#breadcrumbs`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: header.home, item: new URL(home, canonical).href },
          { '@type': 'ListItem', position: 2, name: pageTitle, item: canonical },
        ],
      },
    ],
  };

  return (
    <div className="bg-background text-foreground">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />
      <div className="w-full pad-for-badges">
        <div className="mx-auto max-w-7xl pb-8 sm:pb-12">
          <header className="mb-6 border-b border-border pt-4 pb-5 sm:mb-8 sm:pt-6 sm:pb-7">
            <nav aria-label={copy.breadcrumb} className="text-sm text-muted-foreground">
              <ol className="flex flex-wrap items-center gap-2">
                <li><Link href={home} className="hover:text-foreground hover:underline">{header.home}</Link></li>
                <li className="flex items-center gap-2">
                  <i className="fa-solid fa-chevron-right text-[0.6rem] rtl:rotate-180" aria-hidden="true" />
                  <span aria-current="page">{pageTitle}</span>
                </li>
              </ol>
            </nav>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:mt-4 sm:text-4xl">{pageTitle}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{description}</p>
          </header>

          {coverage.length === 0 ? (
            <p className="rounded-2xl border border-border bg-card px-5 py-8 text-center text-sm text-muted-foreground">
              {entries ? copy.empty : copy.unavailable}
            </p>
          ) : (
            <div className="space-y-6 sm:space-y-8">
              <CoverageCards items={landscapeCoverage} lang={lang} />
              <CoverageCards items={portraitCoverage} lang={lang} portrait />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
