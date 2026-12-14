import HomeHeroSkeleton from '@/components/home/HomeHeroSkeleton'
import WatchlistSectionSkeleton from '@/components/home/WatchlistSectionSkeleton'

export default function HomeLoading() {
  return (
    <div aria-hidden="true" className="pad-for-badges min-h-[60vh]">
      <div className="mx-auto max-w-7xl pb-5 pt-3">
        <HomeHeroSkeleton />
        <div className="mx-auto mb-4 mt-5 h-7 w-48 rounded bg-muted motion-safe:animate-pulse" />
        <WatchlistSectionSkeleton />
      </div>
    </div>
  )
}
