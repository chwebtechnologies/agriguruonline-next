'use client';

import React, { Suspense, use, useState, useEffect, useRef } from 'react';
import { useMarketExposure, useMarketOverlay } from '@/components/analytics/useMarketExposure';
import { trackMarketAction } from '@/lib/market-analytics';
import type { FreshInquiryKind } from '@/app/actions/fresh-inquiry';
import dynamic from 'next/dynamic';
import { getWatchlistFreightAction, type getWatchlistProductsAction } from '@/app/actions/watchlist';
import ProductChartsClient from '@/components/product-charts/ProductChartsClient';
import { FreightChartGridSkeleton } from '@/components/freight-chart/FreightChartGridSkeleton';
import { WATCHLIST_SCROLL_KEY, WATCHLIST_SCROLL_EVENT } from '@/lib/watchlist-utils';

const FreshInquiryModal = dynamic(() => import('@/components/inquiries/FreshInquiryModal').then((mod) => mod.FreshInquiryModal), { ssr: false });
const FreightChartClient = dynamic(() => import('@/components/freight-chart/FreightChartClient'), {
  ssr: false,
  loading: () => <FreightChartGridSkeleton />,
});

type FreightData = Awaited<ReturnType<typeof getWatchlistFreightAction>>;

function WatchlistFreight({ data, ...props }: {
  data: Promise<FreightData>;
} & Pick<React.ComponentProps<typeof FreightChartClient>, 'common' | 'lang' | 'onFreshInquiry' | 'productInquiryLabel' | 'isTabActive' | 'onItemCountChange'>) {
  const freight = use(data);
  const [updatedFavorites, setUpdatedFavorites] = useState<FreightData['favoritePorts']>(null);

  async function refreshFreightFavorites() {
    try {
      const { favoritePorts } = await getWatchlistFreightAction(props.lang);
      if (favoritePorts !== null) setUpdatedFavorites(favoritePorts);
    } catch (error) {
      console.error('Failed to refresh freight watchlist:', error);
    }
  }

  return (
    <FreightChartClient
      {...props}
      initialShippingContainers={freight.shippingContainers}
      initialFavorites={updatedFavorites ?? freight.favoritePorts}
      initialUserType={freight.userType}
      onFavoritesChange={refreshFreightFavorites}
      isHomePage
    />
  );
}

interface WatchlistSectionClientProps {
  dict?: any;
  lang?: string;
  initialProductData: Awaited<ReturnType<typeof getWatchlistProductsAction>>;
}

export default function WatchlistSectionClient({ dict, lang = 'en', initialProductData }: WatchlistSectionClientProps) {
  const [activeTab, setActiveTab] = useState<'products' | 'freight'>('products');
  const [freightData, setFreightData] = useState<Promise<FreightData> | null>(null);
  const [productCount, setProductCount] = useState<number | undefined>(() =>
    Array.isArray(initialProductData.favoriteProducts) ? initialProductData.favoriteProducts.length : undefined
  );
  const [freightCount, setFreightCount] = useState<number | undefined>(undefined);
  
  const [freshInquiry, setFreshInquiry] = useState<{
    kind: FreshInquiryKind;
    tab: 'product_price' | 'freight_rate';
  } | null>(null);
  const userType = (initialProductData.userType || '').trim().toLowerCase();
  const productInquiryLabel = userType === 'seller' ? 'Product Offer' : userType === 'buyer' ? 'Product Inquiry' : 'Inquiry / Offer';
  const tabStorageKey = `ag_watchlist_tab_${lang}`;

  useEffect(() => {
    const handleSwitchToProducts = () => {
      setActiveTab('products');
      try {
        sessionStorage.removeItem(tabStorageKey);
      } catch {}
    };

    try {
      if (sessionStorage.getItem(WATCHLIST_SCROLL_KEY) === 'true') {
        handleSwitchToProducts();
      } else {
        setActiveTab(sessionStorage.getItem(tabStorageKey) === 'freight' ? 'freight' : 'products');
      }
    } catch {}

    window.addEventListener(WATCHLIST_SCROLL_EVENT, handleSwitchToProducts);

    return () => {
      window.removeEventListener(WATCHLIST_SCROLL_EVENT, handleSwitchToProducts);
    };
  }, [tabStorageKey]);

  useEffect(() => {
    if (activeTab !== 'freight' || freightData) return;
    const request = getWatchlistFreightAction(lang).catch(() => ({
      shippingContainers: [],
      favoritePorts: null,
      userType: null,
    }));
    setFreightData(request);
  }, [activeTab, lang, freightData]);

  const watchlistRef = useRef<HTMLDivElement>(null);
  const marketTab = activeTab === 'products' ? 'product_price' : 'freight_rate';
  useMarketOverlay(Boolean(freshInquiry));
  useMarketExposure(watchlistRef, {
    surface: 'home_watchlist',
    tab: marketTab,
    kind: 'watchlist_tab',
    watchlistCounts: { productCount, freightCount },
  });

  function selectTab(tab: typeof activeTab) {
    if (tab === activeTab) return;
    trackMarketAction(
      { surface: 'home_watchlist', market_tab: tab === 'products' ? 'product_price' : 'freight_rate' },
      'tab_select', { action_value: marketTab },
    );
    try {
      sessionStorage.setItem(tabStorageKey, tab);
    } catch {}
    setActiveTab(tab);
  }

  function openInquiry(kind: FreshInquiryKind) {
    trackMarketAction({ surface: 'home_watchlist', market_tab: marketTab }, 'inquiry', { action_value: kind });
    setFreshInquiry({ kind, tab: marketTab });
  }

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
            isTabActive={activeTab === 'products'}
            onItemCountChange={setProductCount}
          />
        </div>

        <div 
          className={activeTab === 'freight' ? 'animate-in fade-in zoom-in-95 duration-300 w-full' : 'hidden'} 
          aria-hidden={activeTab !== 'freight'}
        >
          <Suspense fallback={<FreightChartGridSkeleton />}>
            {freightData ? <WatchlistFreight
              data={freightData}
              common={dict?.common || {}}
              lang={lang}
              onFreshInquiry={openInquiry}
              productInquiryLabel={productInquiryLabel}
              isTabActive={activeTab === 'freight'}
              onItemCountChange={setFreightCount}
            /> : <FreightChartGridSkeleton />}
          </Suspense>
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
