'use client';

import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import type { RenderTask } from 'pdfjs-dist/types/src/display/api';

const pdfModuleUrl = new URL('pdfjs-dist/build/pdf.mjs', import.meta.url).href;
const pdfWorkerUrl = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;

interface DocPdfPagesProps {
  file: Blob;
  onReady: () => void;
  onError: () => void;
}

interface DocPdfPageProps {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  width: number;
  onReady?: () => void;
  onError: () => void;
}

function DocPdfPage({ pdf, pageNumber, width, onReady, onError }: DocPdfPageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    let renderTask: RenderTask | undefined;

    async function drawPage(canvas: HTMLCanvasElement) {
      const page = await pdf.getPage(pageNumber);
      if (cancelled) return;

      const originalViewport = page.getViewport({ scale: 1 });
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: width * pixelRatio / originalViewport.width });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      renderTask = page.render({ canvas, viewport });
      await renderTask.promise;
      if (!cancelled) onReady?.();
    }

    void drawPage(canvas).catch(() => {
      if (!cancelled) onError();
    });

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdf, pageNumber, width, onReady, onError]);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={`PDF page ${pageNumber}`}
      className="mb-3 block h-auto w-full bg-white shadow-sm"
    />
  );
}

export default function DocPdfPages({ file, onReady, onError }: DocPdfPagesProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let task: PDFDocumentLoadingTask | undefined;

    async function openPdf() {
      // Load PDF.js as a native ES module so its bundled runtime runs in its own scope.
      const pdfjs: typeof import('pdfjs-dist') = await import(/* webpackIgnore: true */ pdfModuleUrl);
      const data = new Uint8Array(await file.arrayBuffer());
      if (cancelled) return;

      pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      task = pdfjs.getDocument({ data });
      const document = await task.promise;
      if (!cancelled) setPdf(document);
    }

    void openPdf().catch(() => {
      if (!cancelled) onError();
    });

    return () => {
      cancelled = true;
      if (task) void task.destroy().catch(() => {});
    };
  }, [file, onError]);

  return (
    <div ref={containerRef} className="w-full">
      {pdf && width > 0 && Array.from({ length: pdf.numPages }, (_, index) => (
        <DocPdfPage
          key={index + 1}
          pdf={pdf}
          pageNumber={index + 1}
          width={width}
          onReady={index === 0 ? onReady : undefined}
          onError={onError}
        />
      ))}
    </div>
  );
}
