'use client';

import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import dynamic from 'next/dynamic';
import {
  downloadDocPdfAction,
  type DownloadDocPdfActionParams,
} from '@/app/actions/smart-docs';
import { getPdfFilename, loadPdfBlob } from '@/lib/api/smart-docs.service';
import { useScrollLock } from '@/lib/scroll-lock';

const PdfPages = dynamic(() => import('@/components/ui/PdfPages'), {
  ssr: false,
});

export interface DocPrintPreviewModalProps extends Omit<DownloadDocPdfActionParams, 'id'> {
  isOpen: boolean;
  onClose: () => void;
  docId: string;
  docNumber?: string;
  dict?: any;
}

interface PreviewPdf {
  file: Blob;
  url: string;
  filename: string;
}

function DocPreviewSkeleton() {
  return (
    <>
      <span role="status" className="sr-only">Preparing PDF preview…</span>
      <div aria-hidden="true" className="aspect-[210/297] w-full border border-border bg-card p-[6%] shadow-sm">
        <div className="space-y-6 motion-safe:animate-pulse sm:space-y-9">
          <div className="flex items-center justify-between gap-4 border-b border-border pb-4 sm:pb-6">
            <div className="w-1/2 space-y-2.5">
              <div className="h-4 w-4/5 rounded bg-border sm:h-5" />
              <div className="h-2 w-3/5 rounded bg-muted" />
            </div>
            <div className="h-6 w-[18%] rounded bg-muted sm:h-8" />
          </div>
          <div className="grid grid-cols-2 gap-6">
            {[0, 1].map((column) => (
              <div key={column} className="space-y-2.5">
                <div className="h-2.5 w-2/5 rounded bg-border" />
                <div className="h-2 w-5/6 rounded bg-muted" />
                <div className="h-2 w-2/3 rounded bg-muted" />
              </div>
            ))}
          </div>
          <div className="overflow-hidden rounded-md border border-border">
            <div className="h-7 bg-muted sm:h-10" />
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex justify-between gap-4 border-t border-border px-3 py-3 sm:px-4 sm:py-4">
                <div className="h-2 w-2/5 rounded bg-muted" />
                <div className="h-2 w-1/6 rounded bg-muted" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

function OpenDocPrintPreview({
  request,
  fallbackFilename,
  title,
  onClose,
}: {
  request: string;
  fallbackFilename: string;
  title: string;
  onClose: () => void;
}) {
  const [pdf, setPdf] = useState<PreviewPdf | null>(null);
  const [isPreviewReady, setIsPreviewReady] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const handlePreviewReady = useCallback(() => setIsPreviewReady(true), []);
  const handleRenderError = useCallback(() => setError('Unable to display the PDF in the preview.'), []);

  useScrollLock(true);

  useEffect(() => {
    const controller = new AbortController();
    let url: string | undefined;

    async function fetchPdf() {
      try {
        const params: DownloadDocPdfActionParams = JSON.parse(request);
        const result = await downloadDocPdfAction(params);
        if (controller.signal.aborted) return;
        if (!result.success) throw new Error(result.message || result.error || 'Unable to load the PDF.');

        const file = await loadPdfBlob(result, controller.signal);
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(file);
        setPdf({ file, url, filename: getPdfFilename(result, fallbackFilename) });
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(error instanceof Error ? error.message : 'Unable to load the PDF.');
        }
      }
    }

    queueMicrotask(() => {
      if (!controller.signal.aborted) void fetchPdf();
    });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [request, fallbackFilename, attempt]);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  function retry() {
    setPdf(null);
    setIsPreviewReady(false);
    setError('');
    setAttempt((value) => value + 1);
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-preview-modal-title"
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-2 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex h-[90%] w-full max-w-[850px] flex-col overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2.5">
          <h2 id="doc-preview-modal-title" className="text-sm font-semibold">{title}</h2>
          <div className="flex items-center gap-2">
            {pdf && (
              <>
                <a
                  href={pdf.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open PDF to print"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold hover:bg-muted"
                >
                  <i aria-hidden="true" className="fa-solid fa-print" />
                  <span>Open PDF to print</span>
                </a>
                <a
                  href={pdf.url}
                  download={pdf.filename}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <i aria-hidden="true" className="fa-solid fa-download" />
                  <span>Download PDF</span>
                </a>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close print preview"
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg hover:bg-muted"
            >
              <i aria-hidden="true" className="fa-solid fa-xmark" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-auto overscroll-contain bg-muted p-2 [scrollbar-gutter:stable] sm:p-4">
          {error ? (
            <div className="mx-auto max-w-md rounded-xl border border-border bg-card p-5 text-center text-sm">
              <p role="alert">{error}</p>
              <button
                type="button"
                onClick={retry}
                className="mt-3 cursor-pointer rounded-lg border border-border px-3 py-1.5 font-semibold hover:bg-muted"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className={`relative mx-auto w-full max-w-[800px] ${isPreviewReady ? '' : 'overflow-hidden'}`}>
              {!isPreviewReady && <DocPreviewSkeleton />}
              {pdf && (
                <div className={isPreviewReady ? undefined : 'invisible absolute inset-x-0 top-0'}>
                  <PdfPages file={pdf.file} onReady={handlePreviewReady} onError={handleRenderError} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function DocPrintPreviewModal({
  isOpen,
  onClose,
  docId,
  docNumber,
  dict,
  prefix = 'confirmation',
  ...pdfParams
}: DocPrintPreviewModalProps) {
  if (!isOpen || typeof document === 'undefined') return null;

  const request = JSON.stringify({ ...pdfParams, prefix, id: docId } satisfies DownloadDocPdfActionParams);
  const title =
    dict?.smart_docs?.[`${prefix}_form`]?.print_preview ||
    dict?.smart_docs?.confirmation_form?.print_preview ||
    'Print Preview';

  return (
    <OpenDocPrintPreview
      key={request}
      request={request}
      fallbackFilename={`${prefix.replace(/_/g, '-')}-${docNumber || docId}.pdf`}
      title={title}
      onClose={onClose}
    />
  );
}
