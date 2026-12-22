'use client'

import React, { useState, useEffect } from 'react'
import dynamic from 'next/dynamic';
import YouTubeEmbedPlayer from '@/components/ui/YouTubeEmbedPlayer'
import type { GalleryVideo } from '@/lib/video-gallery'

const Lightbox = dynamic(() => import('@/components/ui/VideoLightbox'), { ssr: false });

export function VideoLightboxClient({ slides }: { slides: GalleryVideo[] }) {
  const [lightboxIndex, setLightboxIndex] = useState(-1)

  useEffect(() => {
    const handleOpen = (e: CustomEvent<{ index?: number; slug?: string }>) => {
      if (e.detail?.slug) {
        const index = slides.findIndex((slide) => slide.slug === e.detail.slug);
        if (index >= 0) setLightboxIndex(index);
        return;
      }
      if (typeof e.detail?.index === 'number') {
        setLightboxIndex(e.detail.index);
      }
    }
    window.addEventListener('open-video-lightbox', handleOpen as EventListener)
    return () => window.removeEventListener('open-video-lightbox', handleOpen as EventListener)
  }, [slides])

  // Toggle .video-lightbox-active on <html> and <body> to disable CSS zoom while modal is active.
  // This completely eliminates WebKit cross-origin iframe scaling and cut-off bugs.
  useEffect(() => {
    if (lightboxIndex >= 0) {
      document.documentElement.classList.add('video-lightbox-active')
      document.body.classList.add('video-lightbox-active')
    } else {
      document.documentElement.classList.remove('video-lightbox-active')
      document.body.classList.remove('video-lightbox-active')
    }
    return () => {
      document.documentElement.classList.remove('video-lightbox-active')
      document.body.classList.remove('video-lightbox-active')
    }
  }, [lightboxIndex])

  const activeSlide = slides[lightboxIndex];
  if (!activeSlide) return null;

  return (
    <Lightbox
      open={true}
      close={() => setLightboxIndex(-1)}
      slides={[{ src: activeSlide.thumbnail, alt: activeSlide.title }]}
      index={0}
      carousel={{ finite: true, padding: 0 }}
      controller={{ closeOnBackdropClick: true }}
      portal={{ container: { className: "video-lightbox-portal" } }}
      className="video-lightbox-portal"
      styles={{
        container: {
          backgroundColor: 'rgba(0, 0, 0, 0.95)',
        },
        slide: {
          padding: 0,
          backgroundColor: 'transparent',
        },
      }}
      render={{
        buttonPrev: () => null,
        buttonNext: () => null,
        slide: () => (
          <div className="w-full h-full flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-hidden">
            <div
              className={`relative overflow-hidden shadow-2xl bg-black border border-white/10 ${activeSlide.isShort
                ? 'h-[min(78vh,680px)] w-auto max-w-[92vw] aspect-[9/16] rounded-2xl'
                : 'w-full max-w-5xl aspect-video max-h-[calc(100vh-100px)] rounded-xl sm:rounded-2xl'
              }`}
            >
              {activeSlide.youtubeId ? (
                <YouTubeEmbedPlayer videoId={activeSlide.youtubeId} title={activeSlide.title} mutedAutoplay />
              ) : (
                <video
                  className="absolute inset-0 block w-full h-full object-contain"
                  src={activeSlide.videoUrl}
                  poster={activeSlide.thumbnail}
                  controls
                  autoPlay
                  muted
                  playsInline
                />
              )}
            </div>
          </div>
        ),
        controls: () => (
          <>
            <style>{`
              .video-lightbox-portal.yarl__portal,
              .video-lightbox-portal .yarl__container {
                background-color: rgba(0, 0, 0, 0.95) !important;
                color-scheme: dark !important;
              }
              .video-lightbox-portal .yarl__slide {
                padding: 0 !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                background-color: transparent !important;
              }
              .video-lightbox-portal iframe {
                background-color: #000000 !important;
                color-scheme: dark !important;
              }
              .video-lightbox-portal .yarl__button {
                color: #fff !important;
                filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.8)) !important;
              }
            `}</style>
            <div className="absolute top-2 sm:top-4 left-0 right-0 flex justify-center pointer-events-none z-[1000] pl-4 pr-14 sm:px-16">
              <h3 className="text-white text-xs sm:text-base md:text-lg font-semibold truncate drop-shadow-md max-w-xl text-center px-2">
                {activeSlide?.title}
              </h3>
            </div>
          </>
        ),
      }}
    />
  )
}
