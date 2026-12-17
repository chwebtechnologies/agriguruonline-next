'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import type { RenderTask } from 'pdfjs-dist/types/src/display/api';

const pdfModuleUrl = new URL('pdfjs-dist/build/pdf.mjs', import.meta.url).href;
const pdfWorkerUrl = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;

interface PdfPagesProps {
  file: Blob | string;
  onReady: () => void;
  onError: () => void;
  scrollContainerRef?: RefObject<HTMLDivElement | null>;
  lazy?: boolean;
}

interface PdfPageProps {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  width: number;
  onReady?: () => void;
  onError: () => void;
  scrollContainerRef?: RefObject<HTMLDivElement | null>;
  lazy?: boolean;
}

function PdfPage({ pdf, pageNumber, width, onReady, onError, scrollContainerRef, lazy }: PdfPageProps) {
  const pageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [nearViewport, setNearViewport] = useState(false);
  const [aspectRatio, setAspectRatio] = useState('210 / 297');
  const shouldRender = (!scrollContainerRef && !lazy) || nearViewport;

  useEffect(() => {
    const page = pageRef.current;
    if ((!scrollContainerRef && !lazy) || !page) return;

    const observer = new IntersectionObserver(([entry]) => {
      setNearViewport(entry.isIntersecting);
    }, { root: scrollContainerRef?.current, rootMargin: '500px 0px' });
    observer.observe(page);
    return () => observer.disconnect();
  }, [lazy, scrollContainerRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    let renderTask: RenderTask | undefined;

    async function drawPage(canvas: HTMLCanvasElement) {
      const page = await pdf.getPage(pageNumber);
      if (cancelled) return;

      const originalViewport = page.getViewport({ scale: 1 });
      setAspectRatio(`${originalViewport.width} / ${originalViewport.height}`);
      const scale = Math.min(
        width * Math.min(window.devicePixelRatio || 1, 2) / originalViewport.width,
        4096 / Math.max(originalViewport.width, originalViewport.height),
        Math.sqrt(6_000_000 / (originalViewport.width * originalViewport.height)),
      );
      const viewport = page.getViewport({ scale });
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
  }, [pdf, pageNumber, width, onReady, onError, shouldRender]);

  return (
    <div ref={pageRef} style={{ aspectRatio }} className="mb-3 w-full bg-white shadow-sm">
      {shouldRender && (
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`PDF page ${pageNumber}`}
          className="block size-full"
        />
      )}
    </div>
  );
}

export default function PdfPages({ file, onReady, onError, scrollContainerRef, lazy }: PdfPagesProps) {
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
      const source = typeof file === 'string' ? file : { data: new Uint8Array(await file.arrayBuffer()) };
      if (cancelled) return;

      pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      task = pdfjs.getDocument(source);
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
        <PdfPage
          key={index + 1}
          pdf={pdf}
          pageNumber={index + 1}
          width={width}
          onReady={index === 0 ? onReady : undefined}
          onError={onError}
          scrollContainerRef={index === 0 ? undefined : scrollContainerRef}
          lazy={index > 0 && lazy}
        />
      ))}
    </div>
  );
}
