'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import Image from 'next/image'
import { resolveImageUrl, FALLBACK_IMAGE } from '@/lib/image-utils'

// Module-level in-memory cache of successfully loaded image URLs
// Allows any previously loaded image in the session to render with isLoaded=true at 0ms (no skeleton, no opacity delay)
const loadedImagesCache = new Set<string>();

interface ImageWithSkeletonProps {
  src: unknown
  alt?: string
  title?: string
  fill?: boolean
  sizes?: string
  width?: number
  height?: number
  priority?: boolean
  className?: string
  skeletonClassName?: string
  style?: React.CSSProperties
  unoptimized?: boolean
  optimizeEditorialMedia?: boolean
}

function canOptimizeEditorialMedia(src: string) {
  if (src.startsWith('/')) return true
  try {
    const { protocol, hostname } = new URL(src)
    return protocol === 'https:' && (
      hostname === 'assets.agriguruonline.com' ||
      hostname === 'i.ytimg.com' ||
      hostname === 'img.youtube.com'
    )
  } catch {
    return false
  }
}

export default function ImageWithSkeleton({
  src,
  alt = 'Image',
  title,
  fill = false,
  sizes,
  width,
  height,
  priority = false,
  className = '',
  skeletonClassName = '',
  style,
  unoptimized,
  optimizeEditorialMedia = false,
}: ImageWithSkeletonProps) {
  const resolvedSrc = resolveImageUrl(src)
  const [prevSrc, setPrevSrc] = useState<string>(resolvedSrc)
  const [isLoaded, setIsLoaded] = useState<boolean>(() => loadedImagesCache.has(resolvedSrc))
  const [hasError, setHasError] = useState<boolean>(false)
  const imgRef = useRef<HTMLImageElement | null>(null)

  // Adjust state during render when prop changes (React recommended pattern)
  if (resolvedSrc !== prevSrc) {
    setPrevSrc(resolvedSrc)
    setIsLoaded(loadedImagesCache.has(resolvedSrc))
    setHasError(false)
  }

  const checkComplete = useCallback((img: HTMLImageElement | null) => {
    if (!img) return
    // Only mark loaded if image actually has positive natural dimensions
    if (img.complete && img.naturalWidth > 0) {
      if (img.src) loadedImagesCache.add(img.src)
      setIsLoaded(true)
    }
  }, [])

  // Callback ref: As soon as the DOM element is attached, check if it's already complete
  // (e.g. from browser memory cache or HTTP disk cache)
  const setRef = useCallback((node: HTMLImageElement | null) => {
    imgRef.current = node
    if (node && node.complete && node.naturalWidth > 0) {
      if (node.src) loadedImagesCache.add(node.src)
      setIsLoaded(true)
    }
  }, [])

  useEffect(() => {
    const img = imgRef.current
    if (!img) return

    checkComplete(img)
    if (!img.complete && typeof img.decode === 'function') {
      img.decode().then(() => {
        if (imgRef.current === img) checkComplete(img)
      }).catch(() => {
        // The load or error event handles images the browser could not decode here.
      })
    }
  }, [resolvedSrc, checkComplete])

  const handleLoad = useCallback(() => {
    if (resolvedSrc) loadedImagesCache.add(resolvedSrc)
    setIsLoaded(true)
  }, [resolvedSrc])

  const handleError = useCallback(() => {
    if (!hasError) {
      setHasError(true)
    }
    setIsLoaded(true)
  }, [hasError])

  const finalSrc = hasError ? FALLBACK_IMAGE : resolvedSrc

  const isCdn =
    finalSrc.includes('assets.agriguruonline.') ||
    finalSrc.includes('youtube.com') ||
    finalSrc.includes('ytimg.com') ||
    finalSrc.startsWith('http')

  const useEditorialOptimization = optimizeEditorialMedia && canOptimizeEditorialMedia(finalSrc)
  const shouldBeUnoptimized = unoptimized ?? (isCdn && !useEditorialOptimization)

  return (
    <div className={`relative overflow-hidden w-full h-full bg-card/40 ${skeletonClassName}`}>
      {/* Skeleton shimmer shown while image is loading */}
      {!isLoaded && (
        <div className="absolute inset-0 bg-muted/40 motion-safe:animate-pulse pointer-events-none z-0" />
      )}
      <Image
        ref={setRef}
        key={finalSrc}
        src={finalSrc}
        alt={alt}
        title={title || alt}
        fill={fill}
        width={fill ? undefined : (width || 400)}
        height={fill ? undefined : (height || 267)}
        sizes={sizes || '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw'}
        fetchPriority={priority ? 'high' : 'auto'}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        unoptimized={shouldBeUnoptimized}
        quality={shouldBeUnoptimized ? undefined : useEditorialOptimization ? 65 : 75}
        onLoad={handleLoad}
        onError={handleError}
        style={{ objectFit: 'cover', ...style }}
        className={className}
      />
    </div>
  )
}
