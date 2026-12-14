import { useEffect, useRef, useState } from 'react'

export function useCompactHeader(enabled: boolean) {
  const headerRef = useRef<HTMLElement>(null)
  const categoryBarRef = useRef<HTMLDivElement>(null)
  const [isCompact, setIsCompact] = useState(false)

  useEffect(() => {
    const header = headerRef.current
    const categoryBar = categoryBarRef.current
    if (!enabled || !header || !categoryBar) return

    const desktop = window.matchMedia('(min-width: 64rem)')
    let compact: boolean | undefined

    const update = () => {
      // The category row keeps its place in the document and scrolls behind the sticky header.
      const nextCompact = desktop.matches &&
        categoryBar.getBoundingClientRect().bottom <= header.getBoundingClientRect().bottom

      if (compact !== nextCompact) {
        compact = nextCompact
        setIsCompact(nextCompact)
      }
    }

    const frame = requestAnimationFrame(update)
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [enabled])

  return { headerRef, categoryBarRef, isCompact }
}
