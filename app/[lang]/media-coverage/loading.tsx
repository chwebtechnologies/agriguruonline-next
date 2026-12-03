export default function MediaCoverageLoading() {
  return (
    <div className="bg-background text-foreground">
      <div className="w-full pad-for-badges">
        <div className="mx-auto max-w-7xl pb-8 sm:pb-12" aria-hidden="true">
          <div className="mb-6 border-b border-border pt-4 pb-5 sm:mb-8 sm:pt-6 sm:pb-7">
            <div className="h-5 w-36 animate-pulse rounded-md bg-muted" />
            <div className="mt-3 h-9 w-56 animate-pulse rounded-lg bg-muted sm:mt-4 sm:h-10" />
            <div className="mt-2 h-5 w-full max-w-xl animate-pulse rounded-md bg-muted sm:h-6" />
            <div className="mt-1 h-5 w-2/3 max-w-xs animate-pulse rounded-md bg-muted sm:h-6" />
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
