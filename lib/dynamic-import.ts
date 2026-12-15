import { isChunkLoadError, reloadAfterChunkFailure } from '@/lib/chunk-recovery'

/**
 * Retry transient dynamic imports and reload once if a deployment rotated the chunk.
 */
export async function lazyWithRetry<T>(
  componentImport: () => Promise<T>,
  retries = 2,
  interval = 800
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await componentImport()
    } catch (error) {
      if (attempt >= retries) {
        if (isChunkLoadError(error)) reloadAfterChunkFailure()
        throw error
      }
      await new Promise((resolve) => setTimeout(resolve, interval))
    }
  }
}
