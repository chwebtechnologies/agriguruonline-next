'use client'

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import Link, { notifyNavigationStart } from '@/components/ui/FastLink';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  baseUrl: string;
}

export function Pagination({ currentPage, totalPages, baseUrl }: PaginationProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (totalPages <= 1) return null;

  // Calculate page range to show (max 5 pages)
  let startPage = Math.max(1, currentPage - 2);
  const endPage = Math.min(totalPages, startPage + 4);

  if (endPage - startPage < 4) {
    startPage = Math.max(1, endPage - 4);
  }

  const pages = Array.from({ length: endPage - startPage + 1 }, (_, i) => startPage + i);
  const pageHref = (page: number) => page === 1 ? baseUrl : `${baseUrl}?page=${page}`;

  const navigateTo = (e: React.MouseEvent<HTMLAnchorElement>, pageNumber: number) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (isPending || pageNumber === currentPage) return;
    const href = pageHref(pageNumber);
    if (!notifyNavigationStart(href)) return;
    // Scroll instantly to top so user is not stuck at the bottom during page switch
    window.scrollTo({ top: 0, behavior: 'instant' });
    startTransition(() => {
      router.push(href, { scroll: false });
    });
  };

  const baseClassName = "flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-xl border border-border bg-card text-foreground transition-colors duration-200 shadow-2xs cursor-pointer";
  const hoverClassName = "hover:bg-brand-blue hover:text-white hover:border-brand-blue";
  const disabledClassName = isPending ? "opacity-50 pointer-events-none" : "";

  return (
    <nav aria-label="Pagination" data-analytics-section="pagination" className="flex justify-center items-center space-x-1 sm:space-x-2 mt-8">
      {/* Previous Button */}
      {currentPage > 1 ? (
        <Link
          href={pageHref(currentPage - 1)}
          onClick={(e) => navigateTo(e, currentPage - 1)}
          className={`${baseClassName} ${hoverClassName} ${disabledClassName}`}
          aria-label="Previous page"
          data-analytics-action="previous_listing_page"
          data-analytics-destination-page={currentPage - 1}
        >
          <i className="fa-solid fa-chevron-left text-xs sm:text-sm"></i>
        </Link>
      ) : (
        <span className="flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-xl border border-border bg-card/50 text-foreground/30 cursor-not-allowed">
          <i className="fa-solid fa-chevron-left text-xs sm:text-sm"></i>
        </span>
      )}

      {/* Page Numbers */}
      {startPage > 1 && (
        <>
          <Link
            href={pageHref(1)}
            onClick={(e) => navigateTo(e, 1)}
            aria-label="Go to page 1"
            data-analytics-action="select_listing_page"
            data-analytics-destination-page={1}
            className={`hidden sm:flex items-center justify-center w-10 h-10 rounded-xl border border-border bg-card text-foreground font-bold shadow-2xs cursor-pointer ${hoverClassName} ${disabledClassName}`}
          >
            1
          </Link>
          {startPage > 2 && <span className="hidden sm:flex items-center justify-center w-10 h-10 text-foreground/50 font-bold">...</span>}
        </>
      )}

      {pages.map((page) => (
        <Link
          key={page}
          href={pageHref(page)}
          onClick={(e) => navigateTo(e, page)}
          aria-label={`Go to page ${page}`}
          data-analytics-action="select_listing_page"
          data-analytics-destination-page={page}
          className={`flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-xl border transition-colors duration-200 font-bold text-sm shadow-2xs cursor-pointer ${disabledClassName} ${
            currentPage === page
              ? 'bg-brand-blue text-white border-brand-blue shadow-sm pointer-events-none'
              : 'border-border bg-card text-foreground hover:bg-brand-blue hover:bg-opacity-10 hover:border-brand-blue hover:border-opacity-50'
          }`}
          aria-current={currentPage === page ? 'page' : undefined}
        >
          {page}
        </Link>
      ))}

      {endPage < totalPages && (
        <>
          {endPage < totalPages - 1 && <span className="hidden sm:flex items-center justify-center w-10 h-10 text-foreground/50 font-bold">...</span>}
          <Link
            href={pageHref(totalPages)}
            onClick={(e) => navigateTo(e, totalPages)}
            aria-label={`Go to page ${totalPages}`}
            data-analytics-action="select_listing_page"
            data-analytics-destination-page={totalPages}
            className={`hidden sm:flex items-center justify-center w-10 h-10 rounded-xl border border-border bg-card text-foreground font-bold shadow-2xs cursor-pointer ${hoverClassName} ${disabledClassName}`}
          >
            {totalPages}
          </Link>
        </>
      )}

      {/* Next Button */}
      {currentPage < totalPages ? (
        <Link
          href={pageHref(currentPage + 1)}
          onClick={(e) => navigateTo(e, currentPage + 1)}
          className={`${baseClassName} ${hoverClassName} ${disabledClassName}`}
          aria-label="Next page"
          data-analytics-action="next_listing_page"
          data-analytics-destination-page={currentPage + 1}
        >
          <i className="fa-solid fa-chevron-right text-xs sm:text-sm"></i>
        </Link>
      ) : (
        <span className="flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-xl border border-border bg-card/50 text-foreground/30 cursor-not-allowed">
          <i className="fa-solid fa-chevron-right text-xs sm:text-sm"></i>
        </span>
      )}
    </nav>
  );
}
