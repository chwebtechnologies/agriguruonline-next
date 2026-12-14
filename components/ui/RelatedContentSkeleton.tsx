export default function RelatedContentSkeleton() {
  return (
    <div aria-hidden="true" className="grid-area-other mt-6 w-full min-w-0 rounded-2xl border border-border bg-card p-3 shadow-xs motion-safe:animate-pulse sm:p-4 md:mt-0 md:min-h-[340px] md:p-5">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div className="h-5 w-28 rounded bg-muted" />
        <div className="h-4 w-14 rounded bg-muted" />
      </div>
      <div className="space-y-2.5 pt-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex gap-3 rounded-xl border border-border/70 p-2.5">
            <div className="aspect-[3/2] w-20 shrink-0 rounded-md bg-muted" />
            <div className="flex flex-1 flex-col justify-center gap-2">
              <div className="h-4 w-5/6 rounded bg-muted" />
              <div className="h-3 w-2/3 rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
