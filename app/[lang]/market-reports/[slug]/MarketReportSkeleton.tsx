export default function MarketReportSkeleton() {
  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-lg motion-safe:animate-pulse">
      <div className="aspect-[3/4] rounded-xl border border-border bg-muted" />
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-44">
          <div className="h-4 w-40 rounded bg-muted" />
          <div className="mt-0.5 h-3 w-full max-w-48 rounded bg-muted" />
        </div>
        <div className="h-11 w-28 rounded-lg bg-muted" />
      </div>
    </div>
  )
}
