'use client';

import React from 'react';

interface SmartDocsFooterProps {
  dict?: any;
  downloadPromo: React.ReactNode;
}

export function SmartDocsFooter({ dict, downloadPromo }: SmartDocsFooterProps) {
  const currentYear = new Date().getFullYear();

  return (
    <footer 
      id="smart-docs-footer"
      className="fixed bottom-0 left-0 right-0 z-[60] w-full bg-card border-t border-border text-foreground transition-colors duration-200 shadow-xs transform-gpu"
      style={{ 
        paddingLeft: 'var(--ag-container-px, 1rem)', 
        paddingRight: 'var(--ag-container-px, 1rem)',
        transform: 'translate3d(0, 0, 0)',
        backfaceVisibility: 'hidden'
      }}
    >
      <div className="mx-auto max-w-7xl h-11 sm:h-12 flex flex-row items-center justify-between gap-2.5 sm:gap-4 select-none">
        {/* Left Side: Copyright Notice */}
        <div className="text-xs sm:text-sm text-muted-foreground font-medium truncate min-w-0">
          <span>© {currentYear} AgriGuru Online. {dict?.smart_docs?.all_rights_reserved || dict?.footer?.rights_reserved || 'All rights reserved.'}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <details>
            <summary
              aria-label={dict?.footer?.download_today || 'Download AgriGuru Online'}
              className="flex h-9 min-w-9 cursor-pointer list-none items-center justify-center gap-1.5 rounded-full px-2 text-sm font-semibold text-brand-blue hover:bg-muted focus-visible:outline-2 focus-visible:outline-brand-blue dark:text-sky-300 [&::-webkit-details-marker]:hidden"
            >
              <i className="fa-solid fa-mobile-screen-button" aria-hidden="true" />
              <span className="hidden sm:inline">{dict?.header?.download_app || 'Download App'}</span>
            </summary>
            <div className="absolute inset-x-0 bottom-full max-h-[calc(100dvh-8rem)] overflow-y-auto border-t border-border bg-background shadow-lg">
              {downloadPromo}
            </div>
          </details>
          <a
            href="https://wa.me/918980131000?text=Hello%20AgriGuru%20Team%2C%20I%20need%20assistance%20with%20Smart%20Docs."
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Help & Support"
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs sm:text-sm font-semibold transition-all hover:scale-105 active:scale-95 shadow-2xs group focus:outline-none focus:ring-2 focus:ring-emerald-500/30 whitespace-nowrap shrink-0"
          >
            <i className="fa-brands fa-whatsapp text-emerald-500 text-sm sm:text-base transition-transform group-hover:scale-110"></i>
            <span>{dict?.smart_docs?.help_support || dict?.common?.help_support || 'Help & Support'}</span>
          </a>
        </div>
      </div>
    </footer>
  );
}

export default SmartDocsFooter;
