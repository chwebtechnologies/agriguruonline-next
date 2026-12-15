'use client';

import React, { useState, useEffect, useEffectEvent } from 'react';
import { createPortal } from 'react-dom';
import { useMarketOverlay } from '@/components/analytics/useMarketExposure';
import { catalogId, trackMarketAction, type MarketContext } from '@/lib/market-analytics';
import { useScrollLock } from '@/lib/scroll-lock';
import dynamic from 'next/dynamic';

const MobileCommodityChart = dynamic(() => import('@/components/product-charts/MobileCommodityChart'), {
  ssr: false,
  loading: () => <div className="m-auto size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-busy="true" />,
});

export interface ChartBottomSheetItem {
  id: number | string;
  productId?: number | string;
  favoriteProductId?: number | string;
  category?: string;
  country?: string;
  countryFlag?: string;
  product: string;
  shipBy?: string;
  term?: string;
  pol?: string;
  polFlag?: string;
  pod?: string;
  podFlag?: string;
  price: string | number;
  change: string | number;
  chartStatus?: boolean;
  alertPrice?: string | number;
  alertId?: string | number;
  predictId?: string | number;
}

interface ChartBottomSheetContainerProps {
  activeItem: ChartBottomSheetItem | null;
  analyticsMarket?: MarketContext;
  onClose: () => void;
  userType?: string | null;
  defaultFullScreen?: boolean;
  lang?: string;
  swipeText?: string;
  initialTab?: string;
  initialExpandedPredictId?: string;
  onFreightInquiry?: (item: ChartBottomSheetItem) => void;
}

export function ChartBottomSheetContainer({
  activeItem,
  analyticsMarket,
  onClose,
  userType = null,
  defaultFullScreen = true,
  lang = 'en',
  swipeText = 'Swipe up for Details',
  initialTab,
  initialExpandedPredictId,
  onFreightInquiry
}: ChartBottomSheetContainerProps) {
  // Lock document body scroll while modal is open
  useScrollLock(Boolean(activeItem));
  useMarketOverlay(Boolean(activeItem));

  function closeChart(method: 'escape' | 'close') {
    if (analyticsMarket) {
      trackMarketAction(analyticsMarket, 'chart_close', {
        action_value: method, chart_mode: 'overlay', product_id: catalogId(activeItem?.productId),
      });
    }
    onClose();
  }
  const closeOnEscape = useEffectEvent(() => {
    if (activeItem) closeChart('escape');
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeOnEscape();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!activeItem || !mounted) return null;

  const content = (
    <div className="fixed inset-0 z-[500] flex flex-col items-center justify-center pointer-events-auto select-none bg-background lg:bg-black/55 lg:p-4 xl:p-8 overscroll-contain">
      <div
        className="relative z-10 w-full h-full lg:h-[92vh] lg:max-h-[880px] lg:max-w-6xl xl:max-w-7xl bg-background lg:rounded-2xl xl:rounded-3xl lg:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7)] lg:border lg:border-border flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <MobileCommodityChart
          key={`${activeItem.id}-${initialTab || 'Overview'}`}
          item={activeItem}
          analyticsMarket={analyticsMarket}
          analyticsMode="overlay"
          isFullScreen={true}
          onClose={() => closeChart('close')}
          userType={userType}
          lang={lang}
          initialTab={initialTab}
          initialExpandedPredictId={initialExpandedPredictId}
          onFreightInquiry={onFreightInquiry}
        />
      </div>
    </div>
  );

  return createPortal(content, document.body);
}

export default ChartBottomSheetContainer;

