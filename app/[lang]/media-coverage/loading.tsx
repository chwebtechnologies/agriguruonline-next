export default function MediaCoverageLoading() {
  return (
    <div className="bg-background text-foreground">
      <div className="w-full pad-for-badges">
        <div className="mx-auto max-w-7xl pt-3 pb-5" aria-hidden="true">
          <div className="mb-6 flex items-center gap-3">
            <div className="h-9 w-20 animate-pulse rounded-full bg-muted" />
            <div className="h-8 w-56 animate-pulse rounded-lg bg-muted" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
                <div className="aspect-[1.9] w-full animate-pulse bg-muted" />
                <div className="space-y-3 p-4 sm:p-5">
                  <div className="h-3 w-32 animate-pulse rounded bg-muted" />
                  <div className="h-5 w-5/6 animate-pulse rounded bg-muted" />
                  <div className="h-4 w-24 animate-pulse rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
