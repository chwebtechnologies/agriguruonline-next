export default function ParticipationGalleryGridSkeleton() {
  return (
    <div aria-hidden="true" className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5 mt-2">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex flex-col rounded-2xl border border-border p-3.5 motion-safe:animate-pulse bg-card shadow-xs">
          <div className="w-full aspect-square bg-muted rounded-xl mb-3" />
          <div className="h-4 bg-muted w-3/4 rounded" />
          <div className="h-3 bg-muted/70 w-1/3 mt-2 rounded" />
        </div>
      ))}
    </div>
  )
}
