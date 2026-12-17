import { cache } from 'react'
import { notFound } from 'next/navigation'
import { cmsService } from '@/lib/api/cms.service'
import { getAssetsUrl, withTimeout } from '@/lib/api-utils'
import { resolveImageUrl } from '@/lib/image-utils'
import { SUPPORTED_LANGUAGES } from '@/lib/seo-policy'
import { isValidLanguage, type SupportedLanguage } from '@/lib/seo'
import type { MarketReportItem, MarketReportsResponse } from '@/types/marketReports'

const CATALOG_PAGE_SIZE = 100

export function getReportId(report: MarketReportItem) {
  return String(report.id || report._id || report.id_no || report.report_no || '')
}

export function getReportDate(report: MarketReportItem) {
  return report.publish_date || report.created_at || report.report_date || report.posting_date || report.date
}

export function getReportPresentation(report: MarketReportItem, lang: string) {
  const translation = Array.isArray(report.translations)
    ? report.translations.find((entry) => entry.lang_code === lang)
    : undefined
  const category = report.category || report.categories?.[0] || report.category_name
  const cover = (report.thumbnail || report.image)?.trim()
  const coverUrl = cover && !/^(?:https?:|data:|blob:|\/\/|\/logo\.)/i.test(cover)
    ? `${getAssetsUrl()}/${cover.replace(/^\/+/, '')}`
    : cover

  return {
    title: translation?.subject_title || translation?.title || report.subject_title || report.title || 'Market Report',
    description: translation?.description || report.description || report.page_description || '',
    cover: resolveImageUrl(coverUrl),
    category: typeof category === 'string' ? category : category?.name || category?.category_name || category?.title,
    publishedAt: getReportDate(report),
    reference: report.id_no || report.report_no,
  }
}

export function parseMarketReports(response: MarketReportsResponse | null) {
  if (!response?.data || response.success === 0) return null
  const data = response.data
  if (Array.isArray(data)) return { reports: data as MarketReportItem[], total: undefined }
  if (typeof data !== 'object' || !('market_reports' in data) || !Array.isArray(data.market_reports)) return null
  const total = 'total' in data ? Number(data.total) : NaN
  return {
    reports: data.market_reports as MarketReportItem[],
    total: Number.isFinite(total) ? total : undefined,
  }
}

function makeTitleSlug(title: string) {
  return title.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'market-report'
}

export function getMarketReportPath(lang: string, slug: string) {
  return `/${lang}/market-reports/${encodeURIComponent(slug)}`
}

type CatalogEntry = { report: MarketReportItem; page: number; slug: string }

export const getMarketReportCatalog = cache(async (lang: string) => {
  const entries = new Map<string, CatalogEntry>()
  let fetched = 0
  for (let page = 1; ; page++) {
    const result = parseMarketReports(await cmsService.getMarketReports({ lang, page, limit: CATALOG_PAGE_SIZE }))
    if (!result) return null
    const { reports, total } = result
    const previousSize = entries.size
    fetched += reports.length
    for (const report of reports) {
      if (!report || report.is_active === false) continue
      const id = getReportId(report)
      if (!id || entries.has(id)) continue
      entries.set(id, { report, page, slug: makeTitleSlug(getReportPresentation(report, lang).title) })
    }
    if (!reports.length || (total !== undefined && fetched >= total)
      || (total === undefined && reports.length < CATALOG_PAGE_SIZE)) break
    if (entries.size === previousSize) return null
  }

  // The oldest report keeps the title-only URL if another report reuses its title.
  const ordered = [...entries.entries()].sort(([idA, a], [idB, b]) =>
    (a.report.created_at || getReportDate(a.report) || '').localeCompare(b.report.created_at || getReportDate(b.report) || '')
      || idA.localeCompare(idB))
  const bySlug = new Map<string, CatalogEntry>()
  for (const [id, entry] of ordered) {
    if (bySlug.has(entry.slug)) entry.slug += `--${id}`
    bySlug.set(entry.slug, entry)
  }
  return { byId: entries, bySlug }
})

export async function getMarketReportOrNotFound(lang: string, slug: string) {
  if (!isValidLanguage(lang)) notFound()
  const catalog = await getMarketReportCatalog(lang)
  if (!catalog) throw new Error('Unable to load the market report catalog')
  const entry = catalog.bySlug.get(slug)
  if (!entry) notFound()
  return entry.report
}

export function getMarketReportCard(report: MarketReportItem, lang: string, catalog: NonNullable<Awaited<ReturnType<typeof getMarketReportCatalog>>>) {
  const id = getReportId(report)
  const entry = catalog.byId.get(id)
  if (!entry) return null
  return { id, href: getMarketReportPath(lang, entry.slug), ...getReportPresentation(report, lang) }
}

export type MarketReportCardData = NonNullable<ReturnType<typeof getMarketReportCard>>

export const getMarketReportCatalogs = cache(async () =>
  Promise.all(SUPPORTED_LANGUAGES.map(async (lang) => ({
    lang,
    catalog: await withTimeout(getMarketReportCatalog(lang), 8000, null),
  }))),
)

export function getMarketReportAlternatePaths(id: string, catalogs: Awaited<ReturnType<typeof getMarketReportCatalogs>>) {
  const paths: Partial<Record<SupportedLanguage, string>> = {}
  for (const { lang, catalog } of catalogs) {
    const alternate = catalog?.byId.get(id)
    if (alternate) paths[lang] = getMarketReportPath(lang, alternate.slug)
  }
  return paths
}

export async function getAuthenticatedReport(lang: string, entry: CatalogEntry, token: string) {
  const id = getReportId(entry.report)
  const find = async (page: number, search?: string) => {
    const response = await cmsService.getMarketReports({ lang, page, limit: CATALOG_PAGE_SIZE, token, search })
    return parseMarketReports(response)?.reports.find((report) => report && report.is_active !== false && getReportId(report) === id)
  }
  return await find(entry.page) ?? await find(1, getReportPresentation(entry.report, lang).title)
}
