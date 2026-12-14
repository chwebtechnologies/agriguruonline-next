export const homeHeroFrame = 'relative mb-4 mt-1.5 min-h-[280px] w-full overflow-hidden rounded-2xl border border-border shadow-xs sm:mt-2 md:h-[310px] lg:h-[320px] xl:h-[340px]'

export default function HomeHeroSkeleton() {
  return (
    <div aria-hidden="true" data-home-hero-skeleton className={`${homeHeroFrame} bg-card`}>
      <div className="absolute inset-0 flex items-center justify-between gap-8 px-4 pb-10 pt-5 motion-safe:animate-pulse sm:px-12">
        <div className="w-full max-w-xl space-y-3">
          <div className="h-5 w-28 rounded-full bg-muted" />
          <div className="h-6 w-11/12 rounded-md bg-muted md:h-8" />
          <div className="h-6 w-3/4 rounded-md bg-muted md:h-8" />
          <div className="h-3 w-full rounded bg-muted" />
          <div className="h-3 w-5/6 rounded bg-muted" />
          <div className="h-8 w-28 rounded-lg bg-muted" />
        </div>
        <div className="hidden h-48 w-44 shrink-0 rounded-3xl bg-muted lg:block xl:h-56 xl:w-56" />
        <div className="absolute inset-x-0 bottom-4 flex justify-center gap-2 sm:bottom-6">
          <span className="h-1.5 w-6 rounded-full bg-muted" />
          <span className="size-1.5 rounded-full bg-muted" />
          <span className="size-1.5 rounded-full bg-muted" />
          <span className="size-1.5 rounded-full bg-muted" />
        </div>
      </div>
    </div>
  )
}
