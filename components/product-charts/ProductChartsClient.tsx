'use client';

import { trackAddProductGate, useAddProductAnalytics } from '@/components/analytics/useAddProductAnalytics';
import { trackClarityEvent } from '@/lib/microsoft-clarity';
import { useMarketExposure, useMarketOverlay } from '@/components/analytics/useMarketExposure';
import { catalogId, marketReason, trackMarketAction, type MarketContext } from '@/lib/market-analytics';

import type { FreshInquiryKind } from '@/app/actions/fresh-inquiry';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import {
  getShippingContainersAction,
  getLoadingPortsAction,
  getDestinationPortsAction,
  addFavoriteProductAction,
  deleteFavoriteProductAction,
  getProductDetailsAction,
  getFavoriteProductsAction
} from '@/app/actions/charts';
import { toast } from 'sonner';
import { FlagIcon } from '@/components/ui/FlagIcon';
import { ProductInquiryModal } from '@/components/marketed-products/ProductInquiryModal';
import { ChartProductInquiryModal } from '@/components/marketed-products/ChartProductInquiryModal';
import { fetchProductDetails, fetchShippingTerms, fetchPaymentTerms, checkKYCStatus, fetchFavoriteProductDetails, checkFavoriteProductLimit } from '@/app/actions/product';
import { checkPriceAlertLimitAction, checkPriceAnalysisLimitAction } from '@/app/actions/charts';
import { WATCHLIST_REFRESH_EVENT, WATCHLIST_SCROLL_KEY, scrollToMarketWatchlist, openHeaderSearch, setLastHomeSection } from '@/lib/watchlist-utils';
import { useScrollLock } from '@/lib/scroll-lock';
import { prefetchPriceHistory } from '@/components/product-charts/MobileCommodityChart';



interface Category {
  id: string;
  name: string;
}

interface Country {
  id: string;
  name: string;
  flag: string;
  iso2: string;
}

interface DestinationPortInfo {
  id: string;
  name: string;
  keywords?: string;
  flag?: string;
  country?: { flag?: string };
}

interface LoadingPortInfo {
  id: string;
  name: string;
  price?: number;
  keywords?: string;
  flag?: string;
  country?: { flag?: string };
}

interface Product {
  id: string;
  name: string;
  category: Category;
  country: Country;
  chart_status?: boolean | string;
  packing_types?: {
    id: string | number;
    title: string;
    is_default: boolean | number;
  }[];
}

interface ShippingTerm {
  id: string;
  title: string;
}

interface ShippingContainer {
  id: string;
  title: string;
}

interface FavoriteItem {
  id: number | string;
  category: string;
  country: string;
  countryFlag: string;
  product: string;
  shipBy: string;
  term: string;
  pol: string;
  polFlag: string;
  pod: string;
  podFlag: string;
  price: string;
  change: string;
  chartStatus: boolean;
  productId?: string;
  polId?: string;
  podId?: string;
  termId?: string;
  shipById?: string;
  packingTypes?: any[];
}

import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { ChartAddButton } from '@/components/ui/charts/ChartAddButton';
import { ChartActionButton } from '@/components/ui/charts/ChartActionButton';
import { ChartDeleteButton } from '@/components/ui/charts/ChartDeleteButton';
import { DeleteConfirmModal } from '@/components/ui/charts/DeleteConfirmModal';
import { ActionIndicationModal } from '@/components/ui/charts/ActionIndicationModal';
import { getMembershipStatus } from '@/lib/membership-status';
import { SwipeableCard } from '@/components/ui/charts/SwipeableCard';
import { ChartMobileEmptyCard } from '@/components/ui/charts/ChartMobileEmptyCard';
import { ChartMobileItemCard } from '@/components/ui/charts/ChartMobileItemCard';
import { ChartBottomSheetContainer } from '@/components/ui/charts/ChartBottomSheetContainer';
import { ChartCardOptionsBottomSheet } from '@/components/ui/charts/ChartCardOptionsBottomSheet';
import { ProductChartsRowsSkeleton } from '@/components/product-charts/ProductChartsGridSkeleton';


const openNextDropdown = (mobileId: string, desktopId: string) => {
  setTimeout(() => {
    if (typeof window !== 'undefined') {
      if (window.innerWidth >= 1024) {
        document.getElementById(desktopId)?.click();
      } else {
        document.getElementById(mobileId)?.click();
      }
    }
  }, 100);
};

interface ChartsClientProps {
  initialProducts?: Product[];
  initialShippingTerms?: ShippingTerm[];
  initialFavorites?: FavoriteItem[];
  initialUserType?: string | null;
  lang?: string;
  initialDestinationPorts?: DestinationPortInfo[];
  initialMarketedProducts?: any[];
  common?: any;
  isHomePage?: boolean;
  onFreshInquiry?: (kind: FreshInquiryKind) => void;
  productInquiryLabel?: string;
}

