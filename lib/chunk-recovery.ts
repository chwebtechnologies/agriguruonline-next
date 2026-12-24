import { trackAnalyticsException } from '@/lib/google-analytics'

export const CHUNK_RELOAD_KEY_PREFIX = 'agriguru:chunk-reload:'

export function isChunkLoadError(error: unknown): boolean {
  return error instanceof Error && (
    error.name === 'ChunkLoadError' ||
    /loading chunk|dynamically imported module|importing a module script failed/i.test(error.message)
  )
}

export function reloadAfterChunkFailure() {
  if (typeof window === 'undefined' || !navigator.onLine) return

  try {
    const key = CHUNK_RELOAD_KEY_PREFIX + window.location.pathname
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
  } catch {
    // A manual retry is available when storage cannot prevent a reload loop.
    return
  }

  trackAnalyticsException('chunk_load_failure', true)
  window.location.reload()
}
