'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import PdfPages from '@/components/ui/PdfPages'
import { useScrollLock } from '@/lib/scroll-lock'

interface ReportReaderModalProps {
  fileUrl: string
  title: string
  downloadLabel: string
  onClose: () => void
}

export default function ReportReaderModal({ fileUrl, title, downloadLabel, onClose }: ReportReaderModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const pdfUrl = `/api/proxy-pdf?url=${encodeURIComponent(fileUrl)}`

  useScrollLock(true)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const updateScale = () => {
      // The site scales the root on mobile and large monitors. Size the dialog against the viewport.
      const pageZoom = Number.parseFloat(getComputedStyle(document.documentElement).zoom) || 1
      dialog.style.zoom = String(1 / pageZoom)
    }

    updateScale()
    dialog.showModal()
    window.addEventListener('resize', updateScale)
    return () => {
      window.removeEventListener('resize', updateScale)
      dialog.close()
    }
  }, [])

  const handleReady = useCallback(() => setStatus('ready'), [])
  const handleError = useCallback(() => setStatus('error'), [])

  function retry() {
    setStatus('loading')
    setAttempt((value) => value + 1)
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className="fixed inset-0 m-auto h-[calc(100dvh-1rem)] max-h-[100rem] w-[calc(100%-1rem)] max-w-6xl overflow-visible bg-transparent text-foreground backdrop:bg-black/75 backdrop:backdrop-blur-sm sm:h-[90dvh] sm:w-[calc(100%-3rem)] 2xl:max-w-7xl"
    >
      <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-2.5 sm:gap-4 sm:px-5">
          <h2 id={titleId} title={title} className="min-w-0 truncate text-sm font-semibold sm:text-base">
            {title}
          </h2>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <a
              href={fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open PDF directly"
              title="Open PDF directly"
              className="inline-flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-lg border border-border px-2.5 text-sm font-semibold hover:bg-muted"
            >
              <i aria-hidden="true" className="fa-solid fa-arrow-up-right-from-square" />
              <span className="hidden sm:inline">Open PDF</span>
            </a>
            <a
              href={pdfUrl}
              download={`${title}.pdf`}
              aria-label={downloadLabel}
              title={downloadLabel}
              className="inline-flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-lg bg-primary px-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <i aria-hidden="true" className="fa-solid fa-download" />
              <span className="hidden sm:inline">{downloadLabel}</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close report preview"
              className="grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-muted"
            >
              <i aria-hidden="true" className="fa-solid fa-xmark text-lg" />
            </button>
          </div>
        </header>

        <div className="relative min-h-0 flex-1 bg-muted">
          {status === 'loading' && (
            <div role="status" className="absolute inset-0 z-10 grid place-content-center justify-items-center gap-3 bg-muted text-sm font-medium">
              <i aria-hidden="true" className="fa-solid fa-circle-notch text-xl text-primary motion-safe:animate-spin" />
              <span>Loading report…</span>
            </div>
          )}

          <div ref={scrollContainerRef} aria-busy={status === 'loading'} className="h-full overflow-auto overscroll-contain p-2 sm:p-5">
            {status === 'error' ? (
              <div className="mx-auto mt-4 max-w-md rounded-xl border border-border bg-card p-5 text-center text-sm">
                <p role="alert">Unable to load the PDF preview.</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={retry}
                    className="cursor-pointer rounded-lg bg-primary px-3 py-2 font-semibold text-primary-foreground hover:bg-primary/90"
                  >
                    Retry
                  </button>
                  <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-border px-3 py-2 font-semibold hover:bg-muted">
                    Open PDF directly
                  </a>
                </div>
              </div>
            ) : (
              <div className="mx-auto w-full max-w-[54rem] 2xl:max-w-5xl">
                <PdfPages key={attempt} file={pdfUrl} onReady={handleReady} onError={handleError} scrollContainerRef={scrollContainerRef} />
              </div>
            )}
          </div>
        </div>
      </div>
    </dialog>
  )
}
