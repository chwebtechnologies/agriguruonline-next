import { getEditorialDescription } from '@/lib/editorial-metadata'
import type { Metadata } from 'next'
import ImageWithSkeleton from '@/components/ui/ImageWithSkeleton'
import Link from '@/components/ui/FastLink'
import ReportReader from '@/components/marketReports/ReportReader'
import ReportAccessAnalytics from '@/components/marketReports/ReportAccessAnalytics'
import { getValidAuthToken } from '@/lib/auth-token'
import { getMarketReportFile } from '@/lib/market-report-access'
import {
  getMarketReportAlternatePaths, getMarketReportOrNotFound, getMarketReportCatalogs,
  getMarketReportPath, getReportId, getReportPresentation,
} from '@/lib/market-reports'
import { getSiteUrl, getSafeLanguage, getStandardMetadata } from '@/lib/seo'
import { getDictionary } from '../../dictionaries'

type ReportPageProps = { params: Promise<{ lang: string; slug: string }> }

export async function generateMetadata({ params }: ReportPageProps): Promise<Metadata> {
  const { lang, slug } = await params
  const [report, catalogs] = await Promise.all([getMarketReportOrNotFound(lang, slug), getMarketReportCatalogs()])
  const { title, description, cover } = getReportPresentation(report, lang)
  const activeLang = getSafeLanguage(lang)
  const reportLabel = { en: '', ar: 'تقرير السوق', zh: '市场报告', fr: 'Rapport de marché' }[activeLang]
  const seoTitle = reportLabel ? `${reportLabel} | ${title}` : title
  const href = getMarketReportPath(lang, slug)
  const siteUrl = getSiteUrl()
  const paths = getMarketReportAlternatePaths(getReportId(report), catalogs)
  const languages = Object.fromEntries(Object.entries(paths).map(([locale, path]) => [locale, siteUrl + path]))
  if (paths.en) languages['x-default'] = siteUrl + paths.en

  return {
    ...getStandardMetadata({
      pageKey: 'market_reports',
      pathname: href,
      lang,
      overrideTitle: seoTitle,
      overrideDescription: getEditorialDescription('market-reports', activeLang, title, description),
      ogImage: cover.startsWith('http') ? cover : undefined,
    }),
    alternates: { canonical: siteUrl + href, languages },
  }
}

export default async function MarketReportPage({ params }: ReportPageProps) {
  const { lang, slug } = await params
  const [report, dict, token] = await Promise.all([getMarketReportOrNotFound(lang, slug), getDictionary(lang), getValidAuthToken()])
  const file = token ? await getMarketReportFile(lang, slug, token) : null
  const { title, cover } = getReportPresentation(report, lang)
  const href = getMarketReportPath(lang, slug)
  const fileHref = `${href}/file`
  const labels = dict.market_report_detail

  return (
    <>
      {file?.isPdf ? (
        <ReportReader key={slug} fileHref={fileHref} title={title} downloadLabel={dict.common.download_report} labels={labels} />
      ) : (
        <div className="mx-auto w-full max-w-lg">
          <ReportAccessAnalytics key={slug} status={file ? 'download_available' : token ? 'membership_required' : 'login_required'} />
          <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-border bg-card">
            <ImageWithSkeleton src={cover} alt={title} fill priority className="object-contain" sizes="(max-width: 560px) 100vw, 32rem" />
          </div>

          {file ? (
            <a href={fileHref} download data-analytics-action="download_report_file" className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
              <i aria-hidden="true" className="fa-solid fa-download" />
              {dict.common.download_report}
            </a>
          ) : (
            <section aria-labelledby="report-locked" className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <div className="min-w-0 flex-1 basis-44">
                <h2 id="report-locked" className="flex items-baseline gap-1.5 text-sm font-semibold text-foreground">
                  <i aria-hidden="true" className="fa-solid fa-lock text-xs text-primary" />
                  {token ? labels.locked_title : labels.guest_title}
                </h2>
                <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                  {token ? labels.locked_description : labels.guest_description}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={`/${lang}/membership`} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                  {token ? dict.header.upgrade_plan : labels.view_plans}
                </Link>
                {!token && (
                  <Link href={`/${lang}/login?redirectUrl=${encodeURIComponent(href)}`} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted">
                    {dict.header.login}
                  </Link>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </>
  )
}
