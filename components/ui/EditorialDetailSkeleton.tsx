export default function EditorialDetailSkeleton({ portrait = false }: { portrait?: boolean }) {
  return (
    <div aria-hidden="true" className="pad-for-badges min-h-[60vh]">
      <div className="mx-auto max-w-7xl pb-5 pt-3 motion-safe:animate-pulse">
        <div className="mb-2 flex items-center justify-between border-b border-border/40 pb-2">
          <div className="h-6 w-36 rounded-md bg-muted" />
          <div className="h-8 w-20 rounded-full bg-muted" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 md:gap-6">
          <div className="rounded-2xl border border-border bg-card p-2 sm:p-3">
            <div className={`rounded-xl bg-muted ${portrait ? 'aspect-[1/1.414]' : 'aspect-[3/2]'}`} />
            <div className="mx-1 mt-3 h-4 w-2/5 rounded bg-muted" />
          </div>
          <div className="space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-6">
            <div className="h-7 w-11/12 rounded bg-muted" />
            <div className="mb-5 h-7 w-2/3 rounded bg-muted" />
            <div className="h-4 rounded bg-muted" />
            <div className="h-4 rounded bg-muted" />
            <div className="h-4 w-5/6 rounded bg-muted" />
            <div className="h-4 w-3/4 rounded bg-muted" />
          </div>
        </div>
      </div>
    </div>
  )
}
