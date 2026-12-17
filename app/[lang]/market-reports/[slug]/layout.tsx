import type { ReactNode } from 'react'
import { PageHeader } from '@/components/ui/PageHeader'
import { getMarketReportOrNotFound, getReportPresentation } from '@/lib/market-reports'
import { getDictionary } from '../../dictionaries'

export default async function ReportLayout({ children, params }: {
  children: ReactNode
  params: Promise<{ lang: string; slug: string }>
}) {
  const { lang, slug } = await params
  const [report, dict] = await Promise.all([getMarketReportOrNotFound(lang, slug), getDictionary(lang)])
  const { title, publishedAt } = getReportPresentation(report, lang)
  const date = publishedAt ? new Date(publishedAt) : null

  return (
    <div className="bg-background text-foreground">
      <div className="w-full pad-for-badges">
        <article className="max-w-7xl mx-auto pt-3 pb-5">
          <PageHeader title={title} backText={dict.common.back} backHref={`/${lang}/market-reports`} wrapTitle />
          <div className="pt-2 sm:pt-3">
            {date && !Number.isNaN(date.getTime()) && (
              <time dateTime={date.toISOString()} className="mb-2 block text-center text-sm text-muted-foreground">
                {date.toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' })}
              </time>
            )}
            {children}
          </div>
        </article>
      </div>
    </div>
  )
}
