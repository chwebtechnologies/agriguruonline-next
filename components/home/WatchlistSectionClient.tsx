'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useMarketExposure, useMarketOverlay } from '@/components/analytics/useMarketExposure';
import { trackMarketAction } from '@/lib/market-analytics';
import type { FreshInquiryKind } from '@/app/actions/fresh-inquiry';
import { FreshInquiryModal } from '@/components/inquiries/FreshInquiryModal';
import { getWatchlistFreightAction } from '@/app/actions/watchlist';
import ProductChartsClient from '@/components/product-charts/ProductChartsClient';
import FreightChartClient from '@/components/freight-chart/FreightChartClient';
import { FreightChartGridSkeleton } from '@/components/freight-chart/FreightChartGridSkeleton';
import { WATCHLIST_SCROLL_KEY, WATCHLIST_SCROLL_EVENT, WATCHLIST_REFRESH_EVENT } from '@/lib/watchlist-utils';

interface WatchlistSectionClientProps {
  dict?: any;
  lang?: string;
  initialProductData: any;
}

export default function WatchlistSectionClient({ dict, lang = 'en', initialProductData }: WatchlistSectionClientProps) {
  const [activeTab, setActiveTab] = useState<'products' | 'freight'>('products');
  
  const [freshInquiry, setFreshInquiry] = useState<{
    kind: FreshInquiryKind;
    tab: 'product_price' | 'freight_rate';
  } | null>(null);
  const userType = (initialProductData.userType || '').trim().toLowerCase();
  const productInquiryLabel = userType === 'seller' ? 'Product Offer' : userType === 'buyer' ? 'Product Inquiry' : 'Inquiry / Offer';

  const [freightData, setFreightData] = useState<any>(null);
  const [isFreightLoading, setIsFreightLoading] = useState(false);

  useEffect(() => {
    const handleSwitchToProducts = () => {
      setActiveTab('products');
    };

    if (typeof window !== 'undefined') {
      try {
        if (
          window.location.hash === '#market-watchlist' || 
          sessionStorage.getItem(WATCHLIST_SCROLL_KEY) === 'true'
        ) {
          setActiveTab('products');
        }
      } catch {}
    }

    window.addEventListener(WATCHLIST_SCROLL_EVENT, handleSwitchToProducts);
    window.addEventListener(WATCHLIST_REFRESH_EVENT, handleSwitchToProducts);
    window.addEventListener('hashchange', handleSwitchToProducts);

    return () => {
      window.removeEventListener(WATCHLIST_SCROLL_EVENT, handleSwitchToProducts);
      window.removeEventListener(WATCHLIST_REFRESH_EVENT, handleSwitchToProducts);
      window.removeEventListener('hashchange', handleSwitchToProducts);
    };
  }, []);

  const watchlistRef = useRef<HTMLDivElement>(null);
  const marketTab = activeTab === 'products' ? 'product_price' : 'freight_rate';
  useMarketOverlay(Boolean(freshInquiry));
  useMarketExposure(watchlistRef, { surface: 'home_watchlist', tab: marketTab, kind: 'watchlist_tab' });

  function selectTab(tab: typeof activeTab) {
    if (tab === activeTab) return;
    trackMarketAction(
      { surface: 'home_watchlist', market_tab: tab === 'products' ? 'product_price' : 'freight_rate' },
      'tab_select', { action_value: marketTab },
    );
    setActiveTab(tab);
  }

  function openInquiry(kind: FreshInquiryKind) {
    trackMarketAction({ surface: 'home_watchlist', market_tab: marketTab }, 'inquiry', { action_value: kind });
    setFreshInquiry({ kind, tab: marketTab });
  }

  // Proactively fetch freight data on initial mount or when switching to freight tab
  useEffect(() => {
    let mounted = true;
    if (!freightData) {
      if (activeTab === 'freight') {
        setIsFreightLoading(true);
      }
      getWatchlistFreightAction(lang).then(data => {
        if (mounted) {
          setFreightData(data);
          setIsFreightLoading(false);
        }
      }).catch(() => {
        if (mounted) setIsFreightLoading(false);
      });
    }
    return () => { mounted = false; };
  }, [activeTab, lang, freightData]);

  return (
    <div ref={watchlistRef} className="mt-5 relative w-full">
      {/* Tabs */}
      <div className="flex w-full items-center gap-2 sm:gap-4 mb-2 md:mb-6">
        <button
          onClick={() => selectTab('products')}
          className={`flex-1 py-3 sm:py-4 px-4 rounded-xl text-sm sm:text-base font-bold transition-all duration-300 ${
            activeTab === 'products'
              ? 'bg-primary text-white shadow-md'
              : 'bg-card border border-border text-muted-foreground hover:bg-muted/80 hover:text-foreground'
          }`}
        >
          <i className="fa-solid fa-chart-line mr-2"></i>
          {dict?.home?.watchlist_tab_products || 'Products Price'}
        </button>
        <button
          onClick={() => selectTab('freight')}
          className={`flex-1 py-3 sm:py-4 px-4 rounded-xl text-sm sm:text-base font-bold transition-all duration-300 ${
            activeTab === 'freight'
              ? 'bg-primary text-white shadow-md'
              : 'bg-card border border-border text-muted-foreground hover:bg-muted/80 hover:text-foreground'
          }`}
        >
          <i className="fa-solid fa-ship mr-2"></i>
          {dict?.home?.watchlist_tab_freight || 'Freight Rate'}
        </button>
      </div>

      {/* Tab Content - Keep both mounted in DOM to preserve added favorites and local states across tab switches */}
      <div className="w-full flex flex-col">
        <div 
          className={activeTab === 'products' ? 'animate-in fade-in zoom-in-95 duration-300 w-full' : 'hidden'} 
          aria-hidden={activeTab !== 'products'}
        >
          <ProductChartsClient 
            common={dict?.common || {}}
            initialProducts={initialProductData.products}
            initialShippingTerms={initialProductData.shippingTerms}
            initialFavorites={initialProductData.favoriteProducts}
            initialUserType={initialProductData.userType}
            initialMarketedProducts={initialProductData.marketedProducts}
            lang={lang}
            isHomePage={true}
            onFreshInquiry={openInquiry}
            productInquiryLabel={productInquiryLabel}
          />
        </div>

        <div 
          className={activeTab === 'freight' ? 'animate-in fade-in zoom-in-95 duration-300 w-full' : 'hidden'} 
          aria-hidden={activeTab !== 'freight'}
        >
          {isFreightLoading && !freightData ? (
            <div className="w-full">
              <FreightChartGridSkeleton />
            </div>
          ) : freightData ? (
            <FreightChartClient
              common={dict?.common || {}}
              initialShippingContainers={freightData.shippingContainers}
              initialFavorites={freightData.favoritePorts}
              initialUserType={freightData.userType}
              lang={lang}
              isHomePage={true}
              onFreshInquiry={openInquiry}
              productInquiryLabel={productInquiryLabel}
            />
          ) : (
            <div className="w-full">
              <FreightChartGridSkeleton />
            </div>
          )}
        </div>
      </div>
      {freshInquiry && (
        <FreshInquiryModal
          key={freshInquiry.kind}
          kind={freshInquiry.kind}
          onSubmitResult={(outcome) => trackMarketAction(
            { surface: 'home_watchlist', market_tab: freshInquiry.tab },
            'inquiry_result', { action_value: freshInquiry.kind, outcome },
          )}
          lang={lang}
          isSeller={userType === 'seller'}
          onClose={() => setFreshInquiry(null)}
        />
      )}
    </div>
  );
}
