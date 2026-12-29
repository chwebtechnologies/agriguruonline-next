import React from 'react';

export default function MyContractsLoading() {
  return (
    <div className="bg-background text-foreground min-h-[60vh] transition-theme">
      <div className="w-full pad-for-badges">
        <div className="max-w-7xl mx-auto pt-3 pb-5">
          {/* Header Skeleton */}
          <div className="py-1 sm:py-1.5 flex items-center justify-between w-full mb-1 sm:mb-1.5 border-b border-border/40">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-muted animate-pulse" />
              <div className="w-20 h-6 bg-muted rounded-md animate-pulse hidden sm:block" />
            </div>
            <div className="w-40 h-7 bg-muted rounded-md animate-pulse" />
            <div className="w-8 sm:w-9" />
          </div>

          {/* Centered Empty State Card Skeleton */}
          <div className="flex items-center justify-center min-h-[58vh] py-10 px-4">
            <div className="w-full max-w-lg bg-card border border-border rounded-2xl p-8 sm:p-10 flex flex-col items-center">
              <div className="w-16 h-16 sm:w-18 sm:h-18 rounded-full bg-muted animate-pulse mb-5" />
              <div className="h-7 w-72 max-w-full bg-muted rounded-md animate-pulse mb-2.5" />
              <div className="h-4 w-full max-w-md bg-muted/70 rounded animate-pulse mb-2" />
              <div className="h-4 w-4/5 max-w-sm bg-muted/60 rounded animate-pulse mb-7" />
              <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                <div className="h-10 w-full sm:w-40 bg-muted rounded-xl animate-pulse" />
                <div className="h-10 w-full sm:w-36 bg-muted/70 rounded-xl animate-pulse" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
