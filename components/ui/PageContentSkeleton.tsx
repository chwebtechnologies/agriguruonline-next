export default function PageContentSkeleton() {
  return (
    <div aria-hidden="true" className="pad-for-badges min-h-[max(32rem,65svh)]">
      <div className="mx-auto max-w-7xl space-y-5 pb-6 pt-4 motion-safe:animate-pulse">
        <div className="flex items-center justify-between border-b border-border/50 pb-3">
          <div className="h-7 w-2/5 rounded-md bg-muted sm:w-56" />
          <div className="h-8 w-16 rounded-full bg-muted" />
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-6">
          <div className="mb-5 h-36 rounded-xl bg-muted sm:h-48" />
          <div className="space-y-3">
            <div className="h-5 w-2/3 rounded bg-muted" />
            <div className="h-4 w-full rounded bg-muted" />
            <div className="h-4 w-4/5 rounded bg-muted" />
          </div>
        </div>
      </div>
    </div>
  )
}
