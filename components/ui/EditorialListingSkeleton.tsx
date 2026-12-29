export default function EditorialListingSkeleton({ portrait = false }: { portrait?: boolean }) {
  return (
    <div aria-hidden="true" className="pad-for-badges min-h-[60vh] bg-background">
      <div className="mx-auto max-w-7xl pb-5 pt-3 motion-safe:animate-pulse">
        <div className="mb-2 flex items-center justify-between border-b border-border/40 pb-2">
          <div className="h-8 w-20 rounded-full bg-muted" />
          <div className="h-6 w-36 rounded-md bg-muted" />
          <div className="w-20" />
        </div>
        <div className="mb-2 h-10 rounded-xl bg-muted" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className={portrait ? 'aspect-[794/1120] bg-muted' : 'aspect-[3/2] bg-muted'} />
              <div className="space-y-2 p-4">
                <div className="h-4 w-3/4 rounded bg-muted" />
                <div className="h-3 w-1/2 rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
