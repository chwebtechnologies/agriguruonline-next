import { trackAnalyticsException } from '@/lib/google-analytics'

export const CHUNK_RELOAD_KEY_PREFIX = 'agriguru:chunk-reload:'

export function isChunkLoadError(error: unknown): boolean {
  return error instanceof Error && (
    error.name === 'ChunkLoadError' ||
    /loading chunk|dynamically imported module|importing a module script failed/i.test(error.message)
  )
}

export function reloadAfterChunkFailure() {
  reloadOnceAfterLoadFailure('chunk_load_failure')
}

export function reloadAfterPageLoadFailure(error: unknown) {
  if (isChunkLoadError(error)) {
    reloadAfterChunkFailure()
  } else if (error instanceof Error && /^(network error|failed to fetch|load failed|networkerror when attempting to fetch resource\.?)$/i.test(error.message)) {
    reloadOnceAfterLoadFailure('page_network_failure')
  }
}

function reloadOnceAfterLoadFailure(description: string) {
  if (typeof window === 'undefined' || !navigator.onLine) return

  try {
    const key = CHUNK_RELOAD_KEY_PREFIX + window.location.pathname
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
  } catch {
    // A manual retry is available when storage cannot prevent a reload loop.
    return
  }

  try {
    trackAnalyticsException(description, true)
  } catch {
    // Analytics must not block recovery.
  }
  window.location.reload()
}