export default function ProductChartsClient({ 
  initialProducts = [], 
  initialShippingTerms = [],
  initialFavorites = [],
  initialUserType,
  initialDestinationPorts = [],
  initialMarketedProducts = [],
  lang = 'en',
  common = {},
  isHomePage = false,
  onFreshInquiry,
  productInquiryLabel = 'Inquiry / Offer'
}: ChartsClientProps) {
  const router = useRouter();
  const [productsData] = useState<Product[]>(initialProducts);
  const [shippingTerms] = useState<ShippingTerm[]>(initialShippingTerms);
  const [shippingContainers, setShippingContainers] = useState<ShippingContainer[]>([]);
  const [loadingPorts, setLoadingPorts] = useState<LoadingPortInfo[]>([]);
  const [destinationPorts, setDestinationPorts] = useState<DestinationPortInfo[]>(initialDestinationPorts);
  const userType = initialUserType;
  const market: MarketContext = {
    surface: isHomePage ? 'home_watchlist' : 'product_charts', market_tab: 'product_price',
  };
  const listRef = useRef<HTMLDivElement>(null);
  const addFormRef = useRef<HTMLDivElement>(null);

  // Loading indicators for dynamic dropdowns
  const [containersLoading, setContainersLoading] = useState(false);
  const [polLoading, setPolLoading] = useState(false);
  const [podLoading, setPodLoading] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  const [deleteConfirmId, setDeleteConfirmId] = useState<number | string | null>(null);
  const [actionIndication, setActionIndication] = useState<{ isOpen: boolean; message: string; indication: string } | null>(null);
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [disclaimerPos, setDisclaimerPos] = useState<'top' | 'bottom'>('bottom');
  const [activeBottomSheetId, setActiveBottomSheetId] = useState<number | string | null>(null);
  const [selectedInitialTab, setSelectedInitialTab] = useState<string>('Overview');
  const [selectedOptionsItem, setSelectedOptionsItem] = useState<FavoriteItem | null>(null);
  const [isInitialFullScreen, setIsInitialFullScreen] = useState(false);
  const [showMobileAddForm, setShowMobileAddForm] = useState(false);

  useScrollLock(showMobileAddForm);

  // Buy/Sell Action States
  const [isInquiryModalOpen, setIsInquiryModalOpen] = useState(false);
  const [inquiryAction, setInquiryAction] = useState<'buy' | 'sell'>('buy');
  const [inquiryData, setInquiryData] = useState<any>(null);
  const [isKYCModalOpen, setIsKYCModalOpen] = useState(false);
  const [kycTitle, setKycTitle] = useState('Action Required');
  const [kycMessage, setKycMessage] = useState('');
  const [kycIndicationText, setKycIndicationText] = useState('Submit Documents');
  const [kycRedirectUrl, setKycRedirectUrl] = useState(`/${lang}/profile`);
  const [kycSecondaryText, setKycSecondaryText] = useState<string | undefined>();
  const [kycSecondaryUrl, setKycSecondaryUrl] = useState<string | undefined>();
  const [isCheckingLimit, setIsCheckingLimit] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [actionItemId, setActionItemId] = useState<number | string | null>(null);
  const [actionItem, setActionItem] = useState<FavoriteItem | null>(null);

  const addGate = useRef<ReturnType<typeof analytics.begin>>(null);

  const handleOpenMobileAdd = async (entry: 'form_button' | 'market_ticker' = 'form_button', productId?: string) => {
    if (isCheckingLimit) return;
    addGate.current = analytics.begin(entry, productId, 'modal');
    setIsCheckingLimit(true);

    try {
      const limitRes = await checkFavoriteProductLimit(lang);
      const canCreate = limitRes?.data?.can_create ?? limitRes?.can_create;
      const isPermitted = canCreate === true || canCreate === 1;

      if (!isPermitted) {
        trackAddProductGate(addGate.current, 'shown', limitRes?.isUnauthorized ? 'login_required' :
          marketReason(limitRes?.response_indication || limitRes?.data?.response_indication));
        if (limitRes?.isUnauthorized) {
          setKycTitle('Watchlist Access');
          setKycMessage(limitRes?.message || 'Track real-time commodity prices, daily trends, and historical charts. Sign up for a free trial or log in to add products to your watchlist.');
          setKycIndicationText('Free Trial');
          setKycRedirectUrl(`/${lang}/login?redirectUrl=/${lang}/membership`);
          setKycSecondaryText('Log In');
          setKycSecondaryUrl(`/${lang}/login`);
        } else {
          const indication = limitRes?.response_indication || limitRes?.data?.response_indication;
          setKycTitle('Action Required');
          setKycMessage(limitRes?.message || 'You have reached your favorite product limit. Please upgrade your membership plan to continue.');
          if (indication === 'NOT_VERIFIED' || indication === 'KYC_REQUIRED') {
            setKycIndicationText('Submit Documents');
            setKycRedirectUrl(`/${lang}/profile`);
          } else {
            const status = getMembershipStatus(null, lang);
            setKycIndicationText(status.buttonText);
            setKycRedirectUrl(status.redirectUrl);
          }
          setKycSecondaryText(undefined);
          setKycSecondaryUrl(undefined);
        }
        setIsKYCModalOpen(true);
        return;
      }

      setShowMobileAddForm(true);
    } catch (err) {
      console.error('Error checking product limit:', err);
      setShowMobileAddForm(true);
    } finally {
      setIsCheckingLimit(false);
    }
  };

  const handleGlobalInquiryClick = (e: React.MouseEvent) => {
    trackMarketAction(market, 'inquiry', { action_value: 'general' });
    e.preventDefault();
    if (!userType) {
      router.push(`/${lang}/login`);
      return;
    }
    if (addedProducts.length > 0) {
      handleBuySellClick(addedProducts[0]);
    } else {
      router.push(`/${lang}/category`);
    }
  };

  const handleBuySellClick = async (item: FavoriteItem, e?: React.MouseEvent) => {
    trackMarketAction(market, 'inquiry', { product_id: catalogId(item.productId) });
    if (e) e.preventDefault();
    if (!userType) {
      router.push(`/${lang}/login`);
      return;
    }
    if (isActionLoading) return;
    
    const action = userType === 'seller' ? 'sell' : 'buy';
    setInquiryAction(action);
    setIsActionLoading(true);
    setActionItemId(item.id);
    setActionItem(item);

    try {
      const type = action === 'buy' ? 'BUYER' : 'SELLER';
      const kycResponse = await checkKYCStatus(lang, type, item.id);
      
      const canCreate = kycResponse?.data?.can_create ?? kycResponse?.can_create;
      const indication = kycResponse?.response_indication || kycResponse?.data?.response_indication;
      const isVerifiedInProfile = Boolean(kycResponse?.is_kyc_verified);
      const canCreateByMsg = /can create/i.test(kycResponse?.message || '');

      // If explicitly permitted to create, do NOT block - open the offer/inquiry form!
      const isPermitted = canCreate === true || canCreate === 1 || canCreateByMsg;

      const isBlocked = !isPermitted && (
        canCreate === false ||
        canCreate === 0 ||
        (indication === 'NOT_VERIFIED' && !isVerifiedInProfile) ||
        indication === 'MEMBERSHIP_REQUIRED' ||
        indication === 'LIMIT_OVER' ||
        indication === 'KYC_REQUIRED' ||
        ((kycResponse?.success === false || kycResponse?.success === 0 || kycResponse?.status === false || kycResponse?.status === 0) && Boolean(indication || kycResponse?.message))
      );

      if (isBlocked) {
        if (indication === 'NOT_VERIFIED' && isVerifiedInProfile) {
          // User is verified in profile, proceed smoothly
        } else {
          setKycTitle('Action Required');
          setKycMessage(kycResponse.message || "You cannot proceed with this action.");
          if (indication === 'NOT_VERIFIED' && !isVerifiedInProfile) {
            setKycIndicationText('Submit Documents');
            setKycRedirectUrl(`/${lang}/profile`);
          } else {
            const status = getMembershipStatus(null, lang);
            setKycIndicationText(status.buttonText);
            setKycRedirectUrl(status.redirectUrl);
          }
          setKycSecondaryText(undefined);
          setKycSecondaryUrl(undefined);
          setIsKYCModalOpen(true);
          setIsActionLoading(false);
          setActionItemId(null);
          return;
        }
      }
      
      const favProd = kycResponse?.data?.favorite_product;
      const nextBtnPackingTypes = favProd?.product?.packing_types || favProd?.packing_types || kycResponse?.data?.packing_types || [];
      const resolvedProductId = favProd?.product?.id || favProd?.product_id || item.productId || '';
      const resolvedShipById = favProd?.shipping_container?.id || item.shipById || '';
      const resolvedTermId = favProd?.shipping_term?.id || item.termId || '';
      const resolvedPolId = favProd?.loading_port?.id || item.polId || '';
      const resolvedPodId = favProd?.destination_port?.id || item.podId || '';

      const productIdToFetch = resolvedProductId || (typeof item.id === 'string' && !String(item.id).includes('-') ? item.id : '');
      const [productResponse, termsResponse, paymentTermsResponse, favDetailsRes] = await Promise.all([
        productIdToFetch ? fetchProductDetails(String(productIdToFetch), lang) : Promise.resolve(null),
        fetchShippingTerms(lang),
        fetchPaymentTerms(lang),
        (!resolvedProductId && item.id) ? fetchFavoriteProductDetails(item.id, lang) : Promise.resolve(null)
      ]);
      
      const favDetailsProd = favDetailsRes?.success ? (favDetailsRes.data?.favorite_product || favDetailsRes.data) : null;
      const favDetailsProductObj = favDetailsProd?.product || favDetailsProd;

      const combinedPackingTypes = (nextBtnPackingTypes && nextBtnPackingTypes.length > 0)
        ? nextBtnPackingTypes
        : ((productResponse?.success && productResponse?.data?.packing_types?.length)
            ? productResponse.data.packing_types
            : (favDetailsProductObj?.packing_types || item.packingTypes || []));

      const updatedActionItem: FavoriteItem = {
        ...item,
        productId: resolvedProductId || favDetailsProductObj?.id || item.productId || '',
        shipById: resolvedShipById || item.shipById,
        termId: resolvedTermId || item.termId,
        polId: resolvedPolId || item.polId,
        podId: resolvedPodId || item.podId,
        packingTypes: combinedPackingTypes
      };
      setActionItem(updatedActionItem);

      const resolvedContainers = (productResponse?.success && productResponse?.data?.containers?.length)
        ? productResponse.data.containers
        : (favProd?.product?.containers || favDetailsProductObj?.containers || []);

      const combinedData: any = {
        itemPrice: favProd?.price || item.price,
        shippingTerms: termsResponse && termsResponse.success ? (termsResponse.data?.shipping_term || []) : [],
        paymentTerms: paymentTermsResponse && paymentTermsResponse.success ? (paymentTermsResponse.data?.payment_term || []) : [],
        product: {
          ...(productResponse?.data || favProd?.product || favDetailsProductObj || {}),
          id: resolvedProductId || productResponse?.data?.id || favDetailsProductObj?.id || item.productId || item.id,
          name: favProd?.product?.name || productResponse?.data?.name || favDetailsProductObj?.name || item.product,
          country: favProd?.country || productResponse?.data?.country || favDetailsProductObj?.country || { name: item.country },
          packing_types: combinedPackingTypes,
          containers: resolvedContainers,
        }
      };
      
      setInquiryData(combinedData);
      setIsInquiryModalOpen(true);
    } catch (error) {
      console.error("Failed to fetch product details", error);
      toast.error("Failed to process your request");
    } finally {
      setIsActionLoading(false);
      setActionItemId(null);
    }
  };

  const handleDisclaimerClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    trackMarketAction(market, 'disclaimer', { action_value: showDisclaimer ? 'close' : 'open' });
    const rect = e.currentTarget.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceNeeded = 180;
    if (spaceBelow < spaceNeeded && rect.top > spaceNeeded) {
      setDisclaimerPos('top');
    } else {
      setDisclaimerPos('bottom');
    }
    setShowDisclaimer(true);
  };

  // Open / Close bottom sheet

  const openBottomSheet = (id: number | string, tab: string = 'Overview') => {
    trackMarketAction(market, 'chart_select', {
      product_id: catalogId(addedProducts.find((item) => String(item.id) === String(id))?.productId),
    });
    setSelectedInitialTab(tab);
    setActiveBottomSheetId(id);
    setIsInitialFullScreen(false);
  };

  const handleOptionSelect = async (optionKey: 'inquiry' | 'alert' | 'predict' | 'chart') => {
    if (!selectedOptionsItem) return;
    if (optionKey !== 'chart') {
      trackMarketAction(market, optionKey, { product_id: catalogId(selectedOptionsItem.productId), action_value: 'card_menu' });
    }
    const item = selectedOptionsItem;

    if (optionKey === 'inquiry') {
      setSelectedOptionsItem(null);
      handleBuySellClick(item);
    } else if (optionKey === 'alert') {
      const hasAuth = Boolean(
        userType ||
        (typeof document !== 'undefined' && (document.cookie.includes('auth_token=') || document.cookie.includes('user_info=') || document.cookie.includes('__Secure-uid=')))
      );

      if (!hasAuth) {
        setSelectedOptionsItem(null);
        router.push(`/${lang}/login`);
        return;
      }

      try {
        const limitRes = await checkPriceAlertLimitAction('product', lang);
        const canCreate = limitRes?.data?.can_create ?? limitRes?.can_create;
        const isPermitted = canCreate === true || canCreate === 1;

        if (!isPermitted) {
          setSelectedOptionsItem(null);
          if (limitRes?.isUnauthorized) {
            router.push(`/${lang}/login`);
            return;
          }
          const indication = limitRes?.response_indication || limitRes?.data?.response_indication;
          const isKyc = indication === 'NOT_VERIFIED' || indication === 'KYC_REQUIRED';
          setKycTitle(isKyc ? 'Verification Required' : 'Feature Limit Reached');
          setKycMessage(
            isKyc
              ? 'Please complete your business verification to continue setting price alerts.'
              : 'You have reached your feature limit for Price Alerts on your current plan. Please upgrade your membership plan to continue setting real-time price alerts.'
          );
          if (isKyc) {
            setKycIndicationText('Submit Documents');
            setKycRedirectUrl(`/${lang}/profile`);
          } else {
            const status = getMembershipStatus(null, lang);
            setKycIndicationText(status.buttonText || 'Upgrade Plan');
            setKycRedirectUrl(status.redirectUrl);
          }
          setKycSecondaryText(undefined);
          setKycSecondaryUrl(undefined);
          setIsKYCModalOpen(true);
          return;
        }
      } catch (err) {
        console.error('Error checking price alert limit:', err);
      }

      setSelectedOptionsItem(null);
      if (item.chartStatus) {
        openBottomSheet(item.id, 'Alert Setups');
      }
    } else if (optionKey === 'predict') {
      const hasAuth = Boolean(
        userType ||
        (typeof document !== 'undefined' && (document.cookie.includes('auth_token=') || document.cookie.includes('user_info=') || document.cookie.includes('__Secure-uid=')))
      );

      if (!hasAuth) {
        setSelectedOptionsItem(null);
        router.push(`/${lang}/login`);
        return;
      }

      try {
        const limitRes = await checkPriceAnalysisLimitAction('PRODUCT', lang);
        const canCreate = limitRes?.data?.can_create ?? limitRes?.can_create;
        const isPermitted = canCreate === true || canCreate === 1;

        if (!isPermitted) {
          setSelectedOptionsItem(null);
          if (limitRes?.isUnauthorized) {
            router.push(`/${lang}/login`);
            return;
          }
          const indication = limitRes?.response_indication || limitRes?.data?.response_indication;
          const isKyc = indication === 'NOT_VERIFIED' || indication === 'KYC_REQUIRED';
          setKycTitle(isKyc ? 'Verification Required' : 'Feature Limit Reached');
          setKycMessage(
            isKyc
              ? 'Please complete your business verification to continue using AI market predictions.'
              : 'You have reached your feature limit for AI Predictions on your current plan. Please upgrade your membership plan to continue accessing AI predictive market insights.'
          );
          if (isKyc) {
            setKycIndicationText('Submit Documents');
            setKycRedirectUrl(`/${lang}/profile`);
          } else {
            const status = getMembershipStatus(null, lang);
            setKycIndicationText(status.buttonText || 'Upgrade Plan');
            setKycRedirectUrl(status.redirectUrl);
          }
          setKycSecondaryText(undefined);
          setKycSecondaryUrl(undefined);
          setIsKYCModalOpen(true);
          return;
        }
      } catch (err) {
        console.error('Error checking price analysis limit:', err);
      }

      setSelectedOptionsItem(null);
      if (item.chartStatus) {
        openBottomSheet(item.id, 'AI Predict');
      }
    } else if (item.chartStatus) {
      setSelectedOptionsItem(null);
      if (optionKey === 'chart') {
        openBottomSheet(item.id, 'Overview');
      }
    } else {
      setSelectedOptionsItem(null);
    }
  };

  const closeBottomSheet = () => {
    setActiveBottomSheetId(null);
    setIsInitialFullScreen(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('chart') || url.searchParams.has('full')) {
        url.searchParams.delete('chart');
        url.searchParams.delete('full');
        window.history.pushState({}, '', url.toString());
      }
    }
  };

  // Restore bottom sheet state on refresh ONLY IF it was in full-screen mode (?chart=id&full=1)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const chartParam = params.get('chart');
      const fullParam = params.get('full');
      if (chartParam && (fullParam === '1' || fullParam === 'true')) {
        setActiveBottomSheetId(chartParam);
        setIsInitialFullScreen(true);
      } else {
        // If it was half-sheet or no full flag, clean query and stay closed on fresh reload
        if (chartParam) {
          const url = new URL(window.location.href);
          url.searchParams.delete('chart');
          url.searchParams.delete('full');
          window.history.replaceState({}, '', url.toString());
        }
      }
    }
  }, []);

  // Handle browser / hardware back button with popstate
  useEffect(() => {
    const handlePopState = () => {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const chartParam = params.get('chart');
        const fullParam = params.get('full');
        if (chartParam && (fullParam === '1' || fullParam === 'true')) {
          setActiveBottomSheetId(chartParam);
          setIsInitialFullScreen(true);
        } else {
          setActiveBottomSheetId(null);
          setIsInitialFullScreen(false);
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Dropdown states
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('');
  const [selectedProduct, setSelectedProduct] = useState('');
  const [selectedShipBy, setSelectedShipBy] = useState('');
  const [selectedTerm, setSelectedTerm] = useState('');
  const [selectedPOL, setSelectedPOL] = useState('');
  const [selectedPOD, setSelectedPOD] = useState('');
  const [addedProducts, setAddedProducts] = useState<FavoriteItem[]>(() => {
    if (initialFavorites && initialFavorites.length > 0) return initialFavorites;
    if (typeof window !== 'undefined') {
      try {
        const cached = sessionStorage.getItem('ag_watchlist_products_cache');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return initialFavorites || [];
  });
  const [isFetchingFavorites, setIsFetchingFavorites] = useState<boolean>(false);
  const hasInitialFetchedRef = useRef<boolean>(false);

  useEffect(() => {
    if (addedProducts.length > 0) {
      try {
        sessionStorage.setItem('ag_watchlist_products_cache', JSON.stringify(addedProducts));
      } catch {}
    }
  }, [addedProducts]);

  const fetchLatestFavorites = useCallback(async () => {
    try {
      setIsFetchingFavorites(true);
      const favsRes = await getFavoriteProductsAction(lang);
      if (favsRes.success && Array.isArray(favsRes.data)) {
        const isChart = (val: any) => {
          if (val === false || val === 0 || val === '0' || val === 'off' || val === 'false' || val === 'disable' || val === 'disabled') return false;
          return true;
        };
        const getTitle = (obj: any, fallback = 'N/A') => {
          if (!obj) return fallback;
          if (typeof obj === 'string') return obj;
          return obj.name || obj.title || obj.label || fallback;
        };
        const getFlag = (obj: any) => {
          if (!obj) return '';
          if (typeof obj === 'string') return obj;
          return obj.flag || obj.country?.flag || '';
        };
        const mapped: FavoriteItem[] = favsRes.data.map((item: any) => {
          const prodName = getTitle(item.product) !== 'N/A' ? getTitle(item.product) : (item.product_name || item.name || 'N/A');
          const catName = getTitle(item.category) !== 'N/A' ? getTitle(item.category) : (item.category_name || 'N/A');
          const countryName = getTitle(item.country) !== 'N/A' ? getTitle(item.country) : (item.country_name || 'N/A');
          const countryFlag = getFlag(item.country) || item.country_flag || item.flag || '';
          const shipBy = getTitle(item.shipping_container) !== 'N/A' ? getTitle(item.shipping_container) : (getTitle(item.shippingContainer) !== 'N/A' ? getTitle(item.shippingContainer) : (item.ship_by || item.shipBy || 'N/A'));
          const term = getTitle(item.shipping_term) !== 'N/A' ? getTitle(item.shipping_term) : (getTitle(item.shippingTerm) !== 'N/A' ? getTitle(item.shippingTerm) : (item.term || 'N/A'));
          const pol = getTitle(item.loading_port) !== 'N/A' ? getTitle(item.loading_port) : (getTitle(item.loadingPort) !== 'N/A' ? getTitle(item.loadingPort) : (item.pol || 'N/A'));
          const polFlag = getFlag(item.loading_port) || getFlag(item.loadingPort) || item.pol_flag || '';
          const pod = getTitle(item.destination_port) !== 'N/A' ? getTitle(item.destination_port) : (getTitle(item.destinationPort) !== 'N/A' ? getTitle(item.destinationPort) : (item.pod || 'N/A'));
          const podFlag = getFlag(item.destination_port) || getFlag(item.destinationPort) || item.pod_flag || '';
          const price = (item.price != null ? Math.round(Number(item.price)) : (item.current_price != null ? Math.round(Number(item.current_price)) : 0)).toString();
          const change = (item.change != null ? Math.round(Number(item.change)) : (item.price_change != null ? Math.round(Number(item.price_change)) : (item.change_percentage != null ? Math.round(Number(item.change_percentage)) : 0))).toString();
          return {
            id: item.id || Date.now(),
            category: catName,
            country: countryName,
            countryFlag,
            product: prodName,
            productId: item.product?.id || item.product_id || '',
            shipBy,
            shipById: item.shipping_container?.id || item.shippingContainer?.id || item.shipping_container_id || '',
            term,
            termId: item.shipping_term?.id || item.shippingTerm?.id || item.shipping_term_id || '',
            pol,
            polId: item.loading_port?.id || item.loadingPort?.id || item.loading_port_id || '',
            polFlag,
            pod,
            podId: item.destination_port?.id || item.destinationPort?.id || item.destination_port_id || '',
            podFlag,
            price,
            change,
            chartStatus: isChart(item.chart_status) && isChart(item.chartStatus) && isChart(item.product?.chart_status),
            packingTypes: item.product?.packing_types || item.packing_types || []
          };
        });
        setAddedProducts(mapped);
      }
    } catch (err) {
      console.error("Failed to fetch latest favorites", err);
    } finally {
      setIsFetchingFavorites(false);
    }
  }, [lang]);

  useEffect(() => {
    if (isHomePage) {
      let cameFromAdd = false;
      if (typeof window !== 'undefined') {
        try {
          if (sessionStorage.getItem(WATCHLIST_SCROLL_KEY) === 'true') {
            cameFromAdd = true;
          }
        } catch {}
      }

      if (cameFromAdd) {
        fetchLatestFavorites();
      } else {
        setAddedProducts(initialFavorites || []);
        setIsFetchingFavorites(false);
      }
    } else {
      if (!initialFavorites || initialFavorites.length === 0) {
        if (!hasInitialFetchedRef.current) {
          hasInitialFetchedRef.current = true;
          fetchLatestFavorites();
        } else {
          setIsFetchingFavorites(false);
        }
      } else {
        setAddedProducts(initialFavorites);
        setIsFetchingFavorites(false);
      }
    }
  }, [lang, isHomePage, initialFavorites, fetchLatestFavorites]);

  // Listen for watchlist refresh event (dispatched when user adds a product from modal)
  useEffect(() => {
    const handleRefresh = () => {
      fetchLatestFavorites();
    };

    window.addEventListener(WATCHLIST_REFRESH_EVENT, handleRefresh);
    return () => {
      window.removeEventListener(WATCHLIST_REFRESH_EVENT, handleRefresh);
    };
  }, [fetchLatestFavorites]);

  // Synchronize internal state whenever initialFavorites prop updates (e.g. from SSR)
  useEffect(() => {
    if (initialFavorites && initialFavorites.length > 0) {
      setAddedProducts(initialFavorites);
      setIsFetchingFavorites(false);
    }
  }, [initialFavorites]);

  // Handle pageshow event (e.g. browser back button from bfcache)
  useEffect(() => {
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        if (initialFavorites && initialFavorites.length > 0) {
          setAddedProducts(initialFavorites);
        } else {
          fetchLatestFavorites();
        }
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, [initialFavorites, fetchLatestFavorites]);

  // Compute unique categories
  const categories = useMemo(() => {
    const map = new Map<string, Category>();
    (productsData || []).forEach(p => {
      if (p.category?.id) {
        map.set(p.category.id, p.category);
      }
    });
    return Array.from(map.values());
  }, [productsData]);

  // Compute unique countries based on selected category
  const countries = useMemo(() => {
    const map = new Map<string, Country>();
    (productsData || []).forEach(p => {
      if (!selectedCategory || p.category?.id === selectedCategory) {
        if (p.country?.id) {
          map.set(p.country.id, p.country);
        }
      }
    });
    return Array.from(map.values());
  }, [productsData, selectedCategory]);

  // Filter products based on selected category and country
  const filteredProducts = useMemo(() => {
    return (productsData || []).filter(p => {
      if (selectedCategory && p.category?.id !== selectedCategory) return false;
      if (selectedCountry && p.country?.id !== selectedCountry) return false;
      return true;
    });
  }, [productsData, selectedCategory, selectedCountry]);

  // Check if selected term requires POD (CNF/CIF)
  const selectedTermObj = useMemo(() => {
    return (shippingTerms || []).find(t => t.id === selectedTerm);
  }, [shippingTerms, selectedTerm]);

  const isPodRequired = useMemo(() => {
    if (!selectedTermObj) return false;
    const title = (selectedTermObj.title || '').trim().toUpperCase();
    return ['CNF', 'CIF'].includes(title);
  }, [selectedTermObj]);

  const [fetchedPackingTitle, setFetchedPackingTitle] = useState<string>('');

  // 1. Handle Category Select / Clear: clears Country, Product, Ship by, Term, POL, POD
  const handleCategorySelect = (val: string) => {
    setSelectedCategory(val);
    setSelectedCountry('');
    setSelectedProduct('');
    setSelectedShipBy('');
    setSelectedTerm('');
    setSelectedPOL('');
    setSelectedPOD('');
    setShippingContainers([]);
    setLoadingPorts([]);
    setDestinationPorts([]);
    setFetchedPackingTitle('');
    
    if (val) {
      const map = new Map<string, Country>();
      (productsData || []).forEach(p => {
        if (p.category?.id === val && p.country?.id) {
          map.set(p.country.id, p.country);
        }
      });
      const availableCountries = Array.from(map.values());
      
      if (availableCountries.length === 1) {
        handleCountrySelect(availableCountries[0].id, val);
      } else {
        openNextDropdown('select-country', 'desktop-country-select');
      }
    }
  };

  // 2. Handle Country Select / Clear: clears Product, Ship by, Term, POL, POD
  const handleCountrySelect = (val: string, currentCategory?: string) => {
    setSelectedCountry(val);
    setSelectedProduct('');
    setSelectedShipBy('');
    setSelectedTerm('');
    setSelectedPOL('');
    setSelectedPOD('');
    setShippingContainers([]);
    setLoadingPorts([]);
    setDestinationPorts([]);
    setFetchedPackingTitle('');
    
    if (val) {
      const categoryToUse = currentCategory || selectedCategory;
      const availableProducts = (productsData || []).filter(p => {
        if (categoryToUse && p.category?.id !== categoryToUse) return false;
        if (p.country?.id !== val) return false;
        return true;
      });
      
      if (availableProducts.length === 1) {
        handleProductSelect(availableProducts[0].id);
      } else {
        openNextDropdown('select-product', 'desktop-product-select');
      }
    }
  };

  // 3. Handle Product Select / Clear: fetches all containers from API
  const handleProductSelect = useCallback(async (prodId: string) => {
    setSelectedProduct(prodId);
    setSelectedShipBy('');
    setSelectedTerm('');
    setSelectedPOL('');
    setSelectedPOD('');
    setShippingContainers([]);
    setLoadingPorts([]);
    setDestinationPorts([]);
    setFetchedPackingTitle('');

    if (!prodId) return;

    const prod = (productsData || []).find(p => p.id === prodId);
    if (prod) {
      if (prod.category?.id) setSelectedCategory(prod.category.id);
      if (prod.country?.id) setSelectedCountry(prod.country.id);
    }

    setContainersLoading(true);
    
    // Priority 1: Fetch Shipping Containers
    try {
      const res = await getShippingContainersAction(prodId, lang);
      if (res.success && Array.isArray(res.data) && res.data.length > 0) {
        setShippingContainers(res.data);
        if (res.data.length === 1) {
          setSelectedShipBy(res.data[0].id);
          openNextDropdown('select-term', 'desktop-term-select');
        } else {
          openNextDropdown('select-shipby', 'desktop-shipby-select');
        }
      } else {
        setShippingContainers([]);
      }
    } catch (err) {
      console.error('Failed to load containers:', err);
      setShippingContainers([]);
    } finally {
      setContainersLoading(false);
    }
    
    // Priority 2: Fetch Product Details (to get packing types)
    try {
      const detailRes = await getProductDetailsAction(prodId, lang);
      if (detailRes.success && detailRes.data && Array.isArray(detailRes.data.packing_types)) {
        const pt = detailRes.data.packing_types.find((p: any) => 
          p.is_default === true || p.is_default === 1 || p.is_default === "1" || p.is_default === "true"
        );
        if (pt && pt.title) {
          setFetchedPackingTitle(pt.title);
        }
      }
    } catch (err) {
      console.error('Failed to load product details:', err);
    }
  }, [productsData, selectedCategory, selectedCountry, lang]);

  // 4. Handle Ship by Select / Clear: clears Term, POL, POD
  const handleShipBySelect = useCallback((shipById: string) => {
    setSelectedShipBy(shipById);
    setSelectedTerm('');
    setSelectedPOL('');
    setSelectedPOD('');
    setLoadingPorts([]);
    setDestinationPorts([]);
    if (shipById) openNextDropdown('select-term', 'desktop-term-select');
  }, []);

  // 5. Handle Term (Incoterm) Select / Clear: fetches all loading ports from API
  const handleTermSelect = useCallback(async (termId: string) => {
    setSelectedTerm(termId);
    setSelectedPOL('');
    setSelectedPOD('');
    setLoadingPorts([]);
    setDestinationPorts([]);

    if (!termId || !selectedProduct || !selectedShipBy) return;

    setPolLoading(true);
    try {
      const res = await getLoadingPortsAction(selectedProduct, selectedShipBy, termId, lang);
      if (res.success && Array.isArray(res.data) && res.data.length > 0) {
        setLoadingPorts(res.data);
        if (res.data.length === 1) {
          const singlePortId = res.data[0].id;
          setSelectedPOL(singlePortId);
          
          // If chosen term requires POD and only 1 POL exists, fetch all destination ports
          const chosenTerm = (shippingTerms || []).find(t => t.id === termId);
          const requiresPod = chosenTerm && chosenTerm.title ? ['CNF', 'CIF'].includes(chosenTerm.title.trim().toUpperCase()) : false;
          if (requiresPod) {
            setPodLoading(true);
            getDestinationPortsAction(selectedProduct, selectedShipBy, singlePortId, lang)
              .then(dRes => {
                if (dRes.success && Array.isArray(dRes.data)) {
                  setDestinationPorts(dRes.data);
                  openNextDropdown('select-pod', 'desktop-pod-select');
                }
              })
              .finally(() => setPodLoading(false));
          }
        } else {
          openNextDropdown('select-port', 'desktop-pol-select');
        }
      } else {
        setLoadingPorts([]);
      }
    } catch (err) {
      console.error('Failed to load loading ports:', err);
      setLoadingPorts([]);
    } finally {
      setPolLoading(false);
    }
  }, [selectedProduct, selectedShipBy, shippingTerms, lang]);

  // 6. Handle POL Select / Clear: fetches all destination ports (38+ ports) from API when CNF/CIF
  const handlePOLSelect = useCallback(async (polId: string) => {
    setSelectedPOL(polId);
    setSelectedPOD('');
    setDestinationPorts([]);

    if (!polId || !selectedProduct || !selectedShipBy || !isPodRequired) return;

    setPodLoading(true);
    try {
      const res = await getDestinationPortsAction(selectedProduct, selectedShipBy, polId, lang);
      if (res.success && Array.isArray(res.data) && res.data.length > 0) {
        setDestinationPorts(res.data);
        if (res.data.length === 1) {
          setSelectedPOD(res.data[0].id);
        } else {
          openNextDropdown('select-pod', 'desktop-pod-select');
        }
      } else {
        setDestinationPorts([]);
      }
    } catch (err) {
      console.error('Failed to load destination ports:', err);
      setDestinationPorts([]);
    } finally {
      setPodLoading(false);
    }
  }, [selectedProduct, selectedShipBy, isPodRequired, lang]);

  // 7. Handle POD Select / Clear
  const handlePODSelect = useCallback((podId: string) => {
    setSelectedPOD(podId);
  }, []);

  // Determine if Add Product is fully ready
  const isAddProductEnabled = Boolean(
    selectedProduct &&
    selectedShipBy &&
    selectedTerm &&
    selectedPOL &&
    (!isPodRequired || selectedPOD)
  );

  const analytics = useAddProductAnalytics(market.surface, showMobileAddForm ? 'modal' : 'inline', {
    category: selectedCategory, country: selectedCountry, product: selectedProduct,
    ship_by: selectedShipBy, incoterm: selectedTerm, loading_port: selectedPOL, destination_port: selectedPOD,
  }, isAddProductEnabled, isPodRequired, showMobileAddForm);
  const closeAddForm = () => {
    analytics.close();
    setShowMobileAddForm(false);
  };
  useMarketOverlay(showMobileAddForm || isKYCModalOpen || isInquiryModalOpen ||
    Boolean(selectedOptionsItem || deleteConfirmId || actionIndication?.isOpen));
  useMarketExposure(listRef, {
    surface: market.surface, tab: market.market_tab, kind: 'chart_list', covered: isHomePage,
  });
  useMarketExposure(addFormRef, {
    surface: market.surface, tab: market.market_tab, kind: 'add_product_form', ignoreOverlay: true,
    covered: !showMobileAddForm || Boolean(actionIndication?.isOpen), journeyId: analytics.getJourneyId,
  });

  // Auto-scroll to the note element of the mobile form when all required fields are selected
  // so the user can see the packing details and product price note smoothly.
  useEffect(() => {
    if (isAddProductEnabled && showMobileAddForm) {
      const scrollTimer = setTimeout(() => {
        const noteEl = document.getElementById('mobile-add-product-note');
        if (noteEl) {
          noteEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }, 200); // Slight delay allows DOM changes and dropdown closing animations to finish
      return () => clearTimeout(scrollTimer);
    }
  }, [isAddProductEnabled, showMobileAddForm]);

  const handleAddProduct = async () => {
    if (!isAddProductEnabled || isAdding) return;
    
    const prod = (productsData || []).find(p => p.id === selectedProduct);
    if (!prod) return;

    const journey = analytics.submit({
      category: selectedCategory || prod.category?.id || '',
      country: selectedCountry || prod.country?.id || '',
      product: selectedProduct, ship_by: selectedShipBy, incoterm: selectedTerm,
      loading_port: selectedPOL, destination_port: selectedPOD,
    }, prod.name);
    setIsAdding(true);
    
    try {
      const payload: any = {
        category_id: selectedCategory || prod.category?.id,
        country_id: selectedCountry || prod.country?.id,
        product_id: selectedProduct,
        shiping_container_id: selectedShipBy,
        shipping_term_id: selectedTerm,
        loading_port_id: selectedPOL
      };

      if (isPodRequired && selectedPOD) {
        payload.destination_port_id = selectedPOD;
      }

      const result = await addFavoriteProductAction(payload, lang);

      if (result.success) {
        analytics.result(journey, 'success', undefined, isHomePage);
        trackClarityEvent('watchlist_product_added');
        const shipByObj = (shippingContainers || []).find(s => s.id === selectedShipBy);
        const termObj = (shippingTerms || []).find(t => t.id === selectedTerm);
        const polObj = (loadingPorts || []).find(p => p.id === selectedPOL);
        const podObj = (destinationPorts || []).find(p => p.id === selectedPOD);

        const findFlag = (port: any) => {
          if (!port) return '';
          if (port.country?.flag) return port.country.flag;
          if (port.flag) return port.flag;
          if (port.keywords) {
            const kw = (port.keywords || '').toLowerCase();
            const matched = (countries || []).find(c => kw.includes((c.name || '').toLowerCase()));
            if (matched) return matched.flag;
          }
          return '';
        };

        const isChartStatusActive = (val: any) => {
          if (val === false || val === 0 || val === '0' || val === 'off' || val === 'false') return false;
          return true;
        };

        const finalChartStatus = 
          isChartStatusActive(result.data?.chart_status) ||
          isChartStatusActive(result.data?.chartStatus) ||
          isChartStatusActive(result.data?.product?.chart_status) ||
          isChartStatusActive(result.data?.is_chart) ||
          isChartStatusActive(prod.chart_status);

        setAddedProducts(prev => [
          {
            id: result.data?.id || Date.now(),
            category: prod.category?.name || 'N/A',
            country: prod.country?.name || 'N/A',
            countryFlag: prod.country?.flag || '',
            product: prod.name,
            productId: prod.id || '',
            shipBy: shipByObj ? shipByObj.title : 'N/A',
            term: termObj ? termObj.title : 'N/A',
            pol: polObj ? polObj.name : 'N/A',
            polFlag: findFlag(polObj),
            pod: isPodRequired ? (podObj ? podObj.name : 'N/A') : 'N/A',
            podFlag: isPodRequired ? findFlag(podObj) : '',
            price: (result.data?.price != null ? Math.round(Number(result.data.price)) : (result.data?.current_price != null ? Math.round(Number(result.data.current_price)) : 0)).toString(),
            change: (result.data?.change != null ? Math.round(Number(result.data.change)) : (result.data?.price_change != null ? Math.round(Number(result.data.price_change)) : (result.data?.change_percentage != null ? Math.round(Number(result.data.change_percentage)) : 0))).toString(),
            chartStatus: finalChartStatus,
          },
          ...prev
        ]);
        
        // Reset selections cleanly
        setSelectedCategory('');
        setSelectedCountry('');
        setSelectedProduct('');
        setSelectedShipBy('');
        setSelectedTerm('');
        setSelectedPOL('');
        setSelectedPOD('');
        setShippingContainers([]);
        setLoadingPorts([]);
        setDestinationPorts([]);
        
        toast.success("Product added successfully!");
        if (isHomePage) {
          setTimeout(() => {
            scrollToMarketWatchlist({ smooth: true });
          }, 100);
        }
      } else {
        analytics.result(journey, 'failure', marketReason(result.response_indication, result.error));
        console.error('Failed to add product:', result.error);
        if (result.response_indication) {
          setActionIndication({ 
            isOpen: true, 
            message: result.error || 'Limit over', 
            indication: result.response_indication 
          });
        } else {
          toast.error(result.error || "Failed to add product");
        }
      }
    } catch (error) {
      analytics.result(journey, 'failure', 'request_failed');
      console.error('Error adding product:', error);
      toast.error("An error occurred while adding the product");
    } finally {
      setIsAdding(false);
    }
  };

  const confirmDelete = (id: number | string) => {
    trackMarketAction(market, 'remove_prompt', {
      product_id: catalogId(addedProducts.find((item) => String(item.id) === String(id))?.productId),
    });
    setDeleteConfirmId(id);
  };

  const handleActionClick = () => {
    // Legacy action for other parts if needed
  };

  const handleDelete = async (id: number | string) => {
    setDeleteConfirmId(null);

    const hasAuth = Boolean(
      userType ||
      (typeof document !== 'undefined' && (document.cookie.includes('auth_token=') || document.cookie.includes('user_info=') || document.cookie.includes('__Secure-uid=')))
    );

    if (!hasAuth) {
      router.push(`/${lang}/login`);
      return;
    }

    const previousProducts = [...addedProducts];
    const product_id = catalogId(previousProducts.find((item) => String(item.id) === String(id))?.productId);
    // Optimistic removal
    setAddedProducts(prev => prev.filter((p) => p.id !== id));

    try {
      const res = await deleteFavoriteProductAction(id, lang);
      trackMarketAction(market, 'remove', { product_id, outcome: res.success ? 'success' : 'failure' });
      if (res.success) {
        toast.success("Product deleted successfully!");

        // Sync fresh server state
        const favsRes = await getFavoriteProductsAction(lang);
        if (favsRes.success && Array.isArray(favsRes.data)) {
          const isChart = (val: any) => {
            if (val === false || val === 0 || val === '0' || val === 'off' || val === 'false' || val === 'disable' || val === 'disabled') return false;
            return true;
          };

          const getTitle = (obj: any, fallback = 'N/A') => {
            if (!obj) return fallback;
            if (typeof obj === 'string') return obj;
            return obj.name || obj.title || obj.label || fallback;
          };

          const getFlag = (obj: any) => {
            if (!obj) return '';
            if (typeof obj === 'string') return obj;
            return obj.flag || obj.country?.flag || '';
          };

          const mapped: FavoriteItem[] = favsRes.data.map((item: any) => {
            const prodName = getTitle(item.product) !== 'N/A' ? getTitle(item.product) : (item.product_name || item.name || 'N/A');
            const catName = getTitle(item.category) !== 'N/A' ? getTitle(item.category) : (item.category_name || 'N/A');
            const countryName = getTitle(item.country) !== 'N/A' ? getTitle(item.country) : (item.country_name || 'N/A');
            const countryFlag = getFlag(item.country) || item.country_flag || item.flag || '';
            const shipBy = getTitle(item.shipping_container) !== 'N/A' ? getTitle(item.shipping_container) : (getTitle(item.shippingContainer) !== 'N/A' ? getTitle(item.shippingContainer) : (item.ship_by || item.shipBy || 'N/A'));
            const term = getTitle(item.shipping_term) !== 'N/A' ? getTitle(item.shipping_term) : (getTitle(item.shippingTerm) !== 'N/A' ? getTitle(item.shippingTerm) : (item.term || 'N/A'));
            const pol = getTitle(item.loading_port) !== 'N/A' ? getTitle(item.loading_port) : (getTitle(item.loadingPort) !== 'N/A' ? getTitle(item.loadingPort) : (item.pol || 'N/A'));
            const polFlag = getFlag(item.loading_port) || getFlag(item.loadingPort) || item.pol_flag || '';
            const pod = getTitle(item.destination_port) !== 'N/A' ? getTitle(item.destination_port) : (getTitle(item.destinationPort) !== 'N/A' ? getTitle(item.destinationPort) : (item.pod || 'N/A'));
            const podFlag = getFlag(item.destination_port) || getFlag(item.destinationPort) || item.pod_flag || '';
            const price = (item.price != null ? Math.round(Number(item.price)) : (item.current_price != null ? Math.round(Number(item.current_price)) : 0)).toString();
            const change = (item.change != null ? Math.round(Number(item.change)) : (item.price_change != null ? Math.round(Number(item.price_change)) : (item.change_percentage != null ? Math.round(Number(item.change_percentage)) : 0))).toString();

            return {
              id: item.id || Date.now(),
              category: catName,
              country: countryName,
              countryFlag,
              product: prodName,
              productId: item.product?.id || item.product_id || '',
              shipBy,
              term,
              pol,
              polFlag,
              pod,
              podFlag,
              price,
              change,
              chartStatus: isChart(item.chart_status) && isChart(item.chartStatus) && isChart(item.product?.chart_status),
            };
          });

          setAddedProducts(mapped);
        }
      } else {
        // Rollback state if server deletion was unsuccessful
        setAddedProducts(previousProducts);
        toast.error(res.error || "Failed to delete product from server");
      }
    } catch (error) {
      // Rollback state
      setAddedProducts(previousProducts);
      console.error('Failed to delete favorite product:', error);
      toast.error("Failed to delete product");
    }
  };

  const getFlagUrl = (flagPath?: string) => {
    if (!flagPath) return null;
    const baseUrl = process.env.NEXT_PUBLIC_ASSETS_URL || 'https://assets.agriguruonline.com';
    return flagPath.startsWith('http') ? flagPath : `${baseUrl}/${flagPath.replace(/^\//, '')}`;
  };

  const gridCols = "grid-cols-[minmax(0,0.92fr)_minmax(0,0.98fr)_minmax(0,1.75fr)_minmax(0,0.9fr)_minmax(0,0.78fr)_minmax(0,1.15fr)_minmax(0,1.15fr)_minmax(0,0.68fr)_minmax(0,0.72fr)_minmax(0,0.65fr)_minmax(0,1.32fr)]";

  const marqueeCopies = 5;
  const marqueeItems = initialMarketedProducts && initialMarketedProducts.length > 0 
    ? Array(marqueeCopies).fill(initialMarketedProducts).flat() 
    : [];

  // Calculate dynamic duration to maintain constant speed (e.g. 5 seconds per item)
  const itemSpeedSeconds = 5;
  const marqueeDuration = `${(initialMarketedProducts?.length || 1) * itemSpeedSeconds}s`;

  return (
    <>
      <div ref={listRef} className="w-full overflow-visible">
      <style>{`
        @keyframes marqueeProductCharts {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(-20%, 0, 0); }
        }
      `}</style>
      
      {initialMarketedProducts && initialMarketedProducts.length > 0 && (
        <div className="overflow-hidden whitespace-nowrap w-full bg-card rounded-md border border-border mb-1.5 sm:mb-4 flex items-center shadow-sm hover:[&>div]:[animation-play-state:paused]">
          <div className="inline-block animate-[marquee_60s_linear_infinite]" style={{ WebkitAnimationName: 'marqueeProductCharts', animationName: 'marqueeProductCharts', willChange: 'transform', animationDuration: marqueeDuration }}>
            {marqueeItems.map((p, i) => {
              // Generate a consistent dummy change if it's 0, just to make it look realistic as requested
              let changeVal = Number(p.change) || 0;
              if (changeVal === 0) {
                changeVal = Number(((p.name.length % 7) - 2.5 + (p.price % 3)).toFixed(2));
                if (changeVal === 0) changeVal = 2.20; // Fallback
              }
              const isPositive = changeVal >= 0;
              const sign = isPositive ? '+' : '-';
              return (
                <div key={i} className="inline-flex items-center px-4 border-r border-border last:border-0 h-10 group/item">
                  {p.countryFlag && <FlagIcon src={getFlagUrl(p.countryFlag)} alt={`${p.country || 'Country'} Flag`} title={`${p.country || 'Country'} Flag`} className="w-5 h-3.5 shrink-0 border border-border mr-2" />}
                  <span className="font-semibold text-foreground/80 text-[13px]">{p.name}</span>
                  {p.port && <span className="text-foreground/75 text-[11px] font-medium ml-2 uppercase">({p.port})</span>}
                  <span className="text-blue-600 dark:text-blue-500 font-bold text-[13px] mx-3">${p.price}</span>
                  <span className={`font-semibold text-[13px] flex items-center ${isPositive ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                    <i className={`fa-solid ${isPositive ? 'fa-caret-up' : 'fa-caret-down'} text-[11px] mr-1`}></i>
                    {sign}{Math.abs(changeVal).toFixed(2)}%
                  </span>
                  {p.id && (
                    <button 
                      type="button"
                      onClick={() => {
                        if (window.innerWidth < 1024) {
                          handleOpenMobileAdd('market_ticker', p.id);
                        } else {
                          analytics.begin('market_ticker', p.id);
                          analytics.field('product', p.id);
                        }
                        handleProductSelect(p.id);
                      }}
                      aria-label={`Add ${p.name} to chart`}
                      className="ml-4 px-2.5 py-1 bg-brand-blue hover:bg-brand-blue-hover text-white text-[11px] font-semibold rounded cursor-pointer shadow-sm"
                    >
                      Add
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="w-full relative">
        {/* Header / Input Row */}
        <div className={`hidden lg:grid ${gridCols} gap-1.5 mb-1.5 items-end pt-1 pb-1 px-0 border border-transparent`}>
          {/* 1. Category */}
          <div className="w-full min-w-0">
            <SearchableSelect 
              id="desktop-category-select"
              value={selectedCategory}
              onChange={(value) => { analytics.field('category', value); handleCategorySelect(value); }}
              options={categories}
              placeholder={common.category || "Category"}
              disabled={false}
              loading={false}
            />
          </div>

          {/* 2. Country */}
          <div className="w-full min-w-0">
            <SearchableSelect 
              id="desktop-country-select"
              value={selectedCountry}
              onChange={(value) => { analytics.field('country', value); handleCountrySelect(value); }}
              options={countries}
              placeholder={common.country || "Country"}
              disabled={countries.length === 0}
              loading={false}
            />
          </div>

          {/* 3. Product Name */}
          <div className="w-full min-w-0">
            <SearchableSelect 
              id="desktop-product-select"
              value={selectedProduct}
              onChange={(value) => { analytics.field('product', value); handleProductSelect(value); }}
              options={filteredProducts}
              placeholder={common.product_name || "Product Name"}
              disabled={filteredProducts.length === 0}
              loading={false}
            />
          </div>

          {/* 4. Ship By (Container) */}
          <div className="w-full min-w-0">
            <SearchableSelect 
              id="desktop-shipby-select"
              value={selectedShipBy}
              onChange={(value) => { analytics.field('ship_by', value); handleShipBySelect(value); }}
              options={shippingContainers}
              placeholder={!selectedProduct ? "Ship by" : containersLoading ? "Loading..." : shippingContainers.length === 0 ? "No containers" : "Ship by"}
              disabled={!selectedProduct || containersLoading || shippingContainers.length === 0}
              loading={containersLoading}
            />
          </div>

          {/* 5. Incoterm (FOB, CNF, CIF) */}
          <div className="w-full min-w-0">
            <SearchableSelect 
              id="desktop-term-select"
              value={selectedTerm}
              onChange={(value) => { analytics.field('incoterm', value); handleTermSelect(value); }}
              options={shippingTerms}
              placeholder={common.term || "Term"}
              disabled={!selectedProduct || !selectedShipBy || shippingTerms.length === 0}
              loading={false}
            />
          </div>

          {/* 6. POL (Port of Loading) */}
          <div className="w-full min-w-0">
            <SearchableSelect 
              id="desktop-pol-select"
              value={selectedPOL}
              onChange={(value) => { analytics.field('loading_port', value); handlePOLSelect(value); }}
              options={loadingPorts}
              placeholder={!selectedTerm ? "POL" : polLoading ? "Loading..." : loadingPorts.length === 0 ? "No POL" : "POL"}
              disabled={!selectedTerm || polLoading || loadingPorts.length === 0}
              loading={polLoading}
            />
          </div>

          {/* 7. POD (Port of Destination) */}
          <div className="w-full min-w-0">
            <SearchableSelect 
              id="desktop-pod-select"
              value={isPodRequired ? selectedPOD : ''}
              onChange={(value) => { analytics.field('destination_port', value); handlePODSelect(value); }}
              options={destinationPorts}
              placeholder={!isPodRequired ? "POD" : !selectedPOL ? "POD" : podLoading ? "Loading..." : destinationPorts.length === 0 ? "No POD" : "POD"}
              disabled={!isPodRequired || !selectedPOL || podLoading || destinationPorts.length === 0}
              loading={podLoading}
            />
          </div>
          
          {/* Static Column Headers - Hidden on Mobile */}
          <div className="hidden lg:flex flex-col w-full h-[45px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-card items-center justify-center text-zinc-700 dark:text-zinc-300 font-semibold text-xs lg:text-[12px] xl:text-sm px-1 text-center shadow-xs min-w-0 leading-tight select-none cursor-default">
            <span>Price</span>
            <span className="text-[12px] text-zinc-600 dark:text-zinc-400 leading-none mt-0.5">(PMT)</span>
          </div>
          <div className="hidden lg:flex w-full h-[45px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-card items-center justify-center text-zinc-700 dark:text-zinc-300 font-semibold text-xs lg:text-[12px] xl:text-sm px-1 text-center shadow-xs min-w-0 select-none cursor-default">
            Change
          </div>
          <div className="hidden lg:flex w-full h-[45px] rounded-lg border border-zinc-300 dark:border-zinc-700 bg-card items-center justify-center text-zinc-700 dark:text-zinc-300 font-semibold text-xs lg:text-[12px] xl:text-sm px-1 text-center shadow-xs min-w-0 select-none cursor-default">
            Chart
          </div>
          
          {/* Add Product Button */}
          <div className="w-full min-w-0 flex items-center justify-end">
            <ChartAddButton
              id="desktop-add-product-btn"
              onClick={handleAddProduct}
              disabled={!isAddProductEnabled}
              loading={isAdding}
              label="Add Product"
              tooltipText="Please select the options to add the product"
              variant="desktop"
            />
          </div>
        </div>

        {/* Data Rows */}
        <div className={`mt-0 lg:mt-2 ${!isFetchingFavorites && addedProducts.length === 0 ? 'lg:min-h-[220px]' : ''}`}>
          {isFetchingFavorites && addedProducts.length === 0 ? (
            <ProductChartsRowsSkeleton count={4} />
          ) : addedProducts.length === 0 ? (
            <>
              {/* Mobile/Tablet Compact Card Empty State */}
              <ChartMobileEmptyCard
                onClick={() => handleOpenMobileAdd()}
                icon="fa-solid fa-chart-area"
                badgeLabel="Watchlist"
                countLabel="0 Products"
                title="No Products Added"
                actionText="Add Product"
                description="Tap to search & add commodity to chart"
              />

              {/* Desktop Empty State with Interactive Step Pointers & Tutorial */}
              <div className="hidden lg:flex flex-col gap-3">
                {/* Step-by-Step Pointers Grid matching input columns with 100% exact alignment */}
                <div className={`grid ${gridCols} gap-1.5 px-0 border border-transparent`}>
                  {/* Col 1: Category (Optional Filter) */}
                  <div data-analytics-action="product_category"
                    onClick={() => document.getElementById('desktop-category-select')?.click()}
                    className={`group h-[74px] rounded-xl p-1.5  flex flex-col items-center justify-center text-center border select-none w-full min-w-0 overflow-hidden cursor-pointer transition-all ${
                      selectedCategory
                        ? 'bg-brand-green/10 dark:bg-brand-green/20 border-brand-green/30 text-brand-green dark:text-emerald-400'
                        : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 hover:border-brand-blue/60 hover:shadow-md text-zinc-600 dark:text-zinc-400 shadow-sm'
                    }`}
                  >
                    <div className="flex items-center justify-center gap-1 mb-0.5 shrink-0">
                      <i className={`fa-solid ${selectedCategory ? 'fa-check text-brand-green dark:text-emerald-400' : 'fa-filter text-blue-500/80'} text-[11px]`}></i>
                      <span className={`text-[9.5px] font-bold uppercase tracking-wider ${selectedCategory ? 'text-emerald-800 dark:text-emerald-300' : 'text-zinc-600 dark:text-zinc-400'}`}>Filter</span>
                    </div>
                    <div className="font-bold text-[11px] truncate w-full text-center px-0.5 leading-tight text-zinc-900 dark:text-zinc-100">
                      {selectedCategory ? (categories.find(c => String(c.id) === String(selectedCategory))?.name || 'Category') : 'Category'}
                    </div>
                    <div className={`text-[9.5px] mt-0.5 truncate w-full text-center px-0.5 leading-tight ${selectedCategory ? 'text-emerald-700 dark:text-emerald-400' : 'text-zinc-600 dark:text-zinc-400'}`}>
                      {selectedCategory ? '✓ Selected' : 'Optional filter'}
                    </div>
                  </div>

                  {/* Col 2: Country (Optional Filter) */}
                  <div data-analytics-action="product_country"
                    onClick={() => document.getElementById('desktop-country-select')?.click()}
                    className={`group h-[74px] rounded-xl p-1.5  flex flex-col items-center justify-center text-center border select-none w-full min-w-0 overflow-hidden cursor-pointer transition-all ${
                      selectedCountry
                        ? 'bg-brand-green/10 dark:bg-brand-green/20 border-brand-green/30 text-brand-green dark:text-emerald-400'
                        : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 hover:border-brand-blue/60 hover:shadow-md text-zinc-600 dark:text-zinc-400 shadow-sm'
                    }`}
                  >
                    <div className="flex items-center justify-center gap-1 mb-0.5 shrink-0">
                      <i className={`fa-solid ${selectedCountry ? 'fa-check text-brand-green dark:text-emerald-400' : 'fa-filter text-blue-500/80'} text-[11px]`}></i>
                      <span className={`text-[9.5px] font-bold uppercase tracking-wider ${selectedCountry ? 'text-emerald-800 dark:text-emerald-300' : 'text-zinc-600 dark:text-zinc-400'}`}>Filter</span>
                    </div>
                    <div className="font-bold text-[11px] truncate w-full text-center px-0.5 leading-tight text-zinc-900 dark:text-zinc-100">
                      {selectedCountry ? (countries.find(c => String(c.id) === String(selectedCountry))?.name || 'Country') : 'Country'}
                    </div>
                    <div className={`text-[9.5px] mt-0.5 truncate w-full text-center px-0.5 leading-tight ${selectedCountry ? 'text-emerald-700 dark:text-emerald-400' : 'text-zinc-600 dark:text-zinc-400'}`}>
                      {selectedCountry ? '✓ Selected' : 'Optional filter'}
                    </div>
                  </div>

                  {/* Col 3: Product Name (Required / Main Step) */}
                  <div data-analytics-action="product_select"
                    onClick={() => document.getElementById('desktop-product-select')?.click()}
                    className={`group h-[74px] rounded-xl p-1 flex items-center justify-center border select-none w-full min-w-0 overflow-hidden cursor-pointer transition-all ${
                      !selectedProduct
                        ? 'bg-blue-50 dark:bg-blue-900/20 border-brand-blue text-brand-blue shadow-md ring-2 ring-brand-blue/20 hover:bg-blue-100 dark:hover:bg-blue-900/40'
                        : 'bg-brand-green/10 dark:bg-brand-green/20 border-brand-green/30 text-brand-green dark:text-emerald-400'
                    }`}
                  >
                    <div className="shrink-0 px-1 flex items-center justify-center">
                      <i className={`fa-solid ${selectedProduct ? 'fa-check text-brand-green dark:text-emerald-400' : 'fa-arrow-up animate-bounce text-brand-blue'} text-[18px]`}></i>
                    </div>
                    <div className="flex flex-col items-center justify-center flex-1 min-w-0 pr-1">
                      <div className="flex items-center justify-center gap-1 mb-0.5 shrink-0">
                        <span className={`text-[9px] font-bold uppercase tracking-wider ${!selectedProduct ? 'text-brand-blue' : 'text-emerald-800 dark:text-emerald-300'}`}>
                          Step 1: Product
                        </span>
                      </div>
                      <div className="font-bold text-[11px] w-full text-center leading-tight line-clamp-2 break-words text-zinc-900 dark:text-zinc-100">
                        {selectedProduct ? (filteredProducts.find(p => String(p.id) === String(selectedProduct))?.name || 'Product') : 'Select Product'}
                      </div>
                    </div>
                  </div>

                  {/* Col 4: Ship By (Step 2) */}
                  <div data-analytics-action="product_container"
                    title={!selectedProduct ? "Please select Product first to unlock" : ""}
                    onClick={() => {
                      if (selectedProduct) document.getElementById('desktop-shipby-select')?.click();
                      else document.getElementById('desktop-product-select')?.click();
                    }}
                    className={`group h-[74px] rounded-xl p-1 flex items-center justify-center border select-none w-full min-w-0 overflow-hidden transition-all ${
                      !selectedProduct 
                        ? 'opacity-80 cursor-not-allowed bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 shadow-sm'
                        : !selectedShipBy
                          ? 'cursor-pointer bg-blue-50 dark:bg-blue-900/20 border-brand-blue text-brand-blue shadow-md ring-2 ring-brand-blue/20 hover:bg-blue-100 dark:hover:bg-blue-900/40'
                          : 'cursor-pointer bg-brand-green/10 dark:bg-brand-green/20 border-brand-green/30 text-brand-green dark:text-emerald-400'
                    }`}
                  >
                    <div className="shrink-0 px-1 flex items-center justify-center">
                      <i className={`fa-solid ${selectedShipBy ? 'fa-check text-brand-green dark:text-emerald-400' : selectedProduct ? 'fa-arrow-up animate-bounce text-brand-blue' : 'fa-lock text-zinc-500 dark:text-zinc-400'} text-[18px]`}></i>
                    </div>
                    <div className="flex flex-col items-center justify-center flex-1 min-w-0 pr-1">
                      <div className="flex items-center justify-center gap-1.5 mb-1 shrink-0">
                        <span className={`text-[9px] font-bold uppercase tracking-wider ${!selectedProduct ? 'text-zinc-600 dark:text-zinc-400' : !selectedShipBy ? 'text-brand-blue' : 'text-emerald-800 dark:text-emerald-300'}`}>Step 2</span>
                      </div>
                      <div className={`font-bold text-[11px] w-full text-center leading-tight line-clamp-2 break-words ${!selectedProduct ? 'text-zinc-600 dark:text-zinc-400' : 'text-zinc-900 dark:text-zinc-100'}`}>
                        {selectedShipBy ? (shippingContainers.find(c => String(c.id) === String(selectedShipBy))?.title || 'Container') : 'Select Container'}
                      </div>
                    </div>
                  </div>

                  {/* Col 5: Term (Step 3) */}
                  <div data-analytics-action="product_incoterm"
                    title={!selectedShipBy ? "Please select Container first to unlock" : ""}
                    onClick={() => {
                      if (selectedShipBy) document.getElementById('desktop-term-select')?.click();
                    }}
                    className={`group h-[74px] rounded-xl p-1 flex items-center justify-center border select-none w-full min-w-0 overflow-hidden transition-all ${
                      !selectedShipBy 
                        ? 'opacity-80 cursor-not-allowed bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 shadow-sm'
                        : !selectedTerm
                          ? 'cursor-pointer bg-blue-50 dark:bg-blue-900/20 border-brand-blue text-brand-blue shadow-md ring-2 ring-brand-blue/20 hover:bg-blue-100 dark:hover:bg-blue-900/40'
                          : 'cursor-pointer bg-brand-green/10 dark:bg-brand-green/20 border-brand-green/30 text-brand-green dark:text-emerald-400'
                    }`}
                  >
                    <div className="shrink-0 px-1 flex items-center justify-center">
                      <i className={`fa-solid ${selectedTerm ? 'fa-check text-brand-green dark:text-emerald-400' : selectedShipBy ? 'fa-arrow-up animate-bounce text-brand-blue' : 'fa-lock text-zinc-500 dark:text-zinc-400'} text-[18px]`}></i>
                    </div>
                    <div className="flex flex-col items-center justify-center flex-1 min-w-0 pr-1">
                      <div className="flex items-center justify-center gap-1.5 mb-1 shrink-0">
                        <span className={`text-[9px] font-bold uppercase tracking-wider ${!selectedShipBy ? 'text-zinc-600 dark:text-zinc-400' : !selectedTerm ? 'text-brand-blue' : 'text-emerald-800 dark:text-emerald-300'}`}>Step 3</span>
                      </div>
                      <div className={`font-bold text-[11px] w-full text-center leading-tight line-clamp-2 break-words ${!selectedShipBy ? 'text-zinc-600 dark:text-zinc-400' : 'text-zinc-900 dark:text-zinc-100'}`}>
                        {selectedTerm ? (shippingTerms.find(t => String(t.id) === String(selectedTerm))?.title || 'Term') : 'Select Term'}
                      </div>
                    </div>
                  </div>

                  {/* Col 6: POL (Step 4) */}
                  <div data-analytics-action="product_loading_port"
                    title={!selectedTerm ? "Please select Term first to unlock" : ""}
                    onClick={() => {
                      if (selectedTerm) document.getElementById('desktop-pol-select')?.click();
                    }}
                    className={`group h-[74px] rounded-xl p-1 flex items-center justify-center border select-none w-full min-w-0 overflow-hidden transition-all ${
                      !selectedTerm 
                        ? 'opacity-80 cursor-not-allowed bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 shadow-sm'
                        : !selectedPOL
                          ? 'cursor-pointer bg-blue-50 dark:bg-blue-900/20 border-brand-blue text-brand-blue shadow-md ring-2 ring-brand-blue/20 hover:bg-blue-100 dark:hover:bg-blue-900/40'
                          : 'cursor-pointer bg-brand-green/10 dark:bg-brand-green/20 border-brand-green/30 text-brand-green dark:text-emerald-400'
                    }`}
                  >
                    <div className="shrink-0 px-1 flex items-center justify-center">
                      <i className={`fa-solid ${selectedPOL ? 'fa-check text-brand-green dark:text-emerald-400' : selectedTerm ? 'fa-arrow-up animate-bounce text-brand-blue' : 'fa-lock text-zinc-500 dark:text-zinc-400'} text-[18px]`}></i>
                    </div>
                    <div className="flex flex-col items-center justify-center flex-1 min-w-0 pr-1">
                      <div className="flex items-center justify-center gap-1.5 mb-1 shrink-0">
                        <span className={`text-[9px] font-bold uppercase tracking-wider ${!selectedTerm ? 'text-zinc-600 dark:text-zinc-400' : !selectedPOL ? 'text-brand-blue' : 'text-emerald-800 dark:text-emerald-300'}`}>Step 4</span>
                      </div>
                      <div className={`font-bold text-[11px] w-full text-center leading-tight line-clamp-2 break-words ${!selectedTerm ? 'text-zinc-600 dark:text-zinc-400' : 'text-zinc-900 dark:text-zinc-100'}`}>
                        {selectedPOL ? (loadingPorts.find(p => String(p.id) === String(selectedPOL))?.name || 'POL') : 'Select Port'}
                      </div>
                    </div>
                  </div>

                  {/* Col 7: POD (Step 5) */}
                  <div data-analytics-action="product_destination_port"
                    title={!isPodRequired ? "Not required for selected term" : !selectedPOL ? "Please select POL first to unlock" : ""}
                    onClick={() => {
                      if (isPodRequired && selectedPOL) document.getElementById('desktop-pod-select')?.click();
                    }}
                    className={`group h-[74px] rounded-xl p-1 flex items-center justify-center border select-none w-full min-w-0 overflow-hidden transition-all ${
                      !isPodRequired
                        ? 'opacity-80 cursor-not-allowed bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 shadow-sm'
                        : !selectedPOL 
                          ? 'opacity-80 cursor-not-allowed bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 shadow-sm'
                          : !selectedPOD
                            ? 'cursor-pointer bg-blue-50 dark:bg-blue-900/20 border-brand-blue text-brand-blue shadow-md ring-2 ring-brand-blue/20 hover:bg-blue-100 dark:hover:bg-blue-900/40'
                            : 'cursor-pointer bg-brand-green/10 dark:bg-brand-green/20 border-brand-green/30 text-brand-green dark:text-emerald-400'
                    }`}
                  >
                    <div className="shrink-0 px-1 flex items-center justify-center">
                      <i className={`fa-solid ${!isPodRequired ? 'fa-minus text-zinc-500 dark:text-zinc-400' : selectedPOD ? 'fa-check text-brand-green dark:text-emerald-400' : selectedPOL ? 'fa-arrow-up animate-bounce text-brand-blue' : 'fa-lock text-zinc-500 dark:text-zinc-400'} text-[18px]`}></i>
                    </div>
                    <div className="flex flex-col items-center justify-center flex-1 min-w-0 pr-1">
                      <div className="flex items-center justify-center gap-1.5 mb-1 shrink-0">
                        <span className={`text-[9px] font-bold uppercase tracking-wider ${!isPodRequired || (!selectedPOL && isPodRequired) ? 'text-zinc-600 dark:text-zinc-400' : !selectedPOD ? 'text-brand-blue' : 'text-emerald-800 dark:text-emerald-300'}`}>{!isPodRequired ? 'POD' : 'Step 5'}</span>
                      </div>
                      <div className={`font-bold text-[11px] w-full text-center leading-tight line-clamp-2 break-words ${!isPodRequired || (!selectedPOL && isPodRequired) ? 'text-zinc-600 dark:text-zinc-400' : 'text-zinc-900 dark:text-zinc-100'}`}>
                        {!isPodRequired ? 'N/A' : selectedPOD ? (destinationPorts.find(p => String(p.id) === String(selectedPOD))?.name || 'POD') : 'Destination Port'}
                      </div>
                    </div>
                  </div>

                  <div style={{ gridColumn: 'span 3 / span 3' }} className="h-[74px] rounded-xl p-1.5 flex flex-col items-center justify-center text-center border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900/50 text-zinc-600 dark:text-zinc-400 select-none w-full min-w-0 overflow-hidden">
                    <div className="flex items-center justify-center gap-2 mb-1 shrink-0">
                      <i className="fa-solid fa-chart-line text-zinc-500 dark:text-zinc-400 text-[13px]"></i>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">Market Data</span>
                    </div>
                    <div className="font-bold text-[12px] truncate w-full text-center px-1 leading-tight text-zinc-700 dark:text-zinc-300">
                      Price, Trend & Chart
                    </div>
                    <div className="text-[10px] text-zinc-600 dark:text-zinc-400 mt-1 truncate w-full text-center px-1 leading-tight">
                      Real-time analytics
                    </div>
                  </div>

                  <div data-analytics-action="add_product"
                    title={!isAddProductEnabled ? "Please complete all steps to unlock" : ""}
                    onClick={() => {
                      if (isAddProductEnabled) handleAddProduct();
                      else trackMarketAction(market, 'add_submit', { action_value: 'incomplete_form', outcome: 'blocked' });
                    }}
                    className={`group h-[74px] rounded-xl p-1 flex items-center justify-center border select-none w-full min-w-0 overflow-hidden transition-all ${
                      !isAddProductEnabled
                        ? 'opacity-80 cursor-not-allowed bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 shadow-sm'
                        : 'cursor-pointer bg-primary-gradient text-white border-none shadow-md hover:shadow-lg active:scale-[0.98]'
                    }`}
                  >
                    <div className="shrink-0 px-1 flex items-center justify-center">
                      <i className={`fa-solid ${isAddProductEnabled ? 'fa-arrow-up animate-bounce text-white' : 'fa-lock text-zinc-500 dark:text-zinc-400'} text-[18px]`}></i>
                    </div>
                    <div className="flex flex-col items-center justify-center flex-1 min-w-0 pr-1">
                      <div className="flex items-center justify-center gap-1 mb-0.5 shrink-0">
                        <span className={`text-[9px] font-bold uppercase tracking-wider ${isAddProductEnabled ? 'text-white' : 'text-zinc-600 dark:text-zinc-400'}`}>Final</span>
                      </div>
                      <div className={`font-bold text-[11px] w-full text-center leading-tight line-clamp-2 break-words ${isAddProductEnabled ? 'text-white' : 'text-zinc-600 dark:text-zinc-400'}`}>
                        Add Product
                      </div>
                    </div>
                  </div>
                </div>

                {/* Visual Tutorial Showcase Card */}
                <div className="bg-card rounded-xl p-4 shadow-sm border border-border flex flex-col md:flex-row items-center justify-between gap-4 mt-2">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 shrink-0 rounded-full bg-blue-500/10 text-brand-blue flex items-center justify-center text-xl">
                      <i className="fa-solid fa-chart-pie"></i>
                    </div>
                    <div>
                      <h3 className="font-bold text-[15px] text-zinc-900 dark:text-zinc-100 mb-1">
                        Track Real-Time Market Prices
                      </h3>
                      <p className="text-[13px] text-foreground/75 leading-relaxed max-w-3xl">
                        Add commodities to your watchlist to track live PMT prices, daily trends, and historical charts. Stay ahead of market fluctuations and make data-driven decisions effortlessly!
                      </p>
                    </div>
                  </div>
                  
                  {/* Progress pill */}
                  <div className="flex items-center gap-2 shrink-0 bg-background px-3.5 py-2 rounded-lg border border-border">
                    <i className="fa-solid fa-layer-group text-sm text-brand-blue"></i>
                    <span className="text-sm font-semibold text-foreground/80">
                      {isAddProductEnabled ? 'Ready to add 🚀' : !selectedProduct ? 'Select a product to start' : !selectedShipBy ? 'Select Container' : !selectedTerm ? 'Select Incoterm' : 'Select Ports'}
                    </span>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-[7px] lg:gap-2 mt-0.5 lg:mt-1">
              {(isHomePage ? addedProducts.slice(0, 4) : addedProducts).map((item, index) => {
                const changeVal = Number(item.change) || 0;
                const isPositive = changeVal >= 0;
                const desktopRowBg = 'bg-card hover:bg-muted';
                
                return (
                  <div 
                    key={item.id || index}
                    onMouseEnter={() => { if (item.chartStatus) prefetchPriceHistory(item.id, lang, false); }}
                    onTouchStart={() => { if (item.chartStatus) prefetchPriceHistory(item.id, lang, false); }}
                  >
                    {/* Mobile/Tablet Card Layout */}
                    <SwipeableCard 
                      onDelete={() => confirmDelete(item.id)}
                      onChart={item.chartStatus ? () => openBottomSheet(item.id, 'Overview') : undefined}
                    >
                      <ChartMobileItemCard
                        row1Left={
                          <>
                            {item.countryFlag && <FlagIcon src={getFlagUrl(item.countryFlag)} alt={`${item.country} Flag`} title={`${item.country} Flag`} className="w-[16px] h-[12px]" />}
                            <span>{item.country}</span>
                          </>
                        }
                        row1Right={
                          <>
                            <span>{item.pod && item.pod !== 'N/A' ? 'POD' : 'POL'}: {item.pod && item.pod !== 'N/A' ? item.pod : item.pol}</span>
                            {(item.pod && item.pod !== 'N/A' ? item.podFlag : item.polFlag) && <FlagIcon src={getFlagUrl(item.pod && item.pod !== 'N/A' ? item.podFlag : item.polFlag)} alt={`${item.pod && item.pod !== 'N/A' ? item.pod : item.pol} Flag`} title={`${item.pod && item.pod !== 'N/A' ? item.pod : item.pol} Flag`} className="w-[16px] h-[12px]" />}
                          </>
                        }
                        title={item.product}
                        priceDisplay={`${item.term}: $${item.price}`}
                        onCardClick={() => {
                          if (item.chartStatus) {
                            openBottomSheet(item.id, 'Overview');
                          } else {
                            trackMarketAction(market, 'card_options', { product_id: catalogId(item.productId) });
                            setSelectedOptionsItem(item);
                          }
                        }}
                        onOptionsClick={() => {
                          trackMarketAction(market, 'card_options', { product_id: catalogId(item.productId) });
                          setSelectedOptionsItem(item);
                        }}
                        row3Left={`POL: ${item.pol}`}
                        row3Middle={`(${item.shipBy} - PMT)`}
                        changeValue={item.change}
                        isPositive={isPositive}
                      />
                    </SwipeableCard>

                    {/* Desktop Row Layout */}
                    <div 
                      onMouseEnter={() => { if (item.chartStatus) prefetchPriceHistory(item.id, lang, false); }}
                      className={`hidden lg:grid ${gridCols} gap-1.5 items-center py-3 rounded-lg ${desktopRowBg} shadow-xs border border-border hover:shadow-sm text-[13px] xl:text-[16px] font-semibold px-0`}
                    >
                      <div className="truncate text-foreground/90 min-w-0 pl-3" title={item.category}>{item.category}</div>
                      <div className="flex items-center gap-2 truncate text-foreground/90 min-w-0" title={item.country}>
                        {item.countryFlag && <FlagIcon src={getFlagUrl(item.countryFlag)} alt={`${item.country} Flag`} title={`${item.country} Flag`} className="w-5 h-3.5 shrink-0 border border-border" />}
                        <span className="truncate min-w-0">{item.country}</span>
                      </div>
                      <div className="truncate text-foreground/90 min-w-0 font-bold" title={item.product}>{item.product}</div>
                      <div className="text-center truncate text-foreground/80 min-w-0 font-medium w-full" title={item.shipBy}>{item.shipBy}</div>
                      <div className="text-center truncate text-foreground/80 min-w-0 font-medium w-full" title={item.term}>{item.term}</div>
                      <div className="flex items-center gap-2 pl-[2px] truncate text-foreground/90 min-w-0 font-medium" title={item.pol}>
                        {item.polFlag && <FlagIcon src={getFlagUrl(item.polFlag)} alt={`${item.pol} Flag`} title={`${item.pol} Flag`} className="w-5 h-3.5 shrink-0 border border-border" />}
                        <span className="truncate min-w-0">{item.pol}</span>
                      </div>
                      <div className="flex items-center gap-2 pl-[2px] truncate text-foreground/90 min-w-0 font-medium" title={item.pod}>
                        {item.podFlag && <FlagIcon src={getFlagUrl(item.podFlag)} alt={`${item.pod || 'POD'} Flag`} title={`${item.pod || 'POD'} Flag`} className="w-5 h-3.5 shrink-0 border border-border" />}
                        <span className="truncate min-w-0">{item.pod || '-'}</span>
                      </div>
                      <div className="w-full flex items-center justify-center text-center font-bold text-brand-blue dark:text-blue-400 text-[14px] xl:text-[18px] min-w-0" title={`$${item.price}`}>${item.price}</div>
                      <div className={`w-full text-center font-bold flex items-center justify-center gap-1 min-w-0 text-[13px] xl:text-[16px] ${isPositive ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`} title={`${changeVal}$`}>
                        <i className={`fa-solid ${isPositive ? 'fa-caret-up' : 'fa-caret-down'} text-xs`}></i>
                        <span className="truncate">{isPositive ? `+${changeVal}$` : `${changeVal}$`}</span>
                      </div>
                      <div 
                        role="button"
                        tabIndex={item.chartStatus ? 0 : -1}
                        aria-label={item.chartStatus ? `View ${item.product} chart` : "Chart not available"}
                        className={`w-full flex items-center justify-center text-center transition-transform min-w-0 ${item.chartStatus ? 'cursor-pointer hover:scale-110' : 'cursor-not-allowed opacity-50'}`}
                        onClick={() => { if (item.chartStatus) openBottomSheet(item.id); }}
                        onKeyDown={(e) => { if (item.chartStatus && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openBottomSheet(item.id); } }}
                        title={item.chartStatus ? "View Product Chart" : "Chart Not Available"}
                      >
                        <i className={`fa-solid fa-chart-area text-[16px] xl:text-[18px] ${item.chartStatus ? 'text-brand-blue dark:text-blue-400' : 'text-zinc-400'}`}></i>
                      </div>
                      <div className="flex items-center justify-end gap-2.5 min-w-0 pr-3">
                        <ChartActionButton
                          onClick={(e) => handleBuySellClick(item, e)}
                          userType={userType}
                          mode="product"
                          isLoading={isActionLoading && actionItemId === item.id}
                        />
                        <ChartDeleteButton
                          onClick={() => confirmDelete(item.id)}
                          title="Delete product"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

        {/* Global Actions Bar */}
        <div className="w-full flex items-center justify-between gap-2 sm:gap-3 mt-1.5 sm:mt-2 pointer-events-auto">
          
          {/* Left Action (Inquiry/Offer) */}
          <button 
            type="button"
            onClick={onFreshInquiry ? () => onFreshInquiry('product') : handleGlobalInquiryClick}
            className="flex-1 min-w-0 lg:flex-none lg:w-auto inline-flex items-center justify-center gap-1.5 h-[42px] px-3 sm:px-5 bg-card hover:bg-primary hover:border-primary hover:text-white border border-border text-foreground font-bold rounded-xl text-xs sm:text-sm shadow-sm hover:shadow-md transition-colors cursor-pointer select-none"
          >        
             <span className="truncate whitespace-nowrap">{productInquiryLabel}</span>
             <i className="fa-solid fa-arrow-right text-[10px] sm:text-xs shrink-0 hidden min-[360px]:inline-block"></i>
          </button>

          {/* Center Action (Disclaimer Icon & Desktop Actions) */}
          <div className="flex items-center justify-center gap-2 sm:gap-4 relative px-1 sm:px-2 shrink-0">
            {/* Desktop Add Product Button - Left of Exclamation if View All is on Right */}
            <button 
              type="button"
              onClick={() => handleOpenMobileAdd()}
              disabled={isCheckingLimit}
              className="hidden lg:inline-flex items-center justify-center h-[42px] px-4 py-2 sm:px-5 sm:py-2.5 bg-brand-green hover:bg-brand-green-hover text-white font-bold rounded-xl text-xs sm:text-sm shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all whitespace-nowrap cursor-pointer active:scale-[0.98] disabled:opacity-70 disabled:pointer-events-none"
            >
              {isCheckingLimit ? (
                <span className="flex items-center justify-center gap-1.5 leading-none">
                  <i className="fa-solid fa-circle-notch fa-spin text-xs"></i>
                  <span>{common?.adding || 'Checking...'}</span>
                </span>
              ) : (
                <span className="flex items-center justify-center gap-1.5 leading-none">
                  <i className="fa-solid fa-plus text-xs"></i>
                  <span>Add Product</span>
                </span>
              )}
            </button>

            <button 
              type="button"
              onClick={handleDisclaimerClick} 
              aria-label="Standard Market Rate Disclaimer"
              className="text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white bg-muted/60 hover:bg-muted border border-border/80 flex items-center justify-center transition-colors w-9 h-[42px] sm:w-10 rounded-xl cursor-pointer"
            >
              <i className="fa-solid fa-triangle-exclamation text-[19px]"></i>
            </button>

            {/* View All Button - Desktop Only */}
            {isHomePage && addedProducts.length > 4 && (
              <button 
                type="button"
                onPointerEnter={() => { try { router.prefetch(`/${lang}/product-charts`); } catch {} }}
                onTouchStart={() => { try { router.prefetch(`/${lang}/product-charts`); } catch {} }}
                onClick={() => {
                  trackMarketAction(market, 'view_all');
                  setLastHomeSection('market-watchlist');
                  router.push(`/${lang}/product-charts`);
                }}
                className="hidden lg:inline-flex items-center justify-center h-[42px] px-4 py-2 sm:px-5 sm:py-2.5 bg-card hover:bg-primary hover:border-primary hover:text-white border border-border text-foreground font-bold rounded-xl text-xs sm:text-sm shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all whitespace-nowrap cursor-pointer active:scale-95"
              >
                View All
              </button>
            )}

            {showDisclaimer && (
              <div className={`absolute ${disclaimerPos === 'top' ? 'bottom-[calc(100%+12px)] lg:mb-3' : 'top-[calc(100%+12px)] lg:mt-3'} z-50 w-[280px] sm:w-[320px] left-1/2 -translate-x-1/2 bg-card border border-brand-blue rounded-xl p-4 shadow-2xl animate-in fade-in zoom-in-95`}>
                {/* Triangle pointer */}
                <div className={`absolute ${disclaimerPos === 'top' ? '-bottom-[7px]' : '-top-[7px]'} left-1/2 -translate-x-1/2 w-[14px] h-[14px] bg-card ${disclaimerPos === 'top' ? 'border-b border-r' : 'border-t border-l'} border-brand-blue transform rotate-45`}></div>
                
                <h3 className="text-foreground text-center font-semibold text-[16px] mb-3">Standard Market Rate</h3>
                <p className="text-zinc-600 dark:text-zinc-300 text-[13px] leading-relaxed text-justify mb-4">
                  The displayed prices/rates reflect standard market rates between buyers and sellers which may or may not buy or sell at. They are subject to reconfirmation as per AgriGuru’s Terms, conditions.
                </p>
                <div className="border-t border-border pt-3 text-center">
                  <button 
                    onClick={() => setShowDisclaimer(false)}
                    className="text-brand-blue font-bold text-[15px] hover:text-blue-500"
                  >
                    Got it
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Action (Add Product) - Mobile Only */}
          <div className="flex-1 min-w-0 lg:hidden">
            <ChartAddButton
              onClick={() => handleOpenMobileAdd()}
              loading={isCheckingLimit}
              label="Add Product"
              variant="mobile-sticky"
              className="!max-w-none !w-full h-[42px] flex items-center justify-center m-0 py-0 !rounded-xl !text-xs sm:!text-sm font-bold whitespace-nowrap shadow-sm hover:shadow-md transition-all active:scale-[0.98]"
            />
          </div>

          {/* Right Action (Freight Inquiry) - Desktop Only */}
          <button 
            type="button"
            onClick={onFreshInquiry ? () => onFreshInquiry('freight') : () => document.getElementById('freight-section')?.scrollIntoView({ behavior: 'smooth' })}
            className="hidden lg:inline-flex items-center justify-center h-[42px] px-4 py-2 sm:px-5 sm:py-2.5 bg-card hover:bg-primary hover:border-primary hover:text-white border border-border text-foreground font-bold rounded-xl text-xs sm:text-sm shadow-sm hover:shadow-md transition-colors whitespace-nowrap"
          >
            Freight Inquiry <i className="fa-solid fa-arrow-right ml-2 text-[10px] sm:text-xs"></i>
          </button>
        </div>
      </div>
      {/* Delete Confirmation Popup */}
      <DeleteConfirmModal
        isOpen={deleteConfirmId !== null}
        onClose={() => setDeleteConfirmId(null)}
        onConfirm={() => deleteConfirmId && handleDelete(deleteConfirmId)}
        title="Delete Product"
        description="Are you sure you want to delete this product?"
      />

      {/* Action Indication Popup */}
      <ActionIndicationModal
        isOpen={actionIndication !== null && actionIndication.isOpen}
        onClose={() => setActionIndication(null)}
        onConfirm={() => {
          setActionIndication(null);
          if (actionIndication?.indication === 'NOT_VERIFIED' || actionIndication?.indication === 'KYC_REQUIRED') {
            router.push(`/${lang}/profile`);
          } else {
            const status = getMembershipStatus(null, lang);
            router.push(status.redirectUrl);
          }
        }}
        title="Action Required"
        description={actionIndication?.message}
        indicationText={
          actionIndication?.indication === 'NOT_VERIFIED' || actionIndication?.indication === 'KYC_REQUIRED'
            ? 'Submit Documents'
            : getMembershipStatus(null, lang).buttonText
        }
        type="warning"
      />

      {/* Bottom Sheet for Mobile Actions */}
      {activeBottomSheetId !== null && (() => {
        const activeItem = addedProducts.find(p => String(p.id) === String(activeBottomSheetId));
        if (!activeItem) return null;
        return (
          <ChartBottomSheetContainer 
            activeItem={activeItem}
            analyticsMarket={market}
            onClose={closeBottomSheet} 
            userType={userType} 
            defaultFullScreen={isInitialFullScreen}
            lang={lang}
            initialTab={selectedInitialTab}
            swipeText="Swipe up for Commodity Details"
          />
        );
      })()}

      {/* 3-Dots Options Bottom Sheet for Swipable Cards */}
      <ChartCardOptionsBottomSheet
        isOpen={selectedOptionsItem !== null}
        onClose={() => setSelectedOptionsItem(null)}
        itemType="product"
        userType={userType}
        onSelectOption={handleOptionSelect}
        isChartAvailable={Boolean(selectedOptionsItem?.chartStatus)}
        isActionLoading={isActionLoading && actionItemId === selectedOptionsItem?.id}
        cardNode={selectedOptionsItem && (() => {
          const item = selectedOptionsItem;
          const changeVal = Number(item.change) || 0;
          const isPositive = changeVal >= 0;
          return (
            <ChartMobileItemCard
              row1Left={
                <>
                  {item.countryFlag && <FlagIcon src={getFlagUrl(item.countryFlag)} alt={`${item.country} Flag`} title={`${item.country} Flag`} className="w-[16px] h-[12px]" />}
                  <span>{item.country}</span>
                </>
              }
              row1Right={
                <>
                  <span>{item.pod && item.pod !== 'N/A' ? 'POD' : 'POL'}: {item.pod && item.pod !== 'N/A' ? item.pod : item.pol}</span>
                  {(item.pod && item.pod !== 'N/A' ? item.podFlag : item.polFlag) && <FlagIcon src={getFlagUrl(item.pod && item.pod !== 'N/A' ? item.podFlag : item.polFlag)} alt={`${item.pod && item.pod !== 'N/A' ? item.pod : item.pol} Flag`} title={`${item.pod && item.pod !== 'N/A' ? item.pod : item.pol} Flag`} className="w-[16px] h-[12px]" />}
                </>
              }
              title={item.product}
              priceDisplay={`${item.term}: $${item.price}`}
              actionButton={
                <button
                  type="button"
                  onClick={() => setSelectedOptionsItem(null)}
                  className="w-8 h-8 flex items-center justify-center text-muted-foreground hover:text-foreground active:bg-muted rounded-full transition-colors cursor-pointer"
                  aria-label="Close options"
                >
                  <i className="fa-solid fa-xmark text-[16px]"></i>
                </button>
              }
              row3Left={`POL: ${item.pol}`}
              row3Middle={`(${item.shipBy} - PMT)`}
              changeValue={item.change}
              isPositive={isPositive}
            />
          );
        })()}
      />

      {/* Responsive Add Product Form Modal */}
      {showMobileAddForm && (
        <div ref={addFormRef}
          className="fixed inset-0 z-[700] flex flex-col lg:items-center lg:justify-center bg-background lg:bg-black/60 lg:backdrop-blur-xs p-0 lg:p-4 overscroll-contain"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeAddForm();
          }}
        >
          <div className="bg-background lg:bg-card w-full h-full lg:h-auto lg:max-h-[90vh] lg:max-w-[500px] lg:rounded-2xl lg:shadow-2xl lg:border lg:border-border flex flex-col my-0 lg:my-auto animate-in slide-in-from-bottom-2 lg:slide-in-from-bottom-0 lg:zoom-in-95 duration-200 overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 sm:px-5 sm:py-3.5 border-b border-border shrink-0 bg-background lg:bg-card">
              {/* Mobile back button */}
              <button 
                type="button"
                onClick={() => closeAddForm()}
                className="lg:hidden w-8 h-8 rounded-full bg-card border border-border text-foreground flex items-center justify-center transition-transform hover:bg-muted active:scale-95 shadow-xs cursor-pointer"
                aria-label="Back"
              >
                <i className="fa-solid fa-chevron-left text-[13px] pr-0.5"></i>
              </button>

              <h2 className="text-[17px] sm:text-[19px] font-bold">
                {'Add Product'.split(' ').map((word, index, arr) => (
                  <span key={index}>
                    <span className="bg-[image:var(--ag-gradient-heading)] bg-clip-text text-transparent">
                      {word}
                    </span>
                    {index < arr.length - 1 && ' '}
                  </span>
                ))}
              </h2>

              {/* Mobile Search Button */}
              <button 
                type="button"
                onClick={() => {
                  closeAddForm();
                  openHeaderSearch();
                }}
                className="lg:hidden w-8 h-8 rounded-full bg-card border border-border text-foreground flex items-center justify-center transition-transform hover:bg-muted active:scale-95 shadow-xs cursor-pointer"
                aria-label="Search"
              >
                <i className="fa-solid fa-magnifying-glass text-[13px]"></i>
              </button>

              {/* Desktop Close Button */}
              <button 
                type="button"
                onClick={() => closeAddForm()}
                className="hidden lg:flex w-8 h-8 rounded-full bg-muted hover:bg-muted-foreground/20 text-foreground items-center justify-center transition-colors cursor-pointer"
                aria-label="Close"
              >
                <i className="fa-solid fa-xmark text-sm sm:text-base"></i>
              </button>
            </div>

            {/* Form Fields */}
            <div id="mobile-add-form-scroll-container" className="flex-1 overflow-y-auto relative bg-background lg:bg-card scroll-smooth scroll-pb-32 lg:scroll-pb-10 custom-scrollbar">
              <div className="px-5 pt-3 pb-8 lg:pb-6 space-y-4 min-h-full flex flex-col">
                <div className="flex-1 space-y-4">
                {/* Category */}
                <div>
                  <label className="block text-foreground font-semibold mb-1.5 text-[14px]">Category</label>
                  <div className="mobile-add-select">
                    <SearchableSelect 
                      id="select-category"
                      value={selectedCategory} onChange={(value) => { analytics.field('category', value); handleCategorySelect(value); }} options={categories}
                      placeholder={common.select_category || "Select Category"} disabled={false} loading={false}
                      variant="mobile"
                    />
                  </div>
                </div>

                {/* Country */}
                <div>
                  <label className="block text-foreground font-semibold mb-1.5 text-[14px]">Country</label>
                  <div className="mobile-add-select">
                    <SearchableSelect 
                      id="select-country"
                      value={selectedCountry} onChange={(value) => { analytics.field('country', value); handleCountrySelect(value); }} options={countries}
                      placeholder={common.select_country || "Select Country"} disabled={countries.length === 0} loading={false}
                      variant="mobile"
                    />
                  </div>
                </div>

                {/* Product Name */}
                <div>
                  <label className="block text-foreground font-semibold mb-1.5 text-[14px]">Product Name</label>
                  <div className="mobile-add-select">
                    <SearchableSelect 
                      id="select-product"
                      value={selectedProduct} onChange={(value) => { analytics.field('product', value); handleProductSelect(value); }} options={filteredProducts}
                      placeholder={common.select_product || "Select Product"} disabled={filteredProducts.length === 0} loading={false}
                      variant="mobile"
                    />
                  </div>
                </div>

                {/* Ship by */}
                <div>
                  <label className="block text-foreground font-semibold mb-1.5 text-[14px]">Ship by</label>
                  <div className="mobile-add-select">
                    <SearchableSelect 
                      id="select-shipby"
                      value={selectedShipBy} onChange={(value) => { analytics.field('ship_by', value); handleShipBySelect(value); }} options={shippingContainers}
                      placeholder={!selectedProduct ? "Select Ship By" : containersLoading ? "Loading..." : shippingContainers.length === 0 ? "No containers" : "Select Ship By"}
                      disabled={!selectedProduct || containersLoading || shippingContainers.length === 0} loading={containersLoading}
                      variant="mobile"
                    />
                  </div>
                </div>

                {/* Term */}
                <div>
                  <label className="block text-foreground font-semibold mb-1.5 text-[14px]">Term</label>
                  <div className="mobile-add-select">
                    <SearchableSelect 
                      id="select-term"
                      value={selectedTerm} onChange={(value) => { analytics.field('incoterm', value); handleTermSelect(value); }} options={shippingTerms}
                      placeholder={common.select_incoterm || "Select Incoterm"} disabled={!selectedProduct || !selectedShipBy || shippingTerms.length === 0} loading={false}
                      menuPosition="top"
                      variant="mobile"
                    />
                  </div>
                </div>

                {/* Port */}
                <div>
                  <label className="block text-foreground font-semibold mb-1.5 text-[14px]">Port</label>
                  <div className="mobile-add-select">
                    <SearchableSelect 
                      id="select-port"
                      value={selectedPOL} onChange={(value) => { analytics.field('loading_port', value); handlePOLSelect(value); }} options={loadingPorts}
                      placeholder={!selectedTerm ? "Select Port" : polLoading ? "Loading..." : loadingPorts.length === 0 ? "No Port" : "Select Port"}
                      disabled={!selectedTerm || polLoading || loadingPorts.length === 0} loading={polLoading}
                      menuPosition="top"
                      variant="mobile"
                    />
                  </div>
                </div>

                {/* Destination Port */}
                <div>
                  <label className="block text-foreground font-semibold mb-1.5 text-[14px]">Destination Port</label>
                  <div className="mobile-add-select">
                    <SearchableSelect 
                      id="select-pod"
                      value={isPodRequired ? selectedPOD : ''} onChange={(value) => { analytics.field('destination_port', value); handlePODSelect(value); }} options={destinationPorts}
                      placeholder={!isPodRequired ? "Select Destination Port (N/A)" : !selectedPOL ? "Select Destination Port" : podLoading ? "Loading..." : destinationPorts.length === 0 ? "No Destination Port" : "Select Destination Port"}
                      disabled={!isPodRequired || !selectedPOL || podLoading || destinationPorts.length === 0} loading={podLoading}
                      menuPosition="top"
                      variant="mobile"
                    />
                  </div>
                </div>

                {/* Additional Product Info Notes */}
                {selectedProduct && (
                  <div id="mobile-add-product-note" className="mt-6 p-4 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800/30">
                    <div className="flex items-start gap-3">
                      <i className="fa-solid fa-circle-info text-blue-500 mt-1"></i>
                      <div className="space-y-1.5 flex-1">
                        {fetchedPackingTitle && (
                          <div className="text-sm">
                            <span className="font-semibold text-foreground/80">Packing Type: </span>
                            <span className="text-foreground/80">{fetchedPackingTitle}</span>
                          </div>
                        )}
                        <div className="text-sm">
                          <span className="font-semibold text-foreground/80">Product Price: </span>
                          <span className="text-foreground/80">USD/PMT</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            {/* Sticky Add Button */}
            <div className="sticky bottom-0 left-0 w-full px-6 py-4 border-t border-border bg-background lg:bg-card z-40 pb-safe shadow-[0_-10px_20px_-10px_rgba(0,0,0,0.1)]">
              <div className="flex justify-center">
                <ChartAddButton
                  onClick={async () => {
                    await handleAddProduct();
                    if (isAddProductEnabled) {
                      closeAddForm();
                    }
                  }}
                  disabled={!isAddProductEnabled}
                  loading={isAdding}
                  label="Add Product"
                  variant="mobile-overlay"
                />
              </div>
            </div>
          </div>
          </div>
          
          <style dangerouslySetInnerHTML={{__html: `
            .mobile-add-select .h-10 {
              height: 48px !important;
              border-radius: 10px !important;
              font-weight: 500 !important;
              border: none !important;
            }
            .mobile-add-select .h-10:not(.bg-\\[\\#1D92EB\\]) {
              background-color: var(--muted) !important;
              color: var(--muted-foreground) !important;
            }
            .dark .mobile-add-select .h-10:not(.bg-\\[\\#1D92EB\\]) {
              background-color: var(--muted) !important;
              color: var(--muted-foreground) !important;
            }
          `}} />
        </div>
      )}

      {/* Inquiry Modal */}
      <ChartProductInquiryModal 
        isOpen={isInquiryModalOpen}
        onClose={() => setIsInquiryModalOpen(false)}
        item={actionItem}
        lang={lang}
        onSuccess={() => trackMarketAction(market, 'inquiry_result', {
          outcome: 'success', action_value: inquiryAction, product_id: catalogId(actionItem?.productId),
        })}
        actionType={inquiryAction}
        packingTypes={inquiryData?.product?.packing_types || actionItem?.packingTypes || []}
        containers={inquiryData?.product?.containers || []}
        paymentTerms={inquiryData?.paymentTerms || []}
      />

      <ActionIndicationModal
        isOpen={isKYCModalOpen}
        onClose={() => {
          trackAddProductGate(addGate.current, 'closed');
          addGate.current = null;
          setIsKYCModalOpen(false);
        }}
        onConfirm={() => {
          setIsKYCModalOpen(false);
          trackAddProductGate(addGate.current, 'continue');
          router.push(kycRedirectUrl);
        }}
        title={kycTitle}
        description={kycMessage}
        indicationText={kycIndicationText}
        type="warning"
        secondaryActionText={kycSecondaryText}
        onSecondaryAction={kycSecondaryText ? () => {
          setIsKYCModalOpen(false);
          trackAddProductGate(addGate.current, 'login');
          router.push(kycSecondaryUrl || `/${lang}/login`);
        } : undefined}
      />
    </>
  );
}


