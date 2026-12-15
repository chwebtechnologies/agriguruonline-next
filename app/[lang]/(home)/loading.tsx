import WatchlistSectionSkeleton from '@/components/home/WatchlistSectionSkeleton'

export default function HomeLoading() {
  return (
    <div aria-hidden="true">
      <div className="mx-auto mb-4 mt-5 h-7 w-48 rounded bg-muted motion-safe:animate-pulse" />
      <WatchlistSectionSkeleton />
    </div>
  )
}
