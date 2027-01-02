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

function isEditorialCdnImage(src: string) {
  const cdn = 'https://assets.agriguruonline.com/'
  return src.startsWith(cdn) && /^[^/]+\/(news|event|flyer)\//.test(src.slice(cdn.length))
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
  const [fallback, setFallback] = useState<'original' | 'logo' | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)

  // Adjust state during render when prop changes (React recommended pattern)
  if (resolvedSrc !== prevSrc) {
    setPrevSrc(resolvedSrc)
    setIsLoaded(loadedImagesCache.has(resolvedSrc))
    setFallback(null)
  }

  const checkComplete = useCallback((img: HTMLImageElement | null) => {
    if (!img) return
    // Only mark loaded if image actually has positive natural dimensions
    if (img.complete && img.naturalWidth > 0) {
      setIsLoaded(true)
    }
  }, [])

  // Callback ref: As soon as the DOM element is attached, check if it's already complete
  // (e.g. from browser memory cache or HTTP disk cache)
  const setRef = useCallback((node: HTMLImageElement | null) => {
    imgRef.current = node
    checkComplete(node)
  }, [checkComplete])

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

  const handleLoad = (event: React.SyntheticEvent<HTMLImageElement>) => {
    if (!event.currentTarget.naturalWidth) return
    if (fallback !== 'logo') loadedImagesCache.add(resolvedSrc)
    setIsLoaded(true)
  }

  const finalSrc = fallback === 'logo' ? FALLBACK_IMAGE : resolvedSrc

  const isCdn =
    finalSrc.includes('assets.agriguruonline.') ||
    finalSrc.includes('youtube.com') ||
    finalSrc.includes('ytimg.com') ||
    finalSrc.startsWith('http')

  const optimizeCdnImage = optimizeEditorialMedia && isEditorialCdnImage(resolvedSrc)
  const shouldBeUnoptimized = finalSrc === FALLBACK_IMAGE || fallback === 'original' || (unoptimized ?? (isCdn && !optimizeCdnImage))
  const fallbackSizes = sizes || '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw'
  // A lazy fill image can use its rendered width, including when the site is zoomed.
  const imageSizes = fill && !priority && !shouldBeUnoptimized ? `auto, ${fallbackSizes}` : fallbackSizes

  const handleError = () => {
    if (finalSrc === FALLBACK_IMAGE) {
      setIsLoaded(true)
    } else if (!shouldBeUnoptimized) {
      setIsLoaded(false)
      setFallback('original')
    } else {
      setIsLoaded(false)
      setFallback('logo')
    }
  }

  return (
    <div className={`relative overflow-hidden w-full h-full bg-card/40 ${skeletonClassName}`}>
      {/* Skeleton shimmer shown while image is loading */}
      {!isLoaded && (
        <div className="absolute inset-0 bg-muted/40 motion-safe:animate-pulse pointer-events-none z-0" />
      )}
      <Image
        ref={setRef}
        key={`${finalSrc}:${shouldBeUnoptimized}`}
        src={finalSrc}
        alt={alt}
        title={title || alt}
        fill={fill}
        width={fill ? undefined : (width || 400)}
        height={fill ? undefined : (height || 267)}
        sizes={imageSizes}
        fetchPriority={priority ? 'high' : 'auto'}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        unoptimized={shouldBeUnoptimized}
        quality={shouldBeUnoptimized ? undefined : 90}
        onLoad={handleLoad}
        onError={handleError}
        style={{ objectFit: 'cover', ...style }}
        className={className}
      />
    </div>
  )
}
