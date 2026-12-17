import Link from '@/components/ui/FastLink'
import ImageWithSkeleton from '@/components/ui/ImageWithSkeleton'
import type { MarketReportCardData } from '@/lib/market-reports'

export default function MarketReportCard({ report, lang, priority = false, readLabel = 'Read Report' }: {
  report: MarketReportCardData
  lang: string
  priority?: boolean
  readLabel?: string
}) {
  const { title, cover: imageUrl, reference: displayId, category: categoryName, publishedAt } = report
  const cleanDescription = report.description.replace(/<[^>]*>?/g, '').trim()
  const description = cleanDescription.length > 100 ? cleanDescription.slice(0, 100) + '…' : cleanDescription
  const date = publishedAt ? new Date(publishedAt) : null
  const publishDate = date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' })
    : null

  return (
    <Link
      href={report.href}
      className="group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border border-border bg-card text-start shadow-xs transition-all duration-300 hover:border-primary/40 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <div className="absolute top-3 start-3 z-10 bg-primary text-white text-xs font-bold px-3 py-1 rounded-full shadow-sm flex items-center">
        <span>{categoryName || 'Report'}</span>
      </div>

      <div className="relative w-full aspect-[3/4] bg-muted/60 overflow-hidden border-b border-border flex items-center justify-center">
        <ImageWithSkeleton
          src={imageUrl}
          alt={title}
          title={title}
          fill
          className="object-contain"
          style={{ objectFit: 'contain' }}
          sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 25vw, 20vw"
          priority={priority}
        />
      </div>

      <div className="p-3 sm:p-3.5 flex flex-col flex-1 justify-between">
        <div>
          <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-foreground/80 mb-1.5 font-medium gap-2">
            {displayId ? (
              <span className="bg-primary/5 text-primary px-1.5 py-0.5 rounded border border-primary/20 font-mono whitespace-nowrap overflow-hidden text-ellipsis font-semibold">
                {displayId}
              </span>
            ) : <span />}
            {publishDate && (
              <span className="whitespace-nowrap flex-shrink-0 text-[10px] sm:text-[11px]">
                <i className="fa-regular fa-calendar-days mr-1 text-foreground/70"></i>{publishDate}
              </span>
            )}
          </div>

          <h2 className="text-xs sm:text-sm font-bold text-foreground mb-1 group-hover:text-primary transition-colors leading-snug line-clamp-2 break-words">
            {title}
          </h2>

          {description && (
            <p className="text-[11px] sm:text-xs text-foreground/80 line-clamp-2 break-words mb-2 leading-relaxed">
              {description}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between mt-auto border-t border-border pt-2.5">
          <span className="text-xs font-semibold text-sky-700 dark:text-sky-400">
            {readLabel}
          </span>
          <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-sky-700 dark:text-sky-400 group-hover:bg-primary group-hover:text-white transition-colors">
            <i aria-hidden="true" className="fa-solid fa-file-pdf text-[10px]"></i>
          </div>
        </div>
      </div>
    </Link>
  )
}
