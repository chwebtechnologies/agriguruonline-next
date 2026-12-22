'use client'

import { useCallback, useState } from 'react'
import PdfPages from '@/components/ui/PdfPages'
import ReportAccessAnalytics from './ReportAccessAnalytics'

interface ReportReaderProps {
  fileHref: string
  title: string
  downloadLabel: string
  labels: {
    open_pdf: string
    loading: string
    load_error: string
    retry: string
  }
}

export default function ReportReader({ fileHref, title, downloadLabel, labels }: ReportReaderProps) {
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const handleReady = useCallback(() => setStatus('ready'), [])
  const handleError = useCallback(() => setStatus('error'), [])

  return (
    <section aria-label={title} className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
      <ReportAccessAnalytics status={status} />
      <div className="flex flex-wrap justify-end gap-2 border-b border-border px-3 py-2.5 sm:px-5">
        <a href={fileHref} target="_blank" rel="noopener noreferrer" data-analytics-action="open_report_file" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold hover:bg-muted">
          <i aria-hidden="true" className="fa-solid fa-arrow-up-right-from-square" />
          {labels.open_pdf}
        </a>
        <a href={fileHref} download={`${title}.pdf`} data-analytics-action="download_report_file" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          <i aria-hidden="true" className="fa-solid fa-download" />
          {downloadLabel}
        </a>
      </div>

      <div className="bg-muted p-1.5 sm:p-5" aria-busy={status === 'loading'}>
        {status === 'loading' && (
          <div role="status" className="flex min-h-44 items-center justify-center gap-3 text-sm font-medium">
            <i aria-hidden="true" className="fa-solid fa-circle-notch text-lg text-primary motion-safe:animate-spin" />
            {labels.loading}
          </div>
        )}

        {status === 'error' ? (
          <div className="mx-auto my-4 max-w-md rounded-xl border border-border bg-card p-5 text-center text-sm">
            <p role="alert">{labels.load_error}</p>
            <button
              type="button"
              onClick={() => {
                setStatus('loading')
                setAttempt((value) => value + 1)
              }}
              className="mt-4 min-h-11 cursor-pointer rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground hover:bg-primary/90"
            >
              {labels.retry}
            </button>
          </div>
        ) : (
          <div className="mx-auto w-full max-w-4xl">
            <PdfPages key={attempt} file={fileHref} onReady={handleReady} onError={handleError} lazy />
          </div>
        )}
      </div>
    </section>
  )
}
