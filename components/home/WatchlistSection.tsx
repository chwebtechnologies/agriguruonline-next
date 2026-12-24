import React from 'react';
import { getWatchlistProductsAction } from '@/app/actions/watchlist';
import WatchlistSectionClient from './WatchlistSectionClient';

interface WatchlistSectionProps {
  dict?: any;
  lang?: string;
}

export default async function WatchlistSection({ dict, lang = 'en' }: WatchlistSectionProps) {
  const productData = await getWatchlistProductsAction(lang).catch(err => {
    console.error('WatchlistSection failed to fetch initial data:', err);
    return {
      products: [],
      shippingTerms: [],
      userType: null,
      favoriteProducts: null,
      marketedProducts: [],
    };
  });

  return (
    <WatchlistSectionClient 
      key={lang}
      dict={dict} 
      lang={lang} 
      initialProductData={productData} 
    />
  );
}
