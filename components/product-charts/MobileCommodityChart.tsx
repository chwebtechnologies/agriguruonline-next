'use client';

import { useMarketExposure } from '@/components/analytics/useMarketExposure';
import { trackFeatureEvent } from '@/lib/google-analytics';
import { catalogId, trackMarketAction, type MarketContext } from '@/lib/market-analytics';
import React, { useState, useEffect, useLayoutEffect, useMemo, memo, useRef, useCallback } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import Link from '@/components/ui/FastLink';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, Brush, CartesianGrid, ReferenceLine } from 'recharts';
import type { TooltipContentProps } from 'recharts';
import { getPriceHistoryAction, getProductDetailsAction, savePriceAlertAction, updatePriceAlertAction, getAlertSetupsAction, getAiPredictsAction, getFavoriteProductsAction, getPriceAnalysisDetailsAction, checkPriceAlertLimitAction, checkPriceAnalysisLimitAction } from '@/app/actions/charts';
import { getFavoritePortsAction } from '@/app/actions/freight';
import { decryptData } from '@/lib/crypto-utils';
import { ActionButton } from '@/components/ui/ActionButton';
import { ChartProductInquiryModal } from '@/components/marketed-products/ChartProductInquiryModal';
import { ActionIndicationModal } from '@/components/ui/charts/ActionIndicationModal';
import { getMembershipStatus } from '@/lib/membership-status';
import { fetchProductDetails, fetchShippingTerms, fetchPaymentTerms, checkKYCStatus, fetchFavoriteProductDetails } from '@/app/actions/product';
import { ProductAlertCard } from '@/components/alerts/ProductAlertCard';
import { FreightAlertCard } from '@/components/alerts/FreightAlertCard';
import { AIPredictProductCard } from '@/components/alerts/AIPredictProductCard';
import { AIPredictFreightCard } from '@/components/alerts/AIPredictFreightCard';
import { AIPredictReport } from '@/components/alerts/AIPredictReport';
import { toast } from 'sonner';
import { toBlob } from 'html-to-image';
import { PriceAnalysisStreamError, readPriceAnalysisStream } from '@/lib/price-analysis-stream';
import { tradingService } from '@/lib/api/trading.service';
import { useScrollLock } from '@/lib/scroll-lock';

export interface CommodityItemData {
  id: number | string;
  productId?: number | string;
  favoriteProductId?: number | string;
  favoritePortId?: number | string;
  favouritePortId?: number | string;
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
  polId?: string;
  podId?: string;
  termId?: string;
  shipById?: string;
}

interface PriceHistoryItem {
  date: string;
  price: number;
  timestamp?: number;
  product_comment?: string | null;
  freight_comment?: string | null;
  comment?: string | null;
  remarks?: string | null;
  formattedDate?: string;
  shortDate?: string;
  weekday?: string;
  changeVal?: number;
  changePct?: number;
}

function PriceTooltip({ active, payload }: TooltipContentProps) {
  const pt: PriceHistoryItem | undefined = payload[0]?.payload;
  if (!active || !pt) return null;

  const hasProductNote = Boolean(pt.product_comment);
  const hasFreightNote = Boolean(pt.freight_comment);
  const hasGeneralNote = Boolean(pt.comment && !pt.product_comment);

  return (
    <div className="bg-card text-foreground text-[11px] font-bold px-3 py-2 rounded-xl shadow-2xl border border-border max-w-[270px] z-50">
      <div className="flex items-center justify-between gap-3 text-foreground/75 text-[10px] font-normal">
        <span>{pt.formattedDate}</span>
        <span className="text-[13px] text-foreground font-black">${pt.price.toFixed(0)}</span>
      </div>

      {hasProductNote && (
        <div className="mt-1.5 pt-1.5 border-t border-border text-left">
          <div className="text-[9px] font-extrabold text-brand-blue uppercase tracking-wider flex items-center gap-1">
            <i className="fa-solid fa-wheat-awn text-[9px]"></i>
            <span>Product Note</span>
          </div>
          <div className="text-[11px] font-normal text-foreground/80 leading-snug mt-0.5">
            {pt.product_comment}
          </div>
        </div>
      )}

      {hasFreightNote && (
        <div className="mt-1.5 pt-1.5 border-t border-border text-left">
          <div className="text-[9px] font-extrabold text-brand-blue uppercase tracking-wider flex items-center gap-1">
            <i className="fa-solid fa-ship text-[9px]"></i>
            <span>Freight & Logistics</span>
          </div>
          <div className="text-[11px] font-normal text-foreground/80 leading-snug mt-0.5">
            {pt.freight_comment}
          </div>
        </div>
      )}

      {hasGeneralNote && (
        <div className="mt-1.5 pt-1.5 border-t border-border text-left text-[11px] font-normal text-foreground/80 leading-snug">
          {pt.comment}
        </div>
      )}
    </div>
  );
}

interface PriceHistoryApiResponse {
  message?: string;
  data?: {
    favourite_product?: any;
    alert_price_range?: {
      min: number;
      max: number;
    };
    price_history?: PriceHistoryItem[];
  };
}

// In-memory cache to guarantee instant / 0ms loading on repeat views or timeframe switches
const priceHistoryCache = new Map<string, {
  history: PriceHistoryItem[];
  apiDetails: any;
  alertPriceRange: { min: number; max: number } | null;
  fetchedAt: number;
}>();

const productDetailsCache = new Map<string, any>();

const AI_LOADING_MESSAGES = [
  'AgriGuru Online AI is analyzing chart patterns...',
  'Evaluating price momentum & historical trends...',
  'Reviewing the selected price range...',
  'Generating predictive commodity intelligence...',
];

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const fastFormatDate = (d: Date, curYear: number) => {
  const day = d.getDate();
  const month = MONTH_NAMES[d.getMonth()] || '';
  const year = d.getFullYear();
  const weekday = WEEKDAY_NAMES[d.getDay()] || '';
  const formattedDate = `${day} ${month} ${year}`;
  const shortDate = year === curYear ? `${day} ${month}` : `${month} '${String(year).slice(-2)}`;
  return { formattedDate, shortDate, weekday };
};

export const formatHistoryItem = (raw: any, curYear: number, isFreight: boolean): PriceHistoryItem => {
  const d = new Date(raw.date);
  const timestamp = isNaN(d.getTime()) ? Date.now() : d.getTime();
  const { formattedDate, shortDate, weekday } = fastFormatDate(d, curYear);
  return {
    ...raw,
    date: raw.date,
    timestamp,
    price: Number(Number(raw.price).toFixed(2)),
    formattedDate,
    shortDate,
    weekday,
    product_comment: raw.product_comment || raw.product_remarks || raw.productComment || (!isFreight ? (raw.comment || raw.remarks) : null) || null,
    freight_comment: raw.freight_comment || raw.freight_remarks || raw.freightComment || (isFreight ? (raw.comment || raw.remarks) : null) || null,
    comment: raw.comment || raw.remarks || raw.note || null,
    remarks: raw.remarks || null,
  };
};

/**
 * Pre-populates the in-memory cache on user interaction (e.g. card hover/touch),
 * guaranteeing instant 0ms chart opening.
 */
export const prefetchPriceHistory = async (id: string | number, lang: string = 'en', isFreight: boolean = false) => {
  if (!id) return;
  const cacheKey = `${isFreight ? 'freight_' : 'prod_'}${id}_${lang}`;
  if (priceHistoryCache.has(cacheKey)) return;
  try {
    const res = await getPriceHistoryAction(id, lang, isFreight ? 'freight' : 'product');
    let raw = res?.data?.price_history || res?.data?.history || res?.data?.freight_history;
    if (res?.data?.is_encrypted && typeof raw === 'string') {
      raw = decryptData(raw);
    }
    if (Array.isArray(raw) && raw.length > 0) {
      const curYear = new Date().getFullYear();
      const mapped = raw.map((item: any) => formatHistoryItem(item, curYear, isFreight));
      mapped.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      for (let i = 0; i < mapped.length; i++) {
        const cur = mapped[i];
        const prev = i > 0 ? mapped[i - 1] : null;
        cur.changeVal = prev ? Number((cur.price - prev.price).toFixed(2)) : 0;
        cur.changePct = prev && prev.price > 0 ? Number(((cur.changeVal / prev.price) * 100).toFixed(2)) : 0;
      }
      priceHistoryCache.set(cacheKey, {
        history: mapped,
        apiDetails: res.data.favourite_product || res.data.favourite_port || res.data.favourite_record || res.data.favourite_freight || null,
        alertPriceRange: res.data.alert_price_range || null,
        fetchedAt: Date.now(),
      });
    }
  } catch (e) {
    // Ignore background prefetch errors
  }
};

// Helper to parse quality specifications from HTML string
export const parseSpecifications = (html?: string) => {
  if (!html) return { tableData: [], otherData: [] };

  const decoded = html
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ');

  const textWithNewlines = decoded
    .replace(/<\/(p|div|li)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '');

  const items = textWithNewlines.split(/[,\n]/).map(s => s.trim()).filter(Boolean);

  const tableData: { key: string; value: string }[] = [];
  const otherData: string[] = [];

  items.forEach(item => {
    const cleanItem = item.replace(/,$/, '').trim();
    if (!cleanItem) return;

    const colonIndex = cleanItem.indexOf(':');
    if (colonIndex > 0) {
      const key = cleanItem.substring(0, colonIndex).trim();
      const value = cleanItem.substring(colonIndex + 1).trim();
      if (key && value) {
        tableData.push({ key, value });
        return;
      }
    }

    const match = cleanItem.match(/^([A-Za-z\s&/()]+?)\s+([\d.-]+%?.*)$/);
    if (match) {
      tableData.push({ key: match[1].trim(), value: match[2].trim() });
    } else {
      otherData.push(cleanItem);
    }
  });

  return { tableData, otherData };
};

export const normalizeStr = (str?: string | null): string => {
  if (!str) return '';
  return str
    .toLowerCase()
    .replace(/\bport\b/gi, '')
    .replace(/\bterminal\b/gi, '')
    .replace(/[^a-z0-9]/gi, '')
    .trim();
};

const chartSections: Record<string, string> = {
  Overview: 'overview',
  'Alert Setups': 'alert_setups',
  'AI Predict': 'ai_predict',
  Historical: 'historical',
  Specifications: 'specifications',
};

export default function MobileCommodityChart({
  item,
  analyticsMarket,
  analyticsMode,
  analyticsProductId,
  isFullScreen = false,
  onClose,
  userType,
  onDragStart,
  onDragMove,
  onDragEnd,
  lang = 'en',
  initialTab = 'Overview',
  initialExpandedPredictId,
  common = {},
  onFreightInquiry,
  initialPriceHistory,
  initialAlertRange,
  initialApiDetails,
}: {
  item: CommodityItemData;
  analyticsMarket?: MarketContext;
  analyticsMode?: 'overlay' | 'page';
  analyticsProductId?: string;
  isFullScreen?: boolean;
  onClose?: () => void;
  userType?: string | null;
  onDragStart?: (clientY: number) => void;
  onDragMove?: (clientY: number) => void;
  onDragEnd?: () => void;
  lang?: string;
  initialTab?: string;
  initialExpandedPredictId?: string;
  common?: any;
  onFreightInquiry?: (item: CommodityItemData) => void;
  initialPriceHistory?: PriceHistoryItem[];
  initialAlertRange?: { min: number; max: number } | null;
  initialApiDetails?: any;
}) {
  const router = useRouter();
  // Timeframe filters: 1W, 1M, 6M, 1Y, 5Y, ALL (Default is 1Y)
  const ranges = ['1W', '1M', '6M', '1Y', '5Y', 'ALL'] as const;
  type RangeType = typeof ranges[number];



  const [timeRange, setTimeRange] = useState<RangeType>('1Y');
  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [hoveredPoint, setHoveredPoint] = useState<PriceHistoryItem | null>(null);
  const [selectedCommentPoint, setSelectedCommentPoint] = useState<PriceHistoryItem | null>(null);
  const [showSpecsModal, setShowSpecsModal] = useState<boolean>(false);

  useScrollLock(showSpecsModal);
  const [historicalFilter, setHistoricalFilter] = useState<'all' | 'notes_only' | 'product_only' | 'freight_only'>('all');
  const [historicalSearch, setHistoricalSearch] = useState<string>('');

  const [showAlertInput, setShowAlertInput] = useState<boolean>(item.alertId ? true : (initialTab === 'Alert Setups'));
  const [alertInputValue, setAlertInputValue] = useState<string>(
    item.alertPrice
      ? String(item.alertPrice)
      : (item.price && !isNaN(Number(item.price)))
        ? String(Number(item.price))
        : ''
  );
  const [alertError, setAlertError] = useState<string>('');
  const [alertSuccess, setAlertSuccess] = useState<string>('');
  const [editingAlertId, setEditingAlertId] = useState<string | null>(item.alertId ? String(item.alertId) : null);

  // Buy/Sell Action States
  const [isInquiryModalOpen, setIsInquiryModalOpen] = useState(false);
  const [inquiryAction, setInquiryAction] = useState<'buy' | 'sell'>('buy');
  const [inquiryData, setInquiryData] = useState<any>(null);
  const [isKYCModalOpen, setIsKYCModalOpen] = useState(false);
  const [kycTitle, setKycTitle] = useState('Action Required');
  const [kycMessage, setKycMessage] = useState('');
  const [kycIndicationText, setKycIndicationText] = useState('Submit Documents');
  const [kycRedirectUrl, setKycRedirectUrl] = useState(`/${lang}/profile`);
  const [kycType, setKycType] = useState<'error' | 'warning' | 'info' | 'success'>('warning');
  const [kycIcon, setKycIcon] = useState<string | undefined>(undefined);
  const [kycSecondaryText, setKycSecondaryText] = useState<string | undefined>(undefined);
  const [kycSecondaryUrl, setKycSecondaryUrl] = useState<string | undefined>(undefined);
  const [isAlertLimitChecking, setIsAlertLimitChecking] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);

  const isFreight = useMemo(() => {
    const cat = String(item.category || '').toUpperCase();
    if (cat.includes('FREIGHT') || cat.includes('PORT')) return true;
    if (Boolean(item.pol && item.pod && !item.productId)) return true;
    if (String(item.product || '').toLowerCase().includes('freight')) return true;
    return false;
  }, [item.category, item.pol, item.pod, item.productId, item.product]);

  const chartRef = useRef<HTMLDivElement>(null);
  const chartSection = chartSections[activeTab] ?? 'overview';
  const publicProductId = catalogId(analyticsProductId ?? item.productId);
  useMarketExposure(chartRef, {
    surface: analyticsMarket?.surface ?? 'product_detail',
    tab: analyticsMarket?.market_tab ?? 'product_price',
    kind: 'chart_detail',
    chartSection, chartMode: analyticsMode, productId: publicProductId,
    covered: !analyticsMarket || isInquiryModalOpen || isKYCModalOpen || showSpecsModal,
    ignoreOverlay: analyticsMode === 'overlay',
  });

  const chartAction = useCallback((
    action: Parameters<typeof trackMarketAction>[1],
    actionValue?: string,
    outcome?: 'success' | 'failure' | 'blocked',
  ) => {
    if (analyticsMarket) trackMarketAction(analyticsMarket, action, {
      chart_section: chartSection, chart_mode: analyticsMode, product_id: publicProductId,
      action_value: actionValue, outcome,
    });
  }, [analyticsMarket, chartSection, analyticsMode, publicProductId]);

  function selectChartTab(tab: string) {
    if (tab !== activeTab) chartAction('chart_tab', chartSections[tab]);
    setActiveTab(tab);
  }

  function openSpecifications() {
    chartAction('specifications', 'open');
    setShowSpecsModal(true);
  }

  function selectHistoryFilter(filter: typeof historicalFilter) {
    if (filter !== historicalFilter) chartAction('history_filter', filter);
    setHistoricalFilter(filter);
  }

  const brushAnalyticsTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => {
    clearTimeout(searchTimer.current);
    clearTimeout(brushAnalyticsTimer.current);
  }, []);

  function changeHistorySearch(value: string) {
    clearTimeout(searchTimer.current);
    setHistoricalSearch(value);
    if (!value.trim()) {
      if (historicalSearch.trim()) chartAction('history_clear');
      return;
    }
    // A settled search is counted once. The user's search text is never passed to GA.
    searchTimer.current = setTimeout(() => chartAction('history_search'), 500);
  }

  const handleBuySellClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    chartAction('inquiry', isFreight ? 'freight' : userType === 'seller' ? 'sell' : 'buy');
    if (!userType) {
      router.push(`/${lang}/login`);
      return;
    }
    if (isFreight) {
      if (onFreightInquiry) {
        onFreightInquiry(item);
      } else {
        toast.info('Freight inquiry request initiated. Our logistics desk will get in touch.');
      }
      return;
    }
    if (isActionLoading) return;
    
    const action = userType === 'seller' ? 'sell' : 'buy';
    setInquiryAction(action);
    setIsActionLoading(true);

    try {
      const type = action === 'buy' ? 'BUYER' : 'SELLER';
      const favoriteId = item.favoriteProductId || item.id;
      const kycResponse = await checkKYCStatus(lang, type, favoriteId);
      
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
          setKycMessage(kycResponse.message || "You cannot proceed with this action.");
          if (indication === 'NOT_VERIFIED' && !isVerifiedInProfile) {
            setKycIndicationText('Submit Documents');
            setKycRedirectUrl(`/${lang}/profile`);
          } else {
            const status = getMembershipStatus(null, lang);
            setKycIndicationText(status.buttonText);
            setKycRedirectUrl(`/${lang}/membership`);
          }
          setIsKYCModalOpen(true);
          setIsActionLoading(false);
          return;
        }
      }
      
      const favProd = kycResponse?.data?.favorite_product;
      const nextBtnPackingTypes = favProd?.product?.packing_types || favProd?.packing_types || kycResponse?.data?.packing_types || [];
      const resolvedProductId = favProd?.product?.id || favProd?.product_id || apiProduct?.product?.id || apiProduct?.product_id || item.productId || '';
      const resolvedShipById = favProd?.shipping_container?.id || item.shipById || apiProduct?.shipping_container?.id || '';
      const resolvedTermId = favProd?.shipping_term?.id || item.termId || apiProduct?.shipping_term?.id || '';
      const resolvedPolId = favProd?.loading_port?.id || item.polId || apiProduct?.loading_port?.id || '';
      const resolvedPodId = favProd?.destination_port?.id || item.podId || apiProduct?.destination_port?.id || '';

      const productIdToFetch = resolvedProductId || (typeof favoriteId === 'string' && !String(favoriteId).includes('-') ? favoriteId : '');
      const [productResponse, termsResponse, paymentTermsResponse, favDetailsRes] = await Promise.all([
        productIdToFetch ? fetchProductDetails(String(productIdToFetch), lang) : Promise.resolve(null),
        fetchShippingTerms(lang),
        fetchPaymentTerms(lang),
        (!resolvedProductId && favoriteId) ? fetchFavoriteProductDetails(favoriteId, lang) : Promise.resolve(null)
      ]);
      
      const favDetailsProd = favDetailsRes?.success ? (favDetailsRes.data?.favorite_product || favDetailsRes.data) : null;
      const favDetailsProductObj = favDetailsProd?.product || favDetailsProd;

      const combinedPackingTypes = (nextBtnPackingTypes && nextBtnPackingTypes.length > 0)
        ? nextBtnPackingTypes
        : ((productResponse?.success && productResponse?.data?.packing_types?.length)
            ? productResponse.data.packing_types
            : (favDetailsProductObj?.packing_types || (item as any).packingTypes || []));

      const resolvedContainers = (productResponse?.success && productResponse?.data?.containers?.length)
        ? productResponse.data.containers
        : (favProd?.product?.containers || favDetailsProductObj?.containers || apiProduct?.containers || []);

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
    }
  };

  // Automatically reset alert edit/create input form when user changes active tab away from Alert Setups
  useEffect(() => {
    if (activeTab === 'Alert Setups' && item.alertId) {
      setEditingAlertId(String(item.alertId));
      setShowAlertInput(true);
      if (item.alertPrice) setAlertInputValue(String(item.alertPrice));
    } else if (activeTab !== 'Alert Setups') {
      setShowAlertInput(false);
      setEditingAlertId(null);
      setAlertError('');
    }
  }, [activeTab, item.alertId, item.alertPrice]);

  const cacheKey = `${isFreight ? 'freight_' : 'prod_'}${item.id}_${lang}`;

  // If initialPriceHistory is supplied by server or prefetch, populate module cache right away
  if (initialPriceHistory && initialPriceHistory.length > 0 && !priceHistoryCache.has(cacheKey)) {
    priceHistoryCache.set(cacheKey, {
      history: initialPriceHistory,
      apiDetails: initialApiDetails || null,
      alertPriceRange: initialAlertRange || null,
      fetchedAt: Date.now(),
    });
  }

  const [priceHistory, setPriceHistory] = useState<PriceHistoryItem[]>(() => {
    if (initialPriceHistory && initialPriceHistory.length > 0) {
      return initialPriceHistory;
    }
    if (priceHistoryCache.has(cacheKey)) {
      return priceHistoryCache.get(cacheKey)!.history;
    }
    return [];
  });
  const [alertRange, setAlertRange] = useState<{ min: number; max: number } | null>(() => {
    if (initialAlertRange) return initialAlertRange;
    if (priceHistoryCache.has(cacheKey)) {
      return priceHistoryCache.get(cacheKey)!.alertPriceRange;
    }
    return null;
  });
  const [apiProduct, setApiProduct] = useState<any>(() => {
    if (initialApiDetails) return initialApiDetails;
    if (priceHistoryCache.has(cacheKey)) {
      return priceHistoryCache.get(cacheKey)!.apiDetails;
    }
    return null;
  });
  const [productDetails, setProductDetails] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (initialPriceHistory && initialPriceHistory.length > 0) return false;
    return !priceHistoryCache.has(cacheKey);
  });

  const [chartAlerts, setChartAlerts] = useState<any[]>([]);
  const [isFetchingAlerts, setIsFetchingAlerts] = useState<boolean>(false);
  const [refreshAlerts, setRefreshAlerts] = useState<number>(0);
  const [chartAiPredicts, setChartAiPredicts] = useState<any[]>([]);
  const [isFetchingAiPredicts, setIsFetchingAiPredicts] = useState<boolean>(false);
  const [refreshAiPredicts, setRefreshAiPredicts] = useState<number>(0);
  const [isCheckingAnalysisLimit, setIsCheckingAnalysisLimit] = useState(false);
  const [isAnalysing, setIsAnalysing] = useState<boolean>(false);
  const [aiAnalysis, setAiAnalysis] = useState<string>('');
  const historicalRef = useRef<HTMLDivElement>(null);
  const chartPlotRef = useRef<HTMLDivElement>(null);
  const mainScrollContainerRef = useRef<HTMLDivElement>(null);
  const aiCardRef = useRef<HTMLDivElement>(null);
  const followAnalysisRef = useRef<(() => void) | null>(null);
  const tabContentRef = useRef<HTMLDivElement>(null);

  const [aiLoadingMessageIndex, setAiLoadingMessageIndex] = useState<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [analysisError, setAnalysisError] = useState('');
  const [analysisWasCached, setAnalysisWasCached] = useState(false);

  useEffect(() => {
    if (!isAnalysing || aiAnalysis) return;
    const timer = setInterval(() => {
      setAiLoadingMessageIndex(prev => (prev + 1) % AI_LOADING_MESSAGES.length);
    }, 2200);
    return () => clearInterval(timer);
  }, [isAnalysing, aiAnalysis]);

  useEffect(() => () => abortControllerRef.current?.abort(), []);

  const isChartModal = Boolean(onClose);

  useEffect(() => {
    const card = aiCardRef.current;
    if (activeTab !== 'AI Predict' || !isAnalysing || !card) return;

    const desktop = window.matchMedia('(min-width: 1024px)');
    const watchScroll = () => {
      const scroller = isChartModal
        ? (desktop.matches ? historicalRef.current : mainScrollContainerRef.current)
        : (document.scrollingElement as HTMLElement | null);
      if (!scroller) return;

      const scrollTarget = isChartModal ? scroller : document;
      const previousAnchor = scroller.style.overflowAnchor;
      scroller.style.overflowAnchor = 'none';
      const inset = 16;
      const viewport = () => isChartModal
        ? { top: scroller.getBoundingClientRect().top, height: scroller.clientHeight }
        : { top: 0, height: window.innerHeight };
      const distanceToEnd = () => {
        const { top, height } = viewport();
        return card.getBoundingClientRect().bottom - (top + height - inset);
      };
      let following = true;
      let lastScrollTop = scroller.scrollTop;

      const scrollBy = (distance: number) => {
        if (Math.abs(distance) < 1) return;
        scroller.scrollBy({ top: distance, behavior: 'instant' });
        lastScrollTop = scroller.scrollTop;
      };

      const onScroll = () => {
        if (scroller.scrollTop === lastScrollTop) return;
        lastScrollTop = scroller.scrollTop;
        following = Math.abs(distanceToEnd()) <= 48;
      };

      const follow = () => {
        onScroll();
        if (following) scrollBy(Math.max(0, distanceToEnd()));
      };

      const startOffset = card.getBoundingClientRect().top - viewport().top - inset;
      scrollBy(startOffset < 0 ? startOffset : Math.min(startOffset, Math.max(0, distanceToEnd())));
      scrollTarget.addEventListener('scroll', onScroll, { passive: true });
      const observer = new ResizeObserver(follow);
      observer.observe(card);
      followAnalysisRef.current = follow;

      return () => {
        observer.disconnect();
        scrollTarget.removeEventListener('scroll', onScroll);
        scroller.style.overflowAnchor = previousAnchor;
        followAnalysisRef.current = null;
      };
    };

    let stopWatching = watchScroll();
    const onViewportChange = () => {
      stopWatching?.();
      stopWatching = watchScroll();
    };
    if (isChartModal) desktop.addEventListener('change', onViewportChange);
    return () => {
      desktop.removeEventListener('change', onViewportChange);
      stopWatching?.();
    };
  }, [activeTab, isAnalysing, isChartModal]);

  // Align the latest text after React lays it out, including the final chunk.
  useLayoutEffect(() => {
    followAnalysisRef.current?.();
  }, [aiAnalysis, isAnalysing]);

  const handleAIPredictClick = async () => {
    if (isAnalysing || abortControllerRef.current) return;
    chartAction('predict', 'request');

    const controller = new AbortController();
    const { signal } = controller;
    abortControllerRef.current = controller;
    setIsCheckingAnalysisLimit(true);
    let completed = false;
    const type = isFreight ? 'FREIGHT' : 'PRODUCT';

    try {
      const limitRes = await checkPriceAnalysisLimitAction(type, lang);
      signal.throwIfAborted();
      const canCreate = limitRes?.data?.can_create ?? limitRes?.can_create;
      const isPermitted = canCreate === true || canCreate === 1;

      if (!isPermitted) {
        chartAction('predict', limitRes?.isUnauthorized ? 'login_required' : 'access_gate', 'blocked');
        if (limitRes?.isUnauthorized) {
          router.push(`/${lang || 'en'}/login`);
          return;
        }
        const indication = limitRes?.response_indication || limitRes?.data?.response_indication;
        const isKyc = indication === 'NOT_VERIFIED' || indication === 'KYC_REQUIRED';
        if (!isKyc && canCreate === undefined && !['MEMBERSHIP_REQUIRED', 'LIMIT_OVER'].includes(indication)) {
          throw new Error('Could not check AI Predict access. Please try again.');
        }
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
        setKycType('warning');
        setKycIcon('fa-solid fa-crown');
        setIsKYCModalOpen(true);
        return;
      }
      setActiveTab('AI Predict');
      setIsCheckingAnalysisLimit(false);
      setIsAnalysing(true);
      setAiAnalysis('');
      setAnalysisError('');
      setAnalysisWasCached(false);
      setAiLoadingMessageIndex(0);

      if (isLoading || priceHistory.filter(point => Number.isFinite(point.price) && Number.isFinite(Date.parse(point.date))).length < 2) {
        throw new Error(isLoading
          ? 'Wait for the price chart to load, then try again.'
          : 'AI Predict needs at least two historical prices for this chart.');
      }

      const plot = chartPlotRef.current;
      const chartBlob = plot?.querySelector('.recharts-area-curve')
        ? await toBlob(plot, {
            backgroundColor: getComputedStyle(plot.parentElement ?? plot).backgroundColor,
            pixelRatio: 1,
            skipFonts: true,
            filter: node => !node.classList?.contains('no-export'),
          }).catch(() => null)
        : null;
      signal.throwIfAborted();
      if (!chartBlob?.size) {
        throw new Error('The chart image could not be captured. Please try again.');
      }

      const targetFavId = (isFreight
        ? item.favoritePortId || item.favouritePortId
        : item.favoriteProductId) || apiProduct?.favourite_record_id || apiProduct?.id || item.id;
      const formData = new FormData();
      formData.append('favourite_record_id', String(targetFavId));
      formData.append('type', type);
      formData.append('chart', chartBlob, 'chart.png');

      const response = await tradingService.createPriceAnalysis(formData, lang, signal);
      const contentType = response.headers.get('content-type') || '';
      const json = contentType.includes('application/json') ? await response.json() : null;
      const indication = json?.data?.response_indication ?? json?.response_indication;

      const canCreateAnalysis = json?.data?.can_create;
      if (!response.ok || json?.success === false || json?.success === 0 || canCreateAnalysis === false || canCreateAnalysis === 0) {
        if (response.status === 401) {
          router.push(`/${lang || 'en'}/login`);
          setIsAnalysing(false);
          return;
        }

        const errorJson = json ?? {};
        const rawErrorMsg = errorJson.message || errorJson.error || '';
        const errorMsg = /^Cannot (POST|PATCH|GET|PUT|DELETE)\b/i.test(rawErrorMsg) || /^\/api\//i.test(rawErrorMsg)
          ? 'AI Price Analysis is temporarily unavailable. Please try again later.'
          : (rawErrorMsg || 'Failed to get AI prediction');
        
        const isMembershipRestricted = 
          /become a member/i.test(errorMsg) ||
          /membership/i.test(errorMsg) ||
          /limit over/i.test(errorMsg) ||
          /limit reached/i.test(errorMsg) ||
          /quota/i.test(errorMsg) ||
          indication === 'MEMBERSHIP_REQUIRED' ||
          indication === 'LIMIT_OVER' ||
          indication === 'UPGRADE_PLAN';

        if (isMembershipRestricted) {
          const status = getMembershipStatus(null, lang);
          if (status.isMember) {
            setKycTitle('Upgrade Your Plan');
            setKycMessage('Please upgrade your membership plan to continue using AI Price Analysis.');
            setKycIndicationText('Upgrade Plan');
            setKycRedirectUrl(`/${lang}/membership`);
            setKycType('warning');
            setKycIcon('fa-solid fa-crown');
          } else {
            setKycTitle('Free Trial');
            setKycMessage('Start your free trial today and get instant access to full commodity charts, analytics, and AI predictions.');
            setKycIndicationText('Free Trial');
            setKycRedirectUrl(status.redirectUrl);
            setKycType('warning');
            setKycIcon('fa-solid fa-gift');
          }
          setIsKYCModalOpen(true);
        } else {
          throw new Error(errorMsg);
        }
        return;
      }

      let report = '';
      const showText = (text: string, replace = false, cached = false) => {
        if (cached) setAnalysisWasCached(true);
        report = replace ? text : report + text;
        setAiAnalysis(report);
      };

      const details = json?.data?.details ?? json?.details;
      const jobId = json?.data?.job_id ?? json?.job_id;
      const cached = Boolean(json?.data?.is_cached ?? json?.is_cached);
      if (typeof details === 'string' && details.trim() && (cached || !jobId)) {
        setAnalysisWasCached(cached);
        showText(details, true);
        completed = true;
        return;
      }

      if (contentType.includes('text/event-stream') && response.body) {
        completed = await readPriceAnalysisStream(response.body, showText) && Boolean(report.trim());
      } else if (jobId) {
        const jobType = String(json?.data?.type ?? json?.type ?? type).toLowerCase();
        const jobSignal = AbortSignal.any([signal, AbortSignal.timeout(120_000)]);
        const streamUrl = tradingService.getPriceAnalysisStreamUrl(jobType, String(jobId), lang);
        for (let attempt = 0; !completed; attempt++) {
          if (attempt > 0) await new Promise(resolve => setTimeout(resolve, 1500));
          signal.throwIfAborted();
          if (jobSignal.aborted) break;

          const statusResponse = await tradingService.getPriceAnalysisStatus(jobType, String(jobId), lang, jobSignal).catch(() => null);
          if (!statusResponse) continue;
          if (statusResponse.status === 401) {
            router.push(`/${lang}/login`);
            return;
          }
          if (statusResponse.status === 404) {
            throw new Error('This analysis job could not be found. Please start a new analysis.');
          }
          if (!statusResponse.ok) continue;
          const statusJson = await statusResponse.json().catch(() => null);
          if (!statusJson) continue;
          const statusData = statusJson.data ?? statusJson;
          const status = String(statusData.phase ?? statusData.status ?? statusData.job_status ?? '').toUpperCase();
          if (status === 'ERROR' || status === 'FAILED') {
            throw new Error(statusData.error || statusData.message || statusJson.message || 'AI Price Analysis failed.');
          }
          if (status === 'NOT_FOUND') {
            throw new Error('This analysis job could not be found. Please start a new analysis.');
          }
          if (status === 'COMPLETED' && typeof statusData.details === 'string' && statusData.details.trim()) {
            setAnalysisWasCached(Boolean(statusData.is_cached));
            showText(statusData.details, true);
            completed = true;
            break;
          }
          if (status !== 'GENERATING' && status !== 'COMPLETED') continue;

          try {
            const stream = await fetch(streamUrl, { headers: { Accept: 'text/event-stream' }, signal: jobSignal });
            if (stream.status === 401) {
              router.push(`/${lang}/login`);
              return;
            }
            if (stream.ok && stream.body && stream.headers.get('content-type')?.includes('text/event-stream')) {
              completed = await readPriceAnalysisStream(stream.body, showText) && Boolean(report.trim());
            }
          } catch (error) {
            if (error instanceof PriceAnalysisStreamError) throw error;
            // The next connection replays any text generated while the stream was interrupted.
          }
        }
        if (!completed && jobSignal.aborted) {
          throw new Error('The analysis took too long. Please try again.');
        }
      } else if (json?.data?.is_job_exist) {
        throw new Error(json.message || 'An analysis is already in progress. Please try again shortly.');
      }

      if (!completed) {
        throw new Error('The server did not return a complete analysis. Please try again.');
      }
    } catch (error) {
      if (!signal.aborted) {
        chartAction('predict', 'request', 'failure');
        const message = error instanceof Error ? error.message : 'AI Price Analysis failed.';
        setAnalysisError(message);
        setActiveTab('AI Predict');
      }
    } finally {
      if (!signal.aborted) {
        setIsCheckingAnalysisLimit(false);
        setIsAnalysing(false);
        if (!completed) setAiAnalysis('');
        if (completed) {
          chartAction('predict', 'request', 'success');
          setRefreshAiPredicts(prev => prev + 1);
        }
      }
      abortControllerRef.current = null;
    }
  };

  const targetIds = useMemo(() => {
    const ids = new Set<string>();
    if (item.id) ids.add(String(item.id));
    if (item.productId) ids.add(String(item.productId));
    if (item.favoriteProductId) ids.add(String(item.favoriteProductId));
    if ((item as any).favoritePortId) ids.add(String((item as any).favoritePortId));
    if ((item as any).favouritePortId) ids.add(String((item as any).favouritePortId));
    if ((item as any).freightId) ids.add(String((item as any).freightId));
    if (item.alertId) ids.add(String(item.alertId));
    if (item.predictId) ids.add(String(item.predictId));
    if (apiProduct?.id) ids.add(String(apiProduct.id));
    if (apiProduct?.product?.id) ids.add(String(apiProduct.product.id));
    if (apiProduct?.product_id) ids.add(String(apiProduct.product_id));
    if (apiProduct?.favourite_product_id) ids.add(String(apiProduct.favourite_product_id));
    if (apiProduct?.favorite_product_id) ids.add(String(apiProduct.favorite_product_id));
    if (apiProduct?.favourite_port_id) ids.add(String(apiProduct.favourite_port_id));
    if (apiProduct?.favorite_port_id) ids.add(String(apiProduct.favorite_port_id));
    if (apiProduct?.favourite_port?.id) ids.add(String(apiProduct.favourite_port.id));
    if (apiProduct?.freight_id) ids.add(String(apiProduct.freight_id));
    if (apiProduct?.favourite_record_id) ids.add(String(apiProduct.favourite_record_id));
    return ids;
  }, [item.id, item.productId, item.favoriteProductId, item.alertId, item.predictId, apiProduct]);

  // Fetch price history from API
  useEffect(() => {
    let isMounted = true;

    const fetchPriceHistory = async () => {
      // 1. Check cache for instant load
      if (priceHistoryCache.has(cacheKey)) {
        const cached = priceHistoryCache.get(cacheKey)!;
        setPriceHistory(cached.history);
        setAlertRange(cached.alertPriceRange);
        setApiProduct(cached.apiDetails);
        setIsLoading(false);
        return;
      }

      if (initialPriceHistory && initialPriceHistory.length > 0) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      try {
        let res = await getPriceHistoryAction(item.id, lang, isFreight ? 'freight' : 'product');

        // Helper to safely extract & decrypt raw list
        const extractList = (r: any) => {
          if (!r?.success || !r?.data) return null;
          let list = r.data.price_history || r.data.history || r.data.freight_history || (Array.isArray(r.data) ? r.data : null);
          if (r.data.is_encrypted && typeof list === 'string') {
            list = decryptData(list);
          }
          return Array.isArray(list) && list.length > 0 ? list : null;
        };

        let rawHistoryArray = extractList(res);

        // Fallback ONLY IF initial fetch returned null or empty array
        if (!rawHistoryArray) {
          try {
            if (isFreight) {
              const favsRes = await getFavoritePortsAction(lang);
              if (favsRes?.success && Array.isArray(favsRes.data)) {
                const normItemPol = normalizeStr(item.pol);
                const normItemPod = normalizeStr(item.pod);
                const matchedFav = favsRes.data.find((fav: any) => {
                  const favId = String(fav.id || '');
                  if (favId === String(item.id)) return true;
                  const fPol = normalizeStr(fav.loading_port?.name || fav.pol);
                  const fPod = normalizeStr(fav.destination_port?.name || fav.pod);
                  return Boolean(normItemPol && normItemPod && fPol === normItemPol && fPod === normItemPod);
                });

                if (matchedFav?.id) {
                  const retryRes = await getPriceHistoryAction(matchedFav.id, lang, 'freight');
                  const retryList = extractList(retryRes);
                  if (retryList) {
                    res = retryRes;
                    rawHistoryArray = retryList;
                  }
                }
              }
            } else {
              const favsRes = await getFavoriteProductsAction(lang);
              if (favsRes?.success && Array.isArray(favsRes.data)) {
                const normItemProd = normalizeStr(item.product);
                const matchedFav = favsRes.data.find((fav: any) => {
                  const favId = String(fav.id || fav.favourite_product_id);
                  const favProdId = String(fav.product_id || fav.product?.id);
                  if (favId === String(item.id) || favProdId === String(item.id)) return true;
                  if (item.productId && favProdId === String(item.productId)) return true;
                  if (item.favoriteProductId && favId === String(item.favoriteProductId)) return true;
                  const normFavName = normalizeStr(fav.product?.name || fav.name || fav.product_name);
                  return normItemProd && normFavName && (normItemProd === normFavName || normItemProd.includes(normFavName) || normFavName.includes(normItemProd));
                });

                if (matchedFav) {
                  const realFavId = matchedFav.id || matchedFav.favourite_product_id;
                  if (realFavId) {
                    const retryRes = await getPriceHistoryAction(realFavId, lang, 'product');
                    const retryList = extractList(retryRes);
                    if (retryList) {
                      res = retryRes;
                      rawHistoryArray = retryList;
                    }
                  }
                }
              }
            }
          } catch (fallbackErr) {
            console.error('Fallback favorite lookup error:', fallbackErr);
          }
        }

        if (rawHistoryArray && rawHistoryArray.length > 0 && isMounted) {
          const curYear = new Date().getFullYear();
          const mappedHistory: PriceHistoryItem[] = rawHistoryArray.map((raw: any) => formatHistoryItem(raw, curYear, isFreight));
          mappedHistory.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

          // Precompute day-over-day price deltas once
          for (let i = 0; i < mappedHistory.length; i++) {
            const cur = mappedHistory[i];
            const prev = i > 0 ? mappedHistory[i - 1] : null;
            cur.changeVal = prev ? Number((cur.price - prev.price).toFixed(2)) : 0;
            cur.changePct = prev && prev.price > 0 ? Number(((cur.changeVal / prev.price) * 100).toFixed(2)) : 0;
          }

          const alertRangeData = res?.data?.alert_price_range || null;
          const favProductData = res?.data?.favourite_product || res?.data?.favourite_port || res?.data?.favourite_record || res?.data?.favourite_freight || null;

          priceHistoryCache.set(cacheKey, {
            history: mappedHistory,
            apiDetails: favProductData,
            alertPriceRange: alertRangeData,
            fetchedAt: Date.now(),
          });

          setPriceHistory(mappedHistory);
          setAlertRange(alertRangeData);
          setApiProduct(favProductData);
        }
      } catch (err) {
        console.error('Failed to fetch price history for chart:', err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchPriceHistory();

    const handleOnlineRefetch = () => {
      if (isMounted) {
        priceHistoryCache.delete(cacheKey);
        fetchPriceHistory();
      }
    };

    window.addEventListener('online', handleOnlineRefetch);
    window.addEventListener('app:online', handleOnlineRefetch);

    return () => {
      isMounted = false;
      window.removeEventListener('online', handleOnlineRefetch);
      window.removeEventListener('app:online', handleOnlineRefetch);
    };
  }, [item.id, item.productId, item.favoriteProductId, item.product, lang, cacheKey, initialPriceHistory]);

  // Fetch alert setups when tab is active
  useEffect(() => {
    let isMounted = true;
    if (activeTab === 'Alert Setups') {
      const fetchAlerts = async () => {
        setIsFetchingAlerts(true);
        try {
          const res = await getAlertSetupsAction(lang);
          if (res.success && Array.isArray(res.data) && isMounted) {
            const filtered = res.data.filter((alert: any) => {
              const alertIds = [
                alert.id,
                alert.favourite_product_id,
                alert.favourite_product?.id,
                alert.favorite_product_id,
                alert.favorite_product?.id,
                alert.favourite_record_id,
                alert.favourite_record?.id,
                alert.favorite_record_id,
                alert.favorite_record?.id,
                alert.favourite_port_id,
                alert.favourite_port?.id,
                alert.favorite_port_id,
                alert.favorite_port?.id,
                alert.freight_id,
                alert.port_id,
                alert.product_id,
                alert.product?.id,
              ].filter(Boolean).map(String);

              if (alertIds.some(id => targetIds.has(id))) {
                return true;
              }

              if (isFreight) {
                const targetPol = normalizeStr(item.pol || apiProduct?.loading_port?.name || apiProduct?.pol?.name);
                const targetPod = normalizeStr(item.pod || apiProduct?.destination_port?.name || apiProduct?.pod?.name);
                const alertPol = normalizeStr(alert.loading_port?.name || alert.pol?.name || alert.origin?.name || alert.pol_name);
                const alertPod = normalizeStr(alert.destination_port?.name || alert.pod?.name || alert.destination?.name || alert.pod_name);
                if (targetPol && alertPol && (targetPol === alertPol || targetPol.includes(alertPol) || alertPol.includes(targetPol))) {
                  if (!targetPod || !alertPod || targetPod === alertPod || targetPod.includes(alertPod) || alertPod.includes(targetPod)) {
                    return true;
                  }
                }
                return false;
              }

              const targetProdName = normalizeStr(item.product || apiProduct?.product?.name || apiProduct?.name);
              const alertProdName = normalizeStr(
                alert.product?.name || alert.product_name || alert.commodity?.name || alert.name || alert.title
              );

              if (targetProdName && alertProdName && (targetProdName === alertProdName || targetProdName.includes(alertProdName) || alertProdName.includes(targetProdName))) {
                const targetPol = normalizeStr(item.pol || apiProduct?.loading_port?.name || apiProduct?.pol?.name);
                const alertPol = normalizeStr(
                  alert.loading_port?.name || alert.pol?.name || alert.origin?.name || alert.loading_port_name
                );

                if (!targetPol || !alertPol || targetPol === alertPol || targetPol.includes(alertPol) || alertPol.includes(targetPol)) {
                  return true;
                }
              }

              return false;
            });
            setChartAlerts(filtered);
            if (item.alertId) {
              const match = filtered.find((a: any) => String(a.id) === String(item.alertId));
              if (match) {
                const priceVal = match.alert_price || match.target_freight || match.freight_rate || match.target_price || match.price || match.threshold || item.alertPrice;
                if (priceVal) setAlertInputValue(String(priceVal));
                setEditingAlertId(String(match.id));
                setShowAlertInput(true);
              }
            }
          }
        } catch (e) {
          console.error(e);
        } finally {
          if (isMounted) setIsFetchingAlerts(false);
        }
      };
      fetchAlerts();
    }
    return () => { isMounted = false; };
  }, [activeTab, item.id, item.product, item.pol, lang, refreshAlerts, targetIds, apiProduct]);

  // Fetch AI predictions when tab is active
  useEffect(() => {
    let isMounted = true;
    if (activeTab === 'AI Predict') {
      const fetchAiPredicts = async () => {
        setIsFetchingAiPredicts(true);
        try {
          const res = await getAiPredictsAction(lang);
          if (res.success && Array.isArray(res.data) && isMounted) {
            const filtered = res.data.filter((predict: any) => {
              const predictIds = [
                predict.id,
                predict.favourite_product_id,
                predict.favourite_product?.id,
                predict.favorite_product_id,
                predict.favorite_product?.id,
                predict.favourite_record_id,
                predict.favourite_record?.id,
                predict.favorite_record_id,
                predict.favorite_record?.id,
                predict.favourite_port_id,
                predict.favourite_port?.id,
                predict.favorite_port_id,
                predict.favorite_port?.id,
                predict.freight_id,
                predict.product_id,
                predict.product?.id,
              ].filter(Boolean).map(String);

              if (predictIds.some(id => targetIds.has(id))) {
                return true;
              }

              if (isFreight) {
                const targetPol = normalizeStr(item.pol || apiProduct?.loading_port?.name || apiProduct?.pol?.name);
                const targetPod = normalizeStr(item.pod || apiProduct?.destination_port?.name || apiProduct?.pod?.name);
                const predictPol = normalizeStr(predict.loading_port?.name || predict.pol?.name || predict.origin?.name || predict.loading_port_name || predict.pol_name);
                const predictPod = normalizeStr(predict.destination_port?.name || predict.pod?.name || predict.destination?.name || predict.destination_port_name || predict.pod_name);
                if (targetPol && predictPol && (targetPol === predictPol || targetPol.includes(predictPol) || predictPol.includes(targetPol))) {
                  if (!targetPod || !predictPod || targetPod === predictPod || targetPod.includes(predictPod) || predictPod.includes(targetPod)) {
                    return true;
                  }
                }
                return false;
              }

              const targetProdName = normalizeStr(item.product || apiProduct?.product?.name || apiProduct?.name);
              const predictProdName = normalizeStr(
                predict.product?.name || predict.product_name || predict.commodity?.name || predict.name || predict.title
              );

              if (targetProdName && predictProdName && (targetProdName === predictProdName || targetProdName.includes(predictProdName) || predictProdName.includes(targetProdName))) {
                const targetPol = normalizeStr(item.pol || apiProduct?.loading_port?.name || apiProduct?.pol?.name);
                const predictPol = normalizeStr(
                  predict.loading_port?.name || predict.pol?.name || predict.origin?.name || predict.loading_port_name
                );

                if (!targetPol || !predictPol || targetPol === predictPol || targetPol.includes(predictPol) || predictPol.includes(targetPol)) {
                  return true;
                }
              }

              return false;
            });
            setChartAiPredicts(filtered);
          }
        } catch (e) {
          console.error('[MobileCommodityChart] Error fetching AI predictions:', e);
        } finally {
          if (isMounted) setIsFetchingAiPredicts(false);
        }
      };
      fetchAiPredicts();
    }
    return () => { isMounted = false; };
  }, [activeTab, item.id, item.product, item.pol, lang, refreshAiPredicts, targetIds, apiProduct]);

  // Scroll to initially expanded card
  useEffect(() => {
    if (activeTab === 'AI Predict' && initialExpandedPredictId && chartAiPredicts.length > 0) {
      setTimeout(() => {
        const el = document.getElementById(`predict-card-${initialExpandedPredictId}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 300);
    }
  }, [activeTab, initialExpandedPredictId, chartAiPredicts.length]);

  // Scroll to active alert card when alert edit mode is active in Alert Setups tab (Mobile only)
  useEffect(() => {
    if (activeTab === 'Alert Setups' && showAlertInput && typeof window !== 'undefined' && window.innerWidth < 1024) {
      const timer = setTimeout(() => {
        const activeCard = editingAlertId ? document.getElementById(`alert-card-${editingAlertId}`) : tabContentRef.current;
        if (activeCard) {
          activeCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [activeTab, editingAlertId, showAlertInput]);

  // Fetch full product details (quality_specification, description, thumbnail) if available
  // OPTIMIZED: Only fetch when needed (user views specs or opens modal) to prevent N+1 API spam on list load
  useEffect(() => {
    const shouldFetchDetails = !isFreight && (showSpecsModal || activeTab === 'Specifications' || activeTab === 'AI Predict');
    if (!shouldFetchDetails) return;

    const prodId = apiProduct?.product?.id || item.id;
    if (!prodId) return;

    const prodCacheKey = `${prodId}_${lang}`;
    if (productDetailsCache.has(prodCacheKey)) {
      setProductDetails(productDetailsCache.get(prodCacheKey));
      return;
    }

    const fetchProduct = async () => {
      try {
        const res = await getProductDetailsAction(String(prodId), lang);
        if (res.success && res.data) {
          productDetailsCache.set(prodCacheKey, res.data);
          setProductDetails(res.data);
        }
      } catch (e) {
        // Silently continue with fallback data
      }
    };

    fetchProduct();
  }, [apiProduct?.product?.id, item.id, lang, showSpecsModal, activeTab]);

  const [brushStartIndex, setBrushStartIndex] = useState<number | undefined>(undefined);
  const [brushEndIndex, setBrushEndIndex] = useState<number | undefined>(undefined);

  // When timeRange changes, calculate the new Brush start index for a smooth zoom transition
  useEffect(() => {
    if (!priceHistory || priceHistory.length === 0) return;
    
    const lastItem = priceHistory[priceHistory.length - 1];
    const lastDate = lastItem.timestamp || new Date(lastItem.date).getTime();
    let cutOffMs = 0;
    const ONE_DAY = 24 * 60 * 60 * 1000;

    switch (timeRange) {
      case '1W': cutOffMs = lastDate - 7 * ONE_DAY; break;
      case '1M': cutOffMs = lastDate - 30 * ONE_DAY; break;
      case '6M': cutOffMs = lastDate - 182 * ONE_DAY; break;
      case '1Y': cutOffMs = lastDate - 365 * ONE_DAY; break;
      case '5Y': cutOffMs = lastDate - 5 * 365 * ONE_DAY; break;
      case 'ALL': default: cutOffMs = 0; break;
    }

    if (cutOffMs <= 0) {
      setBrushStartIndex(0);
      setBrushEndIndex(priceHistory.length - 1);
      return;
    }
    
    let startIdx = priceHistory.findIndex(d => (d.timestamp || 0) >= cutOffMs);
    if (startIdx === -1) startIdx = 0;
    
    // Ensure at least 2 points are shown
    if (priceHistory.length - startIdx < 2 && priceHistory.length >= 2) {
      startIdx = Math.max(0, priceHistory.length - 7);
    }
    
    setBrushStartIndex(startIdx);
    setBrushEndIndex(priceHistory.length - 1);
  }, [timeRange, priceHistory]);

  const chartData = useMemo<PriceHistoryItem[]>(() => {
    if (!priceHistory || priceHistory.length === 0) {
      if (isLoading) {
        return [];
      }
      const base = Number(item.price) || (isFreight ? 35 : 450);
      const chg = Number(item.change) || 0;
      const prev = base - chg;
      
      const now = Date.now();
      const points: PriceHistoryItem[] = [];
      const days = 7;
      
      for (let i = days - 1; i >= 0; i--) {
        const time = now - i * 24 * 60 * 60 * 1000;
        const d = new Date(time);
        const progress = (days - 1 - i) / (days - 1);
        const p = Number((prev + (base - prev) * progress).toFixed(2));
        
        points.push({
          date: d.toISOString(),
          timestamp: time,
          formattedDate: d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }),
          shortDate: d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' }),
          weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
          price: p,
          changeVal: i === 0 ? chg : 0,
          changePct: i === 0 && prev > 0 ? Number(((chg / prev) * 100).toFixed(2)) : 0,
          product_comment: null,
          freight_comment: null,
          comment: null,
          remarks: null,
        });
      }
      return points;
    }

    if (priceHistory.length === 1) {
      const single = priceHistory[0];
      const chg = Number(item.change) || 0;
      const prevPrice = single.price - chg;
      const prevDate = new Date((single.timestamp || Date.now()) - 24 * 60 * 60 * 1000);
      return [
        {
          date: prevDate.toISOString(),
          timestamp: prevDate.getTime(),
          formattedDate: prevDate.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }),
          shortDate: prevDate.toLocaleDateString('en-US', { day: 'numeric', month: 'short' }),
          weekday: prevDate.toLocaleDateString('en-US', { weekday: 'short' }),
          price: Number(prevPrice.toFixed(2)),
          changeVal: 0,
          changePct: 0,
          product_comment: null,
          freight_comment: null,
          comment: null,
          remarks: null,
        },
        single
      ];
    }

    return priceHistory;
  }, [priceHistory, item.price, item.change, isFreight, isLoading]);

  // Isolated Specifications Parsing (Runs ONLY when product details change)
  const parsedSpecs = useMemo(() => {
    const rawSpecsHtml = productDetails?.quality_specification || apiProduct?.product?.quality_specification;
    let parsed = parseSpecifications(rawSpecsHtml);
    if (parsed.tableData.length === 0) {
      parsed = {
        tableData: [
          { key: 'Purity', value: '96% Min' },
          { key: 'Moisture', value: '12% Max' },
          { key: 'Broken Grains', value: '5% Max (2/3 basis)' },
          { key: 'Damaged & Discoloured', value: '0.50% Max' },
          { key: 'Foreign Matter', value: '0.25% Max (incl. Paddy)' },
          { key: 'Average Grain Length', value: '5.8 - 6.00 mm' },
          { key: 'Processing Degree', value: 'Silky & Sortex 100%' },
        ],
        otherData: ['Fresh harvest crop', 'Export standard double machine cleaned'],
      };
    }
    return parsed;
  }, [productDetails, apiProduct]);

  // Clean description
  const productDescClean = useMemo(() => {
    const rawDesc = productDetails?.description || apiProduct?.product?.description || '';
    return rawDesc.replace(/<[^>]*>/g, '').trim() || `${item.product || 'High Grade Agricultural Commodity'} sourced directly from prime farming regions, conforming to international export standards.`;
  }, [productDetails, apiProduct, item.product]);

  const filteredData = useMemo(() => {
    if (brushStartIndex === undefined || brushEndIndex === undefined) return chartData;
    return chartData.slice(brushStartIndex, brushEndIndex + 1);
  }, [chartData, brushStartIndex, brushEndIndex]);

  // 52-Week Range (Runs ONLY when full priceHistory updates)
  const { low52, high52 } = useMemo(() => {
    const fallback = Number(item.price) || 450;
    const all = priceHistory.length > 0 ? priceHistory : filteredData;
    if (!all.length) return { low52: fallback * 0.9, high52: fallback * 1.1 };
    let min = all[0].price;
    let max = all[0].price;
    for (let i = 1; i < all.length; i++) {
      const p = all[i].price;
      if (p < min) min = p;
      if (p > max) max = p;
    }
    return { low52: min, high52: max };
  }, [priceHistory, filteredData, item.price]);

  // Calculate Period Metrics (Independent of mouse hover for 60fps performance)
  const periodMetrics = useMemo(() => {
    const fallbackPrice = Number(item.price) || (priceHistory[priceHistory.length - 1]?.price ?? 450);

    const firstPoint = (filteredData && filteredData.length > 0) ? filteredData[0] : {
      date: new Date().toISOString(),
      formattedDate: 'Today',
      shortDate: 'Today',
      price: fallbackPrice,
    };
    const latestPoint = (filteredData && filteredData.length > 0) ? filteredData[filteredData.length - 1] : firstPoint;
    const first = firstPoint.price;
    const last = latestPoint.price;
    const diff = last - first;
    const pct = first > 0 ? (diff / first) * 100 : 0;
    const positive = diff >= 0;

    let sum = 0;
    let minPoint = firstPoint;
    let maxPoint = firstPoint;
    let countComments = 0;

    for (let i = 0; i < filteredData.length; i++) {
      const cur = filteredData[i];
      sum += cur.price;
      if (cur.price < minPoint.price) minPoint = cur;
      if (cur.price > maxPoint.price) maxPoint = cur;
      if (cur.product_comment || cur.freight_comment || cur.comment || cur.remarks) countComments++;
    }

    const avg = filteredData.length > 0 ? sum / filteredData.length : fallbackPrice;
    const pRange = maxPoint.price - minPoint.price;
    const pPos = pRange > 0 ? Math.max(0, Math.min(100, ((last - minPoint.price) / pRange) * 100)) : 50;

    const range52 = high52 - low52;
    const pos52 = range52 > 0 ? Math.max(0, Math.min(100, ((last - low52) / range52) * 100)) : 50;

    const vol = avg > 0 ? ((maxPoint.price - minPoint.price) / avg) * 100 : 0;
    const volLabel = vol < 4 ? 'Low Volatility' : vol < 10 ? 'Moderate' : 'High Volatility';

    const supportLevel = alertRange?.min || Math.floor(minPoint.price * 0.98);
    const resistanceLevel = alertRange?.max || Math.ceil(maxPoint.price * 1.02);

    const fob = apiProduct?.fob_price != null ? Number(apiProduct.fob_price) : (productDetails?.loading_ports?.[0]?.price || 0);
    const freightSpread = fob > 0 ? Math.max(0, last - fob) : 0;

    const rawPacking = apiProduct?.product?.packing_types || productDetails?.packing_types;
    const packingTypes = Array.isArray(rawPacking)
      ? rawPacking.map((p: any) => ({
        title: p.packing_type?.title || p.title || 'Standard Bag',
        isDefault: !!p.is_default
      }))
      : [];

    // Calculate 14-period RSI
    let rsi = 50;
    if (filteredData.length > 1) {
      let gains = 0;
      let losses = 0;
      const rsiPeriod = Math.min(14, filteredData.length - 1);
      const recentData = filteredData.slice(-rsiPeriod - 1);
      
      for (let i = 1; i < recentData.length; i++) {
        const change = recentData[i].price - recentData[i - 1].price;
        if (change > 0) gains += change;
        else losses -= Math.abs(change);
      }
      
      const avgGain = gains / rsiPeriod;
      const avgLoss = losses / rsiPeriod;
      
      if (avgLoss === 0) rsi = 100;
      else if (avgGain === 0) rsi = 0;
      else {
        const rs = avgGain / avgLoss;
        rsi = 100 - (100 / (1 + rs));
      }
    }

    let rsiLabel = 'Neutral';
    if (rsi >= 70) rsiLabel = 'Overbought';
    else if (rsi <= 30) rsiLabel = 'Oversold';

    // Calculate Current Streak
    let streakCount = 0;
    let streakDirection = 'None';
    if (filteredData.length > 1) {
      const lastPrice = filteredData[filteredData.length - 1].price;
      const prevPrice = filteredData[filteredData.length - 2].price;
      const isUpStreak = lastPrice >= prevPrice;
      streakDirection = isUpStreak ? 'Up' : 'Down';
      
      for (let i = filteredData.length - 1; i > 0; i--) {
        const diff = filteredData[i].price - filteredData[i - 1].price;
        if (isUpStreak && diff >= 0) streakCount++;
        else if (!isUpStreak && diff <= 0) streakCount++;
        else break;
      }
    }

    return {
      startPrice: first,
      endPrice: last,
      timeframeDiff: diff,
      timeframePercent: Math.abs(pct).toFixed(2),
      isPositive: positive,
      avgPrice: avg,
      periodMinPoint: minPoint,
      periodMaxPoint: maxPoint,
      periodLatestPoint: latestPoint,
      periodStartPoint: firstPoint,
      periodPositionPercent: pPos,
      pos52Percent: pos52,
      technicalInsights: { rsi: Math.round(rsi), rsiLabel, streakCount, streakDirection },
      volatilityInfo: { value: `${vol.toFixed(1)}%`, label: volLabel },
      supportResistance: { support: supportLevel, resistance: resistanceLevel },
      cifFreightSpread: freightSpread,
      packingTypesList: packingTypes,
      commentPointsCount: countComments,
    };
  }, [filteredData, low52, high52, item.price, alertRange, apiProduct, productDetails, priceHistory]);

  const {
    startPrice,
    endPrice,
    timeframeDiff,
    timeframePercent,
    isPositive,
    avgPrice,
    periodMinPoint,
    periodMaxPoint,
    periodLatestPoint,
    periodStartPoint,
    periodPositionPercent,
    pos52Percent,
    volatilityInfo,
    supportResistance,
    cifFreightSpread,
    packingTypesList,
    commentPointsCount,
  } = periodMetrics;

  const basePrice = Number(item.price) || endPrice;
  const currentDisplayPrice = hoveredPoint ? hoveredPoint.price : basePrice;
  const apiChange = apiProduct?.change !== undefined ? Number(apiProduct.change) : (apiProduct?.price_change !== undefined ? Number(apiProduct.price_change) : null);
  const baseChange = (item.change && Number(item.change) !== 0) ? Number(item.change) : (apiChange !== null ? apiChange : timeframeDiff);
  const currentChangeVal = hoveredPoint ? (hoveredPoint.changeVal || 0) : baseChange;
  const currentChangePct = hoveredPoint ? (hoveredPoint.changePct || 0) : (basePrice > 0 && baseChange !== 0 ? (baseChange / basePrice) * 100 : 0);
  const currentIsPositive = currentChangeVal >= 0;

  const handleCreateAlertClick = async () => {
    chartAction('alert', 'create');
    const hasAuth = Boolean(
      userType ||
      (typeof document !== 'undefined' && (document.cookie.includes('auth_token=') || document.cookie.includes('user_info=') || document.cookie.includes('__Secure-uid=')))
    );

    if (!hasAuth) {
      router.push(`/${lang || 'en'}/login`);
      return;
    }

    if (isAlertLimitChecking) return;
    setIsAlertLimitChecking(true);

    try {
      const type = isFreight ? 'freight' : 'product';
      const limitRes = await checkPriceAlertLimitAction(type, lang);
      const canCreate = limitRes?.data?.can_create ?? limitRes?.can_create;
      const isPermitted = canCreate === true || canCreate === 1;

      if (!isPermitted) {
        if (limitRes?.isUnauthorized) {
          router.push(`/${lang || 'en'}/login`);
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
        setKycType('warning');
        setKycIcon('fa-solid fa-crown');
        setIsKYCModalOpen(true);
        return;
      }
    } catch (err) {
      console.error('Error checking price alert limit:', err);
    } finally {
      setIsAlertLimitChecking(false);
    }

    setEditingAlertId(null);
    const defaultPrice = (currentDisplayPrice && !isNaN(Number(currentDisplayPrice)))
      ? String(currentDisplayPrice)
      : (item.price && !isNaN(Number(item.price)))
        ? String(Number(item.price))
        : '';
    setAlertInputValue(defaultPrice);
    setShowAlertInput(true);
    setAlertSuccess('');
    setAlertError('');
    setActiveTab('Alert Setups');
  };

  const handleAlertSubmit = async () => {
    const alertAction = editingAlertId ? 'edit' : 'create';
    chartAction('alert_submit', alertAction);
    const val = Number(alertInputValue);
    if (!val || isNaN(val) || val <= 0) {
      chartAction('alert_submit', 'invalid_price', 'blocked');
      setAlertError('Please enter a valid price.');
      return;
    }
    
    if (!editingAlertId) {
      const minLimit = alertRange?.min || (!isFreight ? supportResistance?.support : undefined);
      const maxLimit = alertRange?.max || (!isFreight ? supportResistance?.resistance : undefined);

      if (minLimit !== undefined && maxLimit !== undefined && (val < minLimit || val > maxLimit)) {
        chartAction('alert_submit', 'out_of_range', 'blocked');
        setAlertError(`Price must be between ${minLimit} and ${maxLimit}.`);
        return;
      }
    }
    setAlertError('');
    const recordCreation = (outcome: 'success' | 'failure') => {
      if (!editingAlertId) trackFeatureEvent('alert_create_result', { alert_type: isFreight ? 'freight' : 'product', outcome });
    };

    try {
      const editingAlert = chartAlerts.find(a => String(a.id) === String(editingAlertId));
      const favId = editingAlert 
        ? (editingAlert.favourite_record_id || editingAlert.favourite_port_id || editingAlert.favorite_port_id || editingAlert.freight_id || editingAlert.favourite_product_id || editingAlert.favorite_product_id || editingAlert.product_id || item.id)
        : (isFreight ? ((item as any).favoritePortId || (item as any).favouritePortId || (item as any).freightId || item.id) : (item.favoriteProductId || item.id));

      if (!favId) {
        toast.error('Item ID not found.');
        setAlertError('Item ID not found.');
        return;
      }
      
      const alertType = editingAlert?.type || editingAlert?.alert_type || (isFreight ? "FREIGHT" : "PRODUCT");
      const payload: any = {
        favourite_record_id: String(favId),
        type: String(alertType).toUpperCase(),
        alert_price: val
      };
      if (isFreight) {
        payload.favourite_port_id = String(favId);
        payload.shipping_container = item.shipBy || item.term;
      }
      
      let res;
      if (editingAlertId) {
        res = await updatePriceAlertAction(editingAlertId, payload, lang);
      } else {
        res = await savePriceAlertAction(payload, lang);
      }
      
      const resMsg = res?.message || res?.error || '';
      const isErrorMsg = 
        !res?.success ||
        /become a member/i.test(resMsg) ||
        /membership/i.test(resMsg) ||
        /limit over/i.test(resMsg) ||
        /limit reached/i.test(resMsg) ||
        /quota/i.test(resMsg) ||
        /not allowed/i.test(resMsg) ||
        /unauthorized/i.test(resMsg) ||
        /forbidden/i.test(resMsg);

      if (!isErrorMsg && res?.success) {
        recordCreation('success');
        chartAction('alert_submit', alertAction, 'success');
        setShowAlertInput(false);
        setAlertInputValue('');
        setEditingAlertId(null);
        setAlertError('');
        setAlertSuccess(res.message || (editingAlertId ? 'Alert updated successfully!' : 'Alert saved successfully!'));
        toast.success(res.message || (editingAlertId ? 'Price alert updated successfully!' : 'Price alert saved successfully!'));
        setTimeout(() => setAlertSuccess(''), 3000);
        
        if (activeTab !== 'Alert Setups') {
          setActiveTab('Alert Setups');
        }
        setRefreshAlerts(prev => prev + 1);
      } else {
        recordCreation('failure');
        chartAction('alert_submit', alertAction, 'failure');
        const errorText = res?.error || res?.message || 'Failed to save alert.';
        setAlertSuccess('');
        setAlertError(errorText);
        toast.error(errorText);

        // Check if error is due to membership, free trial, or quota restriction
        const isMembershipRestricted = 
          /become a member/i.test(resMsg) ||
          /membership/i.test(resMsg) ||
          /limit over/i.test(resMsg) ||
          /limit reached/i.test(resMsg) ||
          /quota/i.test(resMsg) ||
          res?.response_indication === 'MEMBERSHIP_REQUIRED' ||
          res?.response_indication === 'LIMIT_OVER';

        if (isMembershipRestricted) {
          const status = getMembershipStatus(null, lang);
          if (status.isMember) {
            // Quota limit exceeded for existing member
            setKycTitle('Upgrade Your Plan');
            setKycMessage(
              errorText || 'You have already utilized your quota. Please upgrade your membership plan to create custom price alerts.'
            );
            setKycIndicationText('Upgrade Plan');
            setKycRedirectUrl(`/${lang}/membership`);
            setKycType('warning');
            setKycIcon('fa-solid fa-crown');
            setIsKYCModalOpen(true);
          } else {
            // Free Trial Popup (User is not yet a member or guest)
            setKycTitle('Free Trial');
            setKycMessage(
              'Start your free trial today and unlock real-time price alerts, commodity charts, and market tracking.'
            );
            setKycIndicationText('Free Trial');
            setKycRedirectUrl(status.redirectUrl);
            setKycType('info');
            setKycIcon('fa-solid fa-gift');
            setIsKYCModalOpen(true);
          }
        }
      }
    } catch (e: any) {
      toast.error('Network error. Please try again.');
      recordCreation('failure');
      chartAction('alert_submit', alertAction, 'failure');
      setAlertError('Network error. Please try again.');
    }
  };

  const handleAlertInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const valStr = e.target.value;
    setAlertInputValue(valStr);
    
    if (valStr.trim() === '') {
      setAlertError('');
      return;
    }
    
    const val = Number(valStr);
    const minLimit = alertRange?.min || (!isFreight ? supportResistance?.support : undefined);
    const maxLimit = alertRange?.max || (!isFreight ? supportResistance?.resistance : undefined);

    if (!editingAlertId && minLimit !== undefined && maxLimit !== undefined) {
      if (val < minLimit || val > maxLimit) {
        setAlertError(`Alert limit reached! Allowed range: $${minLimit} - $${maxLimit}`);
      } else {
        setAlertError('');
      }
    } else {
      if (val <= 0) {
        setAlertError('Please enter a valid price.');
      } else {
        setAlertError('');
      }
    }
  };

  const getFlagUrl = (flagPath?: string) => {
    if (!flagPath) return null;
    const baseUrl = process.env.NEXT_PUBLIC_ASSETS_URL || 'https://assets.agriguruonline.com';
    return flagPath.startsWith('http') ? flagPath : `${baseUrl}/${flagPath.replace(/^\//, '')}`;
  };

  const getProductImgUrl = (imgPath?: string) => {
    if (!imgPath) return null;
    const baseUrl = process.env.NEXT_PUBLIC_ASSETS_URL || 'https://assets.agriguruonline.com';
    return imgPath.startsWith('http') ? imgPath : `${baseUrl}/${imgPath.replace(/^\//, '')}`;
  };

  const tabs = useMemo(() => {
    return isFreight
      ? ['Overview', 'Alert Setups', 'AI Predict', 'Historical']
      : ['Overview', 'Alert Setups', 'AI Predict', 'Historical', 'Specifications'];
  }, [isFreight]);

  const renderFlagIcon = (
    flagPath?: string,
    alt = '',
    className = 'w-4 h-3 lg:w-5 lg:h-3.5 object-cover rounded-[2px] border border-border shrink-0'
  ) => {
    if (!flagPath) return null;
    if (!flagPath.includes('/') && !flagPath.includes('.') && !flagPath.startsWith('http')) {
      return <span className="text-[13px] sm:text-[14px] leading-none shrink-0">{flagPath}</span>;
    }
    const url = getFlagUrl(flagPath);
    if (!url) return null;
    return (
      <Image
        src={url}
        alt={alt}
        title={alt}
        width={20}
        height={14}
        className={className}
        unoptimized={url.startsWith('data:') || url.startsWith('blob:')}
      />
    );
  };

  const freightRoute = useMemo(() => {
    if (!isFreight) return null;

    let pol = item.pol || apiProduct?.loading_port?.name || (apiProduct as any)?.origin?.name || '';
    let pod = item.pod || apiProduct?.destination_port?.name || (apiProduct as any)?.destination?.name || '';

    const prodTitle = String(item.product || apiProduct?.product?.name || apiProduct?.name || '');
    if ((!pol || !pod) && prodTitle) {
      if (prodTitle.includes('→')) {
        const parts = prodTitle.split('→');
        if (!pol) pol = parts[0]?.trim() || '';
        if (!pod) pod = parts[1]?.trim() || '';
      } else if (prodTitle.includes('->')) {
        const parts = prodTitle.split('->');
        if (!pol) pol = parts[0]?.trim() || '';
        if (!pod) pod = parts[1]?.trim() || '';
      }
    }

    if (!pol) pol = 'Origin';
    if (!pod) pod = 'Destination';

    const polFlag =
      item.polFlag ||
      item.countryFlag ||
      apiProduct?.loading_port?.country?.flag ||
      apiProduct?.loading_port?.flag ||
      apiProduct?.country?.flag ||
      '';
    const podFlag =
      item.podFlag ||
      apiProduct?.destination_port?.country?.flag ||
      apiProduct?.destination_port?.flag ||
      (apiProduct as any)?.pod?.country?.flag ||
      (apiProduct as any)?.pod_flag ||
      '';

    return {
      pol,
      pod,
      polFlag,
      podFlag,
    };
  }, [isFreight, item.pol, item.pod, item.polFlag, item.countryFlag, item.podFlag, item.product, apiProduct]);

  useEffect(() => {
    if (isFreight && activeTab === 'Specifications') {
      setActiveTab('Overview');
    }
  }, [isFreight, activeTab]);

  const timeframeLabel = {
    '1W': '1 week',
    '1M': '1 month',
    '6M': '6 months',
    '1Y': '1 year',
    '5Y': '5 years',
    'ALL': 'all time',
  }[timeRange];

  const strokeColor = isPositive ? 'var(--brand-green)' : 'var(--brand-red)';
  const fillColorId = isPositive ? 'colorPriceGreen' : 'colorPriceRed';

  const defaultPacking = apiProduct?.product?.packing_types?.find((p: any) => p.is_default)?.packing_type?.title;
  
  const defaultPackingStr = defaultPacking || '50 kg';
  const bagWeightMatch = defaultPackingStr.toLowerCase().match(/(\d+(?:\.\d+)?)\s*kg/);
  const bagWeight = bagWeightMatch ? parseFloat(bagWeightMatch[1]) : (defaultPackingStr.toLowerCase().includes('mt') ? 1000 : 50);
  
  const roundedPrice = Math.round(periodLatestPoint.price);
  const pricePerBag = (roundedPrice / 1000) * bagWeight;

  const containerTitle = apiProduct?.shipping_container?.title || item.shipBy || '20FT FCL';
  const loadingCapacity = apiProduct?.loading_capacity || 26;
  const numericCapacityMatch = String(loadingCapacity).match(/(\d+(?:\.\d+)?)/);
  const numericCapacity = numericCapacityMatch ? parseFloat(numericCapacityMatch[1]) : 26;
  const fobPrice = apiProduct?.fob_price != null ? apiProduct.fob_price : (productDetails?.loading_ports?.[0]?.price ?? null);

  // Lightweight 60fps Custom Dot Renderer (zero raster/pulse GPU thrashing)
  const renderCustomDot = useCallback((props: any) => {
    const { cx, cy, payload } = props;
    if (!payload || cx == null || cy == null) return null;

    const hasComment = Boolean(
      payload.product_comment ||
      payload.freight_comment ||
      payload.comment ||
      payload.remarks
    );

    if (!hasComment) return null;

    const isSelected = selectedCommentPoint?.date === payload.date;

    return (
      <g
        key={`comment-dot-${payload.date}`}
        className="cursor-pointer group select-none"
        onClick={(e) => {
          e.stopPropagation();
          chartAction('comment_open');
          setSelectedCommentPoint(payload);
        }}
      >
        <circle
          cx={cx}
          cy={cy}
          r={isSelected ? 8 : 6}
          fill="var(--brand-blue)"
          opacity={0.35}
        />
        <circle
          cx={cx}
          cy={cy}
          r={isSelected ? 4.5 : 3.5}
          fill="var(--brand-blue)"
          stroke="var(--card)"
          strokeWidth={1.5}
        />
        <circle
          cx={cx}
          cy={cy}
          r={1.2}
          fill="var(--foreground)"
        />
      </g>
    );
  }, [selectedCommentPoint?.date]);

  // Throttled mouse move to prevent 60fps re-renders of the entire 4,000-line component
  const lastHoveredDateRef = useRef<string | null>(null);

  const handleChartMouseMove = useCallback((e: any) => {
    if (e && e.activePayload && e.activePayload.length) {
      const d = e.activePayload[0].payload;
      if (d && d.date !== lastHoveredDateRef.current) {
        lastHoveredDateRef.current = d.date;
        setHoveredPoint(d);
      }
    }
  }, []);

  const handleChartMouseLeave = useCallback(() => {
    if (lastHoveredDateRef.current !== null) {
      lastHoveredDateRef.current = null;
      setHoveredPoint(null);
    }
  }, []);

  // Throttled Brush onChange via requestAnimationFrame
  const brushRafRef = useRef<number | null>(null);

  const handleBrushChange = useCallback((newIndex: any) => {
    if (!newIndex || newIndex.startIndex === undefined) return;
    if (analyticsMarket && (newIndex.startIndex !== brushStartIndex || newIndex.endIndex !== brushEndIndex)) {
      clearTimeout(brushAnalyticsTimer.current);
      brushAnalyticsTimer.current = setTimeout(() => chartAction('chart_brush'), 500);
    }
    if (brushRafRef.current) cancelAnimationFrame(brushRafRef.current);
    brushRafRef.current = requestAnimationFrame(() => {
      setBrushStartIndex(newIndex.startIndex);
      setBrushEndIndex(newIndex.endIndex);
    });
  }, [analyticsMarket, brushStartIndex, brushEndIndex, chartAction]);

  return (
    <div
      ref={chartRef}
      className="w-full h-full flex flex-col bg-background text-foreground select-none min-h-0 relative"
      onClick={() => {
        if (selectedCommentPoint) setSelectedCommentPoint(null);
      }}
    >
      {/* 1. Header (Sticky Top / Shrink-0) - Fully Draggable on Mobile */}
      <div
        className="shrink-0 px-2.5 min-[390px]:px-4 lg:px-6 py-2 min-[390px]:py-2.5 lg:py-3.5 flex items-center justify-between border-b border-border bg-card z-20 cursor-grab lg:cursor-default active:cursor-grabbing touch-none select-none gap-2 lg:gap-4"
        onTouchStart={(e) => {
          if (!isFullScreen && onDragStart) onDragStart(e.touches[0].clientY);
        }}
        onTouchMove={(e) => {
          if (!isFullScreen && onDragMove) onDragMove(e.touches[0].clientY);
        }}
        onTouchEnd={() => {
          if (!isFullScreen && onDragEnd) onDragEnd();
        }}
        onTouchCancel={() => {
          if (!isFullScreen && onDragEnd) onDragEnd();
        }}
        onMouseDown={(e) => {
          if (!isFullScreen && onDragStart) {
            onDragStart(e.clientY);
            const onMouseMove = (m: MouseEvent) => {
              if (onDragMove) onDragMove(m.clientY);
            };
            const onMouseUp = () => {
              if (onDragEnd) onDragEnd();
              document.removeEventListener('mousemove', onMouseMove);
              document.removeEventListener('mouseup', onMouseUp);
            };
            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);
          }
        }}
      >
        {/* Left: Flag, Title, Subtitle */}
        <div className="flex items-center gap-1.5 min-[390px]:gap-2.5 flex-1 min-w-0 pr-1">
          {isFullScreen && !onClose && (
            <Link
              href={isFreight ? `/${lang || 'en'}/freight-charts` : `/${lang || 'en'}/product-charts`}
              onClick={(e) => {
                e.preventDefault();
                chartAction('chart_back');
                const targetHref = isFreight ? `/${lang || 'en'}/freight-charts` : `/${lang || 'en'}/product-charts`;
                if (typeof window !== 'undefined') {
                  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
                }
                router.push(targetHref);
              }}
              className="group flex items-center justify-center w-7 h-7 min-[390px]:w-8 min-[390px]:h-8 rounded-full bg-card border border-border shadow-xs text-foreground hover:text-brand-blue hover:border-brand-blue active:scale-95 shrink-0 cursor-pointer"
              aria-label="Go Back"
            >
              <i className="fa-solid fa-arrow-left text-[12px] min-[390px]:text-[13px] text-foreground group-hover:text-brand-blue group-hover:-translate-x-0.5 transition-transform"></i>
            </Link>
          )}
          <div className="flex-1 min-w-0">
            {isFreight && freightRoute ? (
              <h1 className="font-extrabold text-[13px] min-[390px]:text-[15px] sm:text-[16px] lg:text-[18px] xl:text-[19px] tracking-tight leading-tight text-foreground uppercase truncate flex items-center gap-1.5 min-w-0">
                <span className="flex items-center gap-1.5 truncate min-w-0 shrink">
                  {renderFlagIcon(freightRoute.polFlag, `${freightRoute.pol} Flag`)}
                  <span className="truncate">{freightRoute.pol}</span>
                </span>
                <i className="fa-solid fa-arrow-right text-[10px] sm:text-[12px] text-muted-foreground shrink-0 mx-0.5"></i>
                <span className="flex items-center gap-1.5 truncate min-w-0 shrink">
                  {renderFlagIcon(freightRoute.podFlag, `${freightRoute.pod} Flag`)}
                  <span className="truncate">{freightRoute.pod}</span>
                </span>
              </h1>
            ) : (
              <div className="flex items-center gap-1.5 min-w-0 w-full flex-wrap sm:flex-nowrap">
                {(item.countryFlag || apiProduct?.country?.flag) && (
                  <Image
                    src={getFlagUrl(item.countryFlag || apiProduct?.country?.flag)!}
                    alt={`${item.country || 'Country'} Flag`}
                    title={`${item.country || 'Country'} Flag`}
                    width={20}
                    height={14}
                    className="w-4 h-3 lg:w-5 lg:h-3.5 object-cover rounded-[2px] border border-border shrink-0"
                  />
                )}
                <h1 className="font-extrabold text-[13px] min-[390px]:text-[15px] sm:text-[16px] lg:text-[18px] xl:text-[19px] tracking-tight leading-tight text-foreground uppercase line-clamp-1 flex-1 min-w-0">
                  {item.product || apiProduct?.product?.name}
                </h1>
              </div>
            )}
            <div className="flex items-center gap-1.5 text-[10px] min-[390px]:text-[11px] sm:text-[12px] mt-1 whitespace-nowrap overflow-hidden">
              {isFreight ? (
                <>
                  <span className="font-semibold text-foreground/80 truncate">Ocean Freight</span>
                  <span className="w-1 h-1 rounded-full bg-border shrink-0"></span>
                  <span className="font-semibold text-foreground/80 shrink-0">{item.shipBy || item.term || 'Container'}</span>
                </>
              ) : (
                <>
                  <span className="font-semibold text-foreground/80 truncate">{item.country || apiProduct?.country?.name || 'Global'}</span>
                  <span className="w-1 h-1 rounded-full bg-border shrink-0"></span>
                  <span className="font-semibold text-foreground/80 shrink-0">{item.term || apiProduct?.shipping_term?.title || 'FOB'}</span>
                  <span className="w-1 h-1 rounded-full bg-border shrink-0"></span>
                  <span className="font-semibold text-foreground/80 shrink-0">{item.shipBy || apiProduct?.shipping_container?.title || '20FT FCL'}</span>
                  <span className="w-1 h-1 rounded-full bg-border shrink-0"></span>
                  <div className="flex items-center gap-1 shrink-0 truncate">
                    <span className="bg-muted text-foreground/70 px-1 py-0.5 rounded text-[8px] sm:text-[9px] font-bold tracking-wider">POL</span>
                    <span className="font-medium text-foreground/80 truncate">{item.pol || apiProduct?.loading_port?.name || 'Port'}</span>
                  </div>
                  {['CNF', 'CIF'].includes(item.term || apiProduct?.shipping_term?.title || '') && (
                    <>
                      <span className="w-1 h-1 rounded-full bg-border shrink-0"></span>
                      <div className="flex items-center gap-1 shrink-0 truncate">
                        <span className="bg-muted text-foreground/70 px-1 py-0.5 rounded text-[8px] sm:text-[9px] font-bold tracking-wider">POD</span>
                        <span className="font-medium text-foreground/80 truncate">{item.pod || apiProduct?.destination_port?.name || 'Port'}</span>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Information Icon to trigger Specifications & Description Modal (Products only) */}
          {!isFreight && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openSpecifications();
              }}
              className="flex items-center justify-center w-5 h-5 rounded-full bg-brand-blue/10 text-brand-blue border border-brand-blue/30 shadow-xs hover:scale-110 active:scale-90 transition-transform cursor-pointer shrink-0 ml-1"
              title="View Specifications & Description"
              aria-label="View Specifications & Description"
            >
              <i className="fa-solid fa-info text-[9px]"></i>
            </button>
          )}
        </div>

        {/* Center: Desktop Navigation Tabs (Visible on >= lg) */}
        <div className="hidden lg:flex items-center gap-1 bg-muted p-1 rounded-xl border border-border shadow-xs">
          {tabs.map(tab => (
            <button
              key={tab}
              onClick={() => selectChartTab(tab)}
              className={`py-1.5 px-3.5 text-[13px] font-bold rounded-lg  cursor-pointer ${activeTab === tab
                  ? 'bg-card text-brand-blue shadow-xs font-bold'
                  : 'text-foreground/75 hover:text-foreground hover:bg-black/5 dark:hover:bg-white/5'
                }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Right: Price, Trend Change & Top Right Close Cross Button */}
        <div className="flex items-center gap-2 lg:gap-3 shrink-0">
          <div className="text-right">
            <div className={`flex items-center justify-end gap-1 font-bold text-[15px] min-[390px]:text-[17px] sm:text-[18px] lg:text-[20px] tracking-tight  ${currentIsPositive ? 'text-brand-green' : 'text-brand-red'
              }`}>
              <span>${currentDisplayPrice.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
              <span className="text-[11px] min-[390px]:text-[12px] lg:text-[13px]">{currentIsPositive ? '▲' : '▼'}</span>
            </div>
            <div className="text-[10px] min-[390px]:text-[11px] sm:text-[12px] font-medium mt-0.5 whitespace-nowrap flex items-center justify-end gap-1">
              <span className="text-foreground/50">Change:</span>
              <span className={currentIsPositive ? 'text-brand-green' : 'text-brand-red'}>
                {currentIsPositive ? `+$${Math.abs(currentChangeVal).toFixed(0)}` : `-$${Math.abs(currentChangeVal).toFixed(0)}`}
              </span>
            </div>
          </div>

          {/* Dedicated Top-Right Cross Icon */}
          {onClose && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="w-8 h-8 lg:w-9 lg:h-9 rounded-full flex items-center justify-center bg-card border border-border text-foreground hover:text-brand-blue  active:scale-95 cursor-pointer ml-1 sm:ml-2 shadow-xs"
              aria-label="Close popup"
              title="Close (Esc)"
            >
              <i className="fa-solid fa-xmark text-sm lg:text-base"></i>
            </button>
          )}
        </div>
      </div>

      {/* Top Navigation Tabs Bar for Mobile (Revealed on FullScreen) */}
      <div
        className={`lg:hidden shrink-0 flex items-center px-3 min-[390px]:px-4 overflow-x-auto scrollbar-hide bg-card border-b border-border   ${isFullScreen ? 'h-11 opacity-100' : 'h-0 opacity-0 overflow-hidden pointer-events-none border-b-0'
          }`}
      >
        {tabs.map(tab => (
          <button
            key={tab}
            onClick={() => {
              selectChartTab(tab);
              if (typeof window !== 'undefined' && window.innerWidth < 1024 && tabContentRef.current) {
                tabContentRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              }
            }}
            className={`py-2 px-2.5 min-[390px]:px-4 text-[12px] min-[390px]:text-[14px] font-bold whitespace-nowrap border-b-2 cursor-pointer ${activeTab === tab
                ? 'border-brand-blue text-brand-blue'
                : 'border-transparent text-foreground/75 hover:text-foreground'
              }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* 2. Scrollable Body Content (Responsive Split: Left Main Area + Right Sidebar on Desktop) */}
      <div 
        ref={mainScrollContainerRef}
        className={`flex-1 px-2.5 min-[390px]:px-3.5 lg:p-5 pt-2.5 min-[390px]:pt-3 pb-4 scrollbar-hide lg:flex lg:flex-row lg:gap-5 min-h-0 ${isFullScreen
          ? 'overflow-y-auto overscroll-contain'
          : 'overflow-hidden'
        }`}>
        {/* LEFT COLUMN: Chart + Dynamic Tab Content */}
        <div className="w-full lg:flex-1 lg:overflow-y-auto lg:pr-2.5 lg:[scrollbar-gutter:stable] space-y-3.5 scrollbar-thin min-w-0 bg-background" ref={historicalRef}>
          {/* Chart Card */}
          <div 
            className={`w-full bg-card rounded-2xl border border-border p-2.5 min-[390px]:p-3.5 lg:p-4 shadow-xs ${
            activeTab === 'Alert Setups'
              ? 'sticky top-0 z-20 bg-background lg:static lg:top-auto'
              : ''
          }`}>
            {/* Over timeframe header with exact date range */}
            <div
              className="flex flex-col items-center justify-center text-center pb-2 cursor-grab lg:cursor-default active:cursor-grabbing touch-none select-none"
              onTouchStart={(e) => {
                if (!isFullScreen && onDragStart) onDragStart(e.touches[0].clientY);
              }}
              onTouchMove={(e) => {
                if (!isFullScreen && onDragMove) onDragMove(e.touches[0].clientY);
              }}
              onTouchEnd={() => {
                if (!isFullScreen && onDragEnd) onDragEnd();
              }}
              onMouseDown={(e) => {
                if (!isFullScreen && onDragStart) {
                  onDragStart(e.clientY);
                  const onMouseMove = (m: MouseEvent) => {
                    if (onDragMove) onDragMove(m.clientY);
                  };
                  const onMouseUp = () => {
                    if (onDragEnd) onDragEnd();
                    document.removeEventListener('mousemove', onMouseMove);
                    document.removeEventListener('mouseup', onMouseUp);
                  };
                  document.addEventListener('mousemove', onMouseMove);
                  document.addEventListener('mouseup', onMouseUp);
                }
              }}
            >
              <div className="flex items-center gap-1.5 text-[12px] lg:text-[13px] text-foreground/80 font-medium">
                <span>Over {timeframeLabel}</span>
                <span className="text-foreground/30">•</span>
                <span className="text-[11px] lg:text-[12px] text-foreground/50">
                  {periodStartPoint.formattedDate} — {periodLatestPoint.formattedDate}
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[12px] lg:text-[13px] font-medium text-foreground/50">Change:</span>
                <span className={`text-[13px] lg:text-[14px] font-bold ${isPositive ? 'text-brand-green' : 'text-brand-red'}`}>
                  {isPositive ? `+$${Math.abs(timeframeDiff).toFixed(0)}` : `-$${Math.abs(timeframeDiff).toFixed(0)}`}
                </span>
              </div>
            </div>

            {/* Area / Line Chart with Range Slider Brush & Direct Tooltip Comments */}
            <div ref={chartPlotRef} className="w-full h-[140px] min-[390px]:h-[175px] sm:h-[210px] lg:h-[270px] xl:h-[300px] relative">
              <div className="absolute inset-0 flex flex-col items-center justify-center no-export pointer-events-none opacity-10 dark:opacity-15 z-0 select-none">
                <Image
                  src="/logo.svg"
                  alt=""
                  width={200}
                  height={50}
                  className="w-[60%] max-w-[200px] h-auto grayscale object-contain dark:invert"
                />
              </div>
              
              {isLoading && chartData.length === 0 && (
                <div className="no-export absolute inset-0 z-10 flex flex-col items-center justify-center bg-background/80 rounded-md">
                   <div className="w-full h-full flex flex-col justify-end p-4 opacity-30 gap-2">
                     <div className="h-1/3 border-b border-border w-full flex items-end"><div className="w-full h-[2px] bg-brand-blue/30 scale-x-75 origin-left rounded-full"></div></div>
                     <div className="h-1/3 border-b border-border w-full flex items-end"><div className="w-full h-[2px] bg-brand-blue/30 scale-x-50 origin-left rounded-full"></div></div>
                     <div className="h-1/3 w-full flex items-end"><div className="w-full h-[2px] bg-brand-blue/30 scale-x-90 origin-left rounded-full"></div></div>
                   </div>
                   <div className="absolute inset-0 flex items-center justify-center">
                     <div className="flex items-center gap-2 bg-background px-3 py-1.5 rounded-full shadow-sm border border-border">
                        <i className="fa-solid fa-chart-line text-brand-blue"></i>
                        <span className="text-[12px] font-medium text-foreground/70">Loading Chart...</span>
                     </div>
                   </div>
                </div>
              )}

              {isLoading && chartData.length > 0 && (
                <div className="no-export absolute top-2 right-4 z-10 flex items-center gap-1.5 bg-background/90 px-2 py-1 rounded-full shadow-sm border border-border">
                  <i className="fa-solid fa-circle-notch fa-spin text-brand-blue text-[10px]"></i>
                  <span className="text-[10px] font-semibold text-foreground/70">Updating...</span>
                </div>
              )}
              <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={chartData}
                    margin={{ top: 12, right: 6, left: 0, bottom: 0 }}
                    onMouseMove={handleChartMouseMove}
                    onMouseLeave={handleChartMouseLeave}
                    onTouchMove={handleChartMouseMove}
                    onTouchEnd={handleChartMouseLeave}
                  >
                    <defs>
                      <linearGradient id="colorPriceGreen" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--brand-green)" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="var(--brand-green)" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="colorPriceRed" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--brand-red)" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="var(--brand-red)" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" strokeOpacity={0.7} />
                    <XAxis
                      dataKey="date"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)", fontWeight: 500 }}
                      dy={5}
                      minTickGap={24}
                      tickFormatter={(val) => {
                        const d = new Date(val);
                        if (isNaN(d.getTime())) return val;
                        return fastFormatDate(d, new Date().getFullYear()).shortDate;
                      }}
                    />
                    <YAxis 
                      domain={[
                        (dataMin: number) => Math.min(dataMin - 2, (supportResistance.support || dataMin) - 2),
                        (dataMax: number) => Math.max(dataMax + 2, (supportResistance.resistance || dataMax) + 2)
                      ]}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: "var(--muted-foreground)", fontWeight: 500 }}
                      tickFormatter={(value) => `$${Math.round(value)}`}
                      width={42}
                    />
                    <Tooltip
                      isAnimationActive={false}
                      wrapperStyle={{ pointerEvents: 'none' }}
                      wrapperClassName="no-export"
                      cursor={{ className: "no-export" }}
                      content={PriceTooltip}
                    />

                    {showAlertInput && (
                      <>
                        <ReferenceLine 
                          y={basePrice} 
                          stroke="#1d92eb" 
                          strokeWidth={1.5}
                          strokeDasharray="4 4" 
                          strokeOpacity={0.8} 
                          label={(props: any) => {
                            const { viewBox } = props;
                            const { x, y, width } = viewBox;
                            return (
                              <g>
                                <rect x={x} y={y - 12} width={82} height={24} fill="#1d92eb" rx={12} />
                                <text x={x + 41} y={y} fill="#fff" fontSize={11} fontWeight="bold" textAnchor="middle" dominantBaseline="central">Current Rate</text>
                                <circle cx={x + width} cy={y} r={4} fill="#1d92eb" />
                              </g>
                            );
                          }}
                        />

                        {alertInputValue && !isNaN(Number(alertInputValue)) && Number(alertInputValue) > 0 && (
                          <ReferenceLine 
                            y={Number(alertInputValue)} 
                            stroke="#f59e0b" 
                            strokeWidth={1.5}
                            strokeDasharray="4 4" 
                            strokeOpacity={0.8} 
                            label={(props: any) => {
                              const { viewBox } = props;
                              const { x, y, width } = viewBox;
                              return (
                                <g>
                                  <rect x={x + width - 90} y={y - 12} width={82} height={24} fill="#f59e0b" rx={12} />
                                  <text x={x + width - 49} y={y} fill="#fff" fontSize={11} fontWeight="bold" textAnchor="middle" dominantBaseline="central">Desired Rate</text>
                                  <circle cx={x + width} cy={y} r={4} fill="#f59e0b" />
                                </g>
                              );
                            }}
                          />
                        )}
                      </>
                    )}

                    <Area
                      type="monotone"
                      dataKey="price"
                      stroke={strokeColor}
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill={`url(#${fillColorId})`}
                      activeDot={{ r: 5, fill: strokeColor, stroke: "var(--card)", strokeWidth: 2, className: 'no-export pointer-events-none' }}
                      dot={renderCustomDot}
                      isAnimationActive={false}
                    />

                    {/* Interactive Chart Range Slider Brush */}
                    <Brush
                      dataKey="shortDate"
                      height={18}
                      stroke={strokeColor}
                      fill={isPositive ? 'rgba(42, 175, 133, 0.08)' : 'rgba(219, 95, 103, 0.08)'}
                      travellerWidth={8}
                      tickFormatter={() => ''}
                      startIndex={brushStartIndex}
                      endIndex={brushEndIndex}
                      onChange={handleBrushChange}
                    />
                  </AreaChart>
                </ResponsiveContainer>
            </div>

            {/* Market note markers */}
            {commentPointsCount > 0 && (
              <div className="flex items-center justify-between text-[11px] text-brand-blue font-semibold pt-2 pb-0.5 px-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex h-2.5 w-2.5 rounded-full bg-brand-blue" />
                  <span>Blue dots on the chart indicate market notes</span>
                </div>
                <span className="text-[10px] bg-brand-blue/10 px-2 py-0.5 rounded-md font-bold text-brand-blue">
                  {commentPointsCount} {commentPointsCount === 1 ? 'Note' : 'Notes'}
                </span>
              </div>
            )}

            {/* Keep the inline note tied to an explicit selection so hovering
                over the graph cannot change the height of the scroll area. */}
            {selectedCommentPoint && (
              <div
                className="relative mt-2.5 bg-card border border-brand-blue/30 rounded-2xl p-3 shadow-md"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={() => setSelectedCommentPoint(null)}
                  className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-background text-foreground/80 hover:text-brand-blue shadow-xs flex items-center justify-center text-[10px] transition-transform active:scale-90 cursor-pointer border border-border"
                  aria-label="Close note"
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>

                <div className="flex items-center gap-2 mb-1.5 pr-6">
                  <div className="w-6 h-6 rounded-full bg-brand-blue text-white flex items-center justify-center text-[10px] shrink-0 shadow-xs">
                    <i className="fa-solid fa-comment-dots"></i>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold text-brand-blue uppercase tracking-wider">
                      Market Note
                    </span>
                    <span className="text-foreground/30">•</span>
                    <span className="text-[11px] font-bold text-foreground">
                      {selectedCommentPoint.formattedDate} (${selectedCommentPoint.price.toFixed(0)} PMT)
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 pt-1.5 border-t border-border">
                  {selectedCommentPoint.product_comment && (
                    <div className="bg-background/60 rounded-xl px-2.5 py-2 border border-border">
                      <div className="text-[9px] font-bold text-brand-blue uppercase flex items-center gap-1 mb-0.5">
                        <i className="fa-solid fa-wheat-awn text-[9px]"></i>
                        <span>Product Insight</span>
                      </div>
                      <p className="text-[11px] font-medium text-foreground leading-snug">
                        {selectedCommentPoint.product_comment}
                      </p>
                    </div>
                  )}

                  {selectedCommentPoint.freight_comment && (
                    <div className="bg-background/60 rounded-xl px-2.5 py-2 border border-border">
                      <div className="text-[9px] font-bold text-purple-600 dark:text-purple-400 uppercase flex items-center gap-1 mb-0.5">
                        <i className="fa-solid fa-ship text-[9px]"></i>
                        <span>Freight & Logistics</span>
                      </div>
                      <p className="text-[11px] font-medium text-foreground leading-snug">
                        {selectedCommentPoint.freight_comment}
                      </p>
                    </div>
                  )}

                  {selectedCommentPoint.comment && !selectedCommentPoint.product_comment && (
                    <div className="bg-background/60 rounded-xl px-2.5 py-2 border border-border">
                      <p className="text-[11px] font-medium text-foreground leading-snug">
                        {selectedCommentPoint.comment}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Timeline Selector: 1W, 1M, 6M, 1Y, 5Y, ALL + AI Predict */}
            <div className="flex items-center justify-between border-t border-border pt-2.5 mt-2 px-0.5">
              <div className="grid grid-cols-6 gap-1 min-[390px]:gap-1.5 w-full">
                {ranges.map(range => (
                  <button
                    key={range}
                    onClick={() => {
                      if (timeRange !== range) chartAction('time_range', range);
                      setTimeRange(range);
                      setHoveredPoint(null);
                      setSelectedCommentPoint(null);
                    }}
                    className={`text-[12px] font-bold py-1.5 rounded-lg cursor-pointer text-center transition-colors ${timeRange === range
                        ? 'text-white bg-brand-blue shadow-xs font-extrabold'
                        : 'text-foreground/75 hover:text-foreground hover:bg-muted'
                      }`}
                  >
                    {range}
                  </button>
                ))}
              </div>
            </div>

            {/* Swipe up for details hint (Mobile only when half-sheet) */}
            {!isFullScreen && (
              <div data-analytics-action="expand_mobile_chart"
                onClick={() => {
                  if (onDragStart) onDragStart(0);
                  if (onDragMove) onDragMove(-100);
                  if (onDragEnd) onDragEnd();
                }}
                className="lg:hidden flex flex-col items-center justify-center pt-3.5 pb-0.5 text-foreground/40 animate-bounce cursor-pointer"
              >
                <i className="fa-solid fa-angles-up text-[10px] mb-1"></i>
                <span className="text-[9px] font-bold uppercase tracking-widest text-brand-blue">Swipe up for details</span>
              </div>
            )}
          </div>



          {/* Dynamic Content Below Chart (Visible on FullScreen or Desktop) */}
          <div
            ref={tabContentRef}
            className={`transition-opacity ${isFullScreen ? 'opacity-100' : 'opacity-0 lg:opacity-100 pointer-events-none lg:pointer-events-auto'}`}
          >
            {activeTab === 'Specifications' && !isFreight ? (
              /* TAB 3: PRODUCT SPECIFICATIONS VIEW */
              <div className="space-y-3.5">
                {/* Header / Summary Card */}
                <div className="bg-card rounded-2xl border border-border p-3.5 sm:p-4 shadow-xs">
                  <div className="flex items-center justify-between pb-3 border-b border-border">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-brand-blue/10 text-brand-blue flex items-center justify-center text-sm font-bold">
                        <i className="fa-solid fa-file-lines"></i>
                      </div>
                      <div>
                        <h2 className="font-extrabold text-[15px] text-foreground">Product Specifications</h2>
                        <p className="text-[11px] text-foreground/75">Quality parameters & commodity description</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={openSpecifications}
                      className="text-[11px] font-bold px-2.5 py-1 bg-brand-blue text-white hover:opacity-90 rounded-lg shadow-xs flex items-center gap-1 cursor-pointer transition-opacity"
                    >
                      <i className="fa-solid fa-up-right-from-square text-[10px]"></i>
                      <span>Full View</span>
                    </button>
                  </div>

                  {/* Product Description */}
                  {productDescClean && (
                    <div className="mt-3 bg-background/50 p-3 rounded-xl border border-border">
                      <div className="text-[10px] font-bold text-foreground/50 uppercase tracking-wider mb-1">
                        Commodity Description
                      </div>
                      <p className="text-[12px] text-foreground leading-relaxed font-medium">
                        {productDescClean}
                      </p>
                    </div>
                  )}

                  {/* Dynamic Specifications Table */}
                  <div className="mt-3 overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                    <table className="w-full text-xs text-left table-fixed">
                      <tbody className="divide-y divide-ag-header-border">
                        {parsedSpecs.tableData.map((row, i) => (
                          <tr key={i} className="hover:bg-muted ">
                            <td className="px-3.5 py-2.5 font-bold text-foreground/80 bg-background/40 w-1/2 border-r border-border align-top break-words">
                              {row.key}
                            </td>
                            <td className="px-3.5 py-2.5 text-foreground font-semibold align-top break-words">
                              {row.value}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Packaging Specifications Card */}
                <div className="bg-card rounded-2xl border border-border p-3.5 sm:p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center text-sm font-bold">
                        <i className="fa-solid fa-box-open"></i>
                      </div>
                      <h3 className="font-extrabold text-[14px] text-foreground">Packaging & Containerization</h3>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-brand-blue/10 text-brand-blue rounded-md">
                      {containerTitle}
                    </span>
                  </div>

                  <div className="bg-background/50 p-3 rounded-xl border border-border space-y-2">
                    <div className="text-[10px] font-bold text-foreground/50 uppercase tracking-wider">Available Packing Types</div>
                    <div className="flex flex-wrap gap-1.5">
                      {packingTypesList.length > 0 ? (
                        packingTypesList.map((pt: any, idx: number) => (
                          <span
                            key={idx}
                            className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg ${pt.isDefault
                                ? 'bg-brand-blue/10 text-brand-blue border border-brand-blue/30'
                                : 'bg-muted text-foreground/80'
                              }`}
                          >
                            {pt.title} {pt.isDefault ? '(Default)' : ''}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] font-semibold px-2.5 py-1 bg-brand-blue/10 text-brand-blue rounded-lg">
                          {defaultPacking || '50 kg bag (Standard)'}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-foreground/75 pt-2 border-t border-border">
                      <span>Capacity: <strong className="text-foreground">{loadingCapacity} MT</strong></span>
                      <span>Container: <strong className="text-foreground">{containerTitle}</strong> (~520 Bags)</span>
                    </div>
                  </div>
                </div>

                {/* Shipping & Delivery Terms Card */}
                <div className="bg-card rounded-2xl border border-border p-3.5 sm:p-4 shadow-xs space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center text-sm font-bold">
                      <i className="fa-solid fa-ship"></i>
                    </div>
                    <h3 className="font-extrabold text-[14px] text-foreground">Shipping & Delivery Terms</h3>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-background/50 p-2.5 rounded-xl border border-border">
                      <div className="text-[10px] font-bold text-foreground/50 uppercase">Loading Port (POL)</div>
                      <div className="text-[13px] font-bold text-foreground mt-0.5">
                        {item.pol || 'Mundra Port, India'}
                      </div>
                    </div>

                    <div className="bg-background/50 p-2.5 rounded-xl border border-border">
                      <div className="text-[10px] font-bold text-foreground/50 uppercase">Destination Port (POD)</div>
                      <div className="text-[13px] font-bold text-foreground mt-0.5">
                        {item.pod && item.pod !== 'N/A' ? item.pod : (item.term || 'Banjul, Gambia')}
                      </div>
                    </div>

                    <div className="bg-background/50 p-2.5 rounded-xl border border-border">
                      <div className="text-[10px] font-bold text-foreground/50 uppercase">Incoterm Basis</div>
                      <div className="text-[13px] font-bold text-foreground mt-0.5">
                        {item.term || 'CIF'} Delivery
                      </div>
                    </div>

                    <div className="bg-background/50 p-2.5 rounded-xl border border-border">
                      <div className="text-[10px] font-bold text-foreground/50 uppercase">Inspection Agency</div>
                      <div className="text-[13px] font-bold text-foreground mt-0.5">
                        SGS / Third-Party
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : activeTab === 'Alert Setups' ? (
              <div className="space-y-3.5">
                {isFetchingAlerts && chartAlerts.length === 0 ? (
                  <div className="grid grid-cols-1 gap-3 sm:gap-4">
                    <div className="bg-card border border-border rounded-xl shadow-sm p-4 sm:p-5 flex items-stretch gap-4 sm:gap-5 h-[100px] sm:h-[110px] animate-pulse">
                      <div className="flex flex-col items-center shrink-0 w-6">
                        <div className="w-6 h-6 sm:w-7 sm:h-7 bg-muted rounded-full"></div>
                      </div>
                      <div className="flex-1 flex flex-col justify-between min-w-0 py-0.5">
                        <div className="flex items-center justify-between w-full gap-2">
                          <div className="w-24 h-4 bg-muted rounded"></div>
                          <div className="w-20 h-4 bg-muted rounded"></div>
                        </div>
                        <div className="flex items-center justify-between w-full mt-3 sm:mt-2">
                          <div className="w-40 h-5 sm:h-6 bg-muted rounded"></div>
                          <div className="w-24 h-5 sm:h-6 bg-muted rounded"></div>
                        </div>
                        <div className="flex items-center justify-between w-full mt-4 sm:mt-3">
                          <div className="w-32 h-4 bg-muted rounded"></div>
                          <div className="w-16 h-4 bg-muted rounded"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {/* Desktop inline create form. Mobile and tablet use the bottom action bar. */}
                    {showAlertInput && !editingAlertId && (
                      <div className="hidden lg:block bg-card rounded-2xl border border-brand-blue/50 p-4 shadow-md mb-3 animate-in fade-in slide-in-from-top-2 duration-200">
                        <div className="flex items-center justify-between mb-3 border-b border-border pb-2">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-brand-blue/10 text-brand-blue flex items-center justify-center text-xs font-bold">
                              <i className="fa-solid fa-bell"></i>
                            </div>
                            <h4 className="font-extrabold text-[14px] text-foreground">Create Price Alert</h4>
                          </div>
                          <button 
                            type="button" 
                            onClick={() => { setShowAlertInput(false); setAlertError(''); setAlertSuccess(''); setEditingAlertId(null); }}
                            className="text-foreground/50 hover:text-foreground text-xs font-bold cursor-pointer"
                          >
                            <i className="fa-solid fa-xmark text-sm"></i>
                          </button>
                        </div>

                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/50 font-bold">$</span>
                          <input
                            type="number"
                            min={!isFreight ? supportResistance.support : undefined}
                            max={!isFreight ? supportResistance.resistance : undefined}
                            value={alertInputValue}
                            onChange={handleAlertInputChange}
                            className={`w-full pl-7 pr-3 py-2.5 bg-background border rounded-xl text-[14px] font-bold outline-hidden transition-colors ${alertError ? 'border-brand-red focus:border-brand-red' : 'border-border focus:border-brand-blue'}`}
                            placeholder={common.target_price || "Target Price..."}
                            autoFocus
                          />
                        </div>
                        {alertError && (
                          <div className="text-brand-red text-[11px] font-semibold mt-1.5 text-center flex items-center justify-center gap-1.5 animate-in fade-in duration-150">
                            <i className="fa-solid fa-circle-exclamation text-brand-red"></i>
                            <span>{alertError}</span>
                          </div>
                        )}

                        <div className="flex items-center gap-2 mt-3.5">
                          <button
                            type="button"
                            onClick={() => { setShowAlertInput(false); setAlertError(''); setAlertSuccess(''); setEditingAlertId(null); }}
                            className="flex-1 py-2 bg-muted text-foreground font-bold rounded-xl text-[13px] hover:bg-muted/80 active:scale-95 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleAlertSubmit}
                            disabled={!!alertError || !alertInputValue}
                            className={`flex-1 py-2 font-bold rounded-xl text-[13px] shadow-md transition-colors ${alertError || !alertInputValue ? 'bg-muted-foreground/50 text-white/70 cursor-not-allowed' : 'bg-brand-blue text-white hover:bg-brand-blue/90 active:scale-95 cursor-pointer'}`}
                          >
                            Save Alert
                          </button>
                        </div>
                      </div>
                    )}

                    {chartAlerts.length > 0 ? (
                      <div className="grid grid-cols-1 gap-3 sm:gap-4">
                        {chartAlerts.map((alert: any, idx: number) => {
                          const alertType = alert.alert_type || alert.type || 'Price Alert';
                          const isFreight = String(alertType).toLowerCase().includes('freight');
                          const alertPriceVal = alert.alert_price || alert.target_freight || alert.freight_rate || alert.target_price || alert.price || alert.threshold || currentDisplayPrice;
                          const isEditingThisCard = showAlertInput && String(editingAlertId) === String(alert.id);
                          
                          const alertData = {
                            ...alert,
                            product_name: alert.product?.name || alert.product_name || alert.commodity?.name || alert.name || alert.title || item.product,
                            loading_port: alert.loading_port || (item.pol ? { name: item.pol, country: { flag: item.polFlag } } : undefined),
                            destination_port: alert.destination_port || (item.pod ? { name: item.pod, country: { flag: item.podFlag } } : undefined),
                            shipping_container: alert.shipping_container || item.shipBy || item.term
                          };

                          return (
                            <div key={alert.id || idx} id={`alert-card-${alert.id}`} className="space-y-2">
                              {isFreight ? (
                                <FreightAlertCard 
                                  alert={alertData} 
                                  isDropdownMode={true} 
                                  onCardClick={() => {
                                    if (isEditingThisCard) {
                                      setShowAlertInput(false);
                                      setEditingAlertId(null);
                                    } else {
                                      chartAction('alert_edit');
                                      setEditingAlertId(alert.id);
                                      setAlertInputValue(String(alertPriceVal));
                                      setShowAlertInput(true);
                                      setAlertSuccess('');
                                      setAlertError('');
                                    }
                                  }}
                                />
                              ) : (
                                <ProductAlertCard 
                                  alert={alertData} 
                                  isDropdownMode={true} 
                                  onCardClick={() => {
                                    if (isEditingThisCard) {
                                      setShowAlertInput(false);
                                      setEditingAlertId(null);
                                    } else {
                                      chartAction('alert_edit');
                                      setEditingAlertId(alert.id);
                                      setAlertInputValue(String(alertPriceVal));
                                      setShowAlertInput(true);
                                      setAlertSuccess('');
                                      setAlertError('');
                                    }
                                  }}
                                />
                              )}

                              {/* Desktop inline edit form. Mobile and tablet update from the bottom action bar. */}
                              {isEditingThisCard && (
                                <div id="active-alert-edit-form" className="hidden lg:block bg-card rounded-2xl border border-brand-blue/50 p-4 shadow-md mt-2 animate-in fade-in slide-in-from-top-2 duration-200">
                                  <div className="flex items-center justify-between mb-3 border-b border-border pb-2">
                                    <div className="flex items-center gap-2">
                                      <div className="w-6 h-6 rounded-full bg-brand-blue/10 text-brand-blue flex items-center justify-center text-xs font-bold">
                                        <i className="fa-solid fa-pen"></i>
                                      </div>
                                      <h4 className="font-extrabold text-[14px] text-foreground">Set Target Price</h4>
                                    </div>
                                    <button 
                                      type="button" 
                                      onClick={() => { setShowAlertInput(false); setAlertError(''); setAlertSuccess(''); setEditingAlertId(null); }}
                                      className="text-foreground/50 hover:text-foreground text-xs font-bold cursor-pointer"
                                    >
                                      <i className="fa-solid fa-xmark text-sm"></i>
                                    </button>
                                  </div>

                                  <div className="relative">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-foreground/50 font-bold">$</span>
                                    <input
                                      type="number"
                                      value={alertInputValue}
                                      onChange={handleAlertInputChange}
                                      className={`w-full pl-7 pr-3 py-2.5 bg-background border rounded-xl text-[14px] font-bold outline-hidden transition-colors ${alertError ? 'border-brand-red focus:border-brand-red' : 'border-border focus:border-brand-blue'}`}
                                      placeholder={common.target_price || "Target Price..."}
                                      autoFocus
                                    />
                                  </div>
                                  {alertError && (
                                    <div className="text-brand-red text-[11px] font-semibold mt-1.5 text-center flex items-center justify-center gap-1.5 animate-in fade-in duration-150">
                                      <i className="fa-solid fa-circle-exclamation text-brand-red"></i>
                                      <span>{alertError}</span>
                                    </div>
                                  )}

                                  <div className="flex items-center gap-2 mt-3.5">
                                    <button
                                      type="button"
                                      onClick={() => { setShowAlertInput(false); setAlertError(''); setAlertSuccess(''); setEditingAlertId(null); }}
                                      className="flex-1 py-2 bg-muted text-foreground font-bold rounded-xl text-[13px] hover:bg-muted/80 active:scale-95 cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      onClick={handleAlertSubmit}
                                      disabled={!!alertError || !alertInputValue}
                                      className={`flex-1 py-2 font-bold rounded-xl text-[13px] shadow-md transition-colors ${alertError || !alertInputValue ? 'bg-muted-foreground/50 text-white/70 cursor-not-allowed' : 'bg-brand-blue text-white hover:bg-brand-blue/90 active:scale-95 cursor-pointer'}`}
                                    >
                                      Update
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {!showAlertInput && (
                          <button 
                            onClick={handleCreateAlertClick}
                            className="mt-2 w-full py-3 bg-brand-blue/10 text-brand-blue text-[13px] font-bold rounded-xl border border-brand-blue/20 shadow-xs hover:bg-brand-blue/20 active:scale-95 cursor-pointer flex items-center justify-center gap-2"
                          >
                            <i className="fa-solid fa-plus"></i> Create New Alert
                          </button>
                        )}
                        {alertSuccess && (
                          <div className="mt-2 w-full bg-brand-green/10 border border-brand-green/30 text-brand-green text-[12px] font-bold px-3 py-2 rounded-lg flex items-center justify-center gap-2">
                            <i className="fa-solid fa-circle-check"></i>
                            {alertSuccess}
                          </div>
                        )}
                        {alertError && !showAlertInput && (
                          <div className="mt-2 w-full bg-brand-red/10 border border-brand-red/30 text-brand-red text-[12px] font-bold px-3 py-2 rounded-lg flex items-center justify-center gap-2 animate-in fade-in duration-150">
                            <i className="fa-solid fa-circle-exclamation text-brand-red"></i>
                            <span>{alertError}</span>
                          </div>
                        )}
                      </div>
                    ) : !showAlertInput ? (
                      <div className="bg-card rounded-2xl border border-border p-3.5 sm:p-4 shadow-xs flex flex-col items-center justify-center py-12">
                        <div className="w-12 h-12 rounded-full bg-brand-blue/10 text-brand-blue flex items-center justify-center text-xl font-bold mb-3 shadow-xs">
                          <i className="fa-regular fa-bell-slash"></i>
                        </div>
                        <h2 className="font-extrabold text-[16px] text-foreground">No Alerts Set</h2>
                        <p className="text-[13px] text-foreground/60 mt-1.5 text-center max-w-[260px]">You haven't configured any price alerts for this commodity yet.</p>
                        
                        {alertSuccess && (
                          <div className="mt-3 w-full bg-brand-green/10 border border-brand-green/30 text-brand-green text-[12px] font-bold px-3 py-2 rounded-lg flex items-center justify-center gap-2">
                            <i className="fa-solid fa-circle-check"></i>
                            {alertSuccess}
                          </div>
                        )}
                        {alertError && !showAlertInput && (
                          <div className="mt-3 w-full bg-brand-red/10 border border-brand-red/30 text-brand-red text-[12px] font-bold px-3 py-2 rounded-lg flex items-center justify-center gap-2 animate-in fade-in duration-150">
                            <i className="fa-solid fa-circle-exclamation text-brand-red"></i>
                            <span>{alertError}</span>
                          </div>
                        )}

                        <button 
                          onClick={handleCreateAlertClick}
                          className="mt-5 px-5 py-2.5 bg-brand-blue text-white text-[13px] font-bold rounded-xl shadow-xs hover:bg-brand-blue/90 active:scale-95 cursor-pointer flex items-center gap-2"
                        >
                          <i className="fa-solid fa-bell"></i> Create Alert
                        </button>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

            ) : activeTab === 'AI Predict' ? (
              <div className="space-y-3.5">
                {/* 1. Live/Active AI Price Analysis Box (when analysing OR analysis is available) */}
                {(isAnalysing || aiAnalysis || analysisError) && (
                  <div ref={aiCardRef} className="bg-card rounded-2xl border border-border p-3.5 sm:p-5 shadow-xs flex flex-col">
                    <div className="flex items-center justify-between mb-4 border-b border-border pb-3">
                       <div className="flex items-center gap-2.5">
                         <div className="w-8 h-8 rounded-full bg-brand-blue/10 text-brand-blue flex items-center justify-center text-sm font-bold shadow-xs shrink-0">
                           <i className="fa-solid fa-microchip"></i>
                         </div>
                         <div>
                           <h2 className="text-base font-bold text-foreground sm:text-lg">AI Price Analysis</h2>
                           {analysisWasCached && <p className="text-xs text-muted-foreground">Previously generated analysis</p>}
                         </div>
                       </div>
                       <div className="flex items-center gap-2">
                         {aiAnalysis && !isAnalysing && (
                           <button 
                             onClick={() => {
                               setAiAnalysis('');
                               setAnalysisWasCached(false);
                             }} 
                             className="text-[11px] font-bold bg-muted hover:bg-muted/80 text-foreground px-2.5 py-1.5 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                             title="Close analysis"
                           >
                             <i className="fa-solid fa-xmark"></i>
                           </button>
                         )}
                       </div>
                    </div>
                    
                    {analysisError && <p className="text-sm text-brand-red" role="alert">{analysisError}</p>}
                    {isAnalysing && !aiAnalysis ? (
                      <div className="flex-1 flex flex-col items-center justify-center py-6 sm:py-10 px-3 text-center animate-in fade-in duration-300">
                        {/* Centered Transparent GIF with Soft Glow */}
                        <div className="relative w-full max-w-[280px] sm:max-w-[340px] aspect-[16/9] mx-auto flex items-center justify-center mb-3">
                          <div className="absolute inset-0 bg-brand-blue/15 dark:bg-brand-blue/25 blur-2xl rounded-full scale-90 animate-pulse pointer-events-none" />
                          <Image
                            src="/ai.gif"
                            alt="AgriGuru Online AI Analysis"
                            width={340}
                            height={191}
                            unoptimized
                            priority
                            className="relative z-10 w-full h-auto object-contain drop-shadow-md select-none pointer-events-none"
                          />
                        </div>

                        {/* Animated AI Badge */}
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-blue/10 border border-brand-blue/20 text-brand-blue text-[11px] sm:text-[12px] font-bold mb-2 shadow-xs">
                          <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-blue opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-blue"></span>
                          </span>
                          <span>AgriGuru Online AI</span>
                        </div>

                        {/* Dynamic Rotating Message */}
                        <h3 className="font-extrabold text-[15px] sm:text-[16px] text-foreground tracking-tight transition-all duration-300 min-h-[24px]">
                          {AI_LOADING_MESSAGES[aiLoadingMessageIndex]}
                        </h3>
                        <p className="text-[12px] text-foreground/60 mt-1 max-w-[320px]">
                          Waiting for analysis of this chart’s historical prices…
                        </p>

                        {/* Shimmering Progress Line */}
                        <div className="w-44 sm:w-56 h-1 bg-muted rounded-full mt-4 overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-transparent via-brand-blue to-transparent w-full animate-[shimmer_1.5s_infinite]" />
                        </div>
                      </div>
                    ) : aiAnalysis ? (
                      <div className="min-w-0">
                        <AIPredictReport markdown={aiAnalysis} />
                        {isAnalysing && (
                          <div className="mt-4 flex items-center gap-2 border-t border-border pt-3 text-sm font-medium text-brand-blue" role="status">
                            <span className="relative flex h-2.5 w-2.5">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-blue opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-brand-blue"></span>
                            </span>
                            <span className="animate-pulse">Thinking & writing analysis...</span>
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                )}

                {/* 2. AI Predict Records List (matching Alert Setups pattern) */}
                {isFetchingAiPredicts && chartAiPredicts.length === 0 ? (
                  <div className="grid grid-cols-1 gap-3 sm:gap-4">
                    <div className="bg-card border border-border rounded-xl shadow-sm p-4 sm:p-5 flex items-stretch gap-4 sm:gap-5 h-[100px] sm:h-[110px] animate-pulse">
                      <div className="flex flex-col items-center shrink-0 w-6">
                        <div className="w-6 h-6 sm:w-7 sm:h-7 bg-muted rounded-full"></div>
                      </div>
                      <div className="flex-1 flex flex-col justify-between min-w-0 py-0.5">
                        <div className="flex items-center justify-between w-full gap-2">
                          <div className="w-24 h-4 bg-muted rounded"></div>
                          <div className="w-20 h-4 bg-muted rounded"></div>
                        </div>
                        <div className="flex items-center justify-between w-full mt-3 sm:mt-2">
                          <div className="w-40 h-5 sm:h-6 bg-muted rounded"></div>
                          <div className="w-24 h-5 sm:h-6 bg-muted rounded"></div>
                        </div>
                        <div className="flex items-center justify-between w-full mt-4 sm:mt-3">
                          <div className="w-32 h-4 bg-muted rounded"></div>
                          <div className="w-16 h-4 bg-muted rounded"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : chartAiPredicts.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3 sm:gap-4">
                    {chartAiPredicts.map((predict: any, idx: number) => {
                      const predictType = predict.predict_type || predict.type || predict.analysis_type || predict.alert_type || (String(item.category || '').toUpperCase().includes('FREIGHT') ? 'Freight' : 'Product');
                      const isFreight = predictType.toLowerCase().includes('freight') || !!(predict.freight_pmt || predict.target_freight || predict.pmt_price) || (!!predict.loading_port && !!predict.destination_port && !predict.product?.name && !predict.product_name && !predict.commodity?.name);

                      const predictData = {
                        ...predict,
                        product_name: predict.product?.name || predict.product_name || predict.commodity?.name || predict.name || predict.title || item.product,
                        loading_port: predict.loading_port || (item.pol ? { name: item.pol, country: { flag: item.polFlag } } : undefined),
                        destination_port: predict.destination_port || (item.pod ? { name: item.pod, country: { flag: item.podFlag } } : undefined),
                        shipping_container: predict.shipping_container || item.shipBy || item.term
                      };

                      const handleSelectPredict = async () => {
                        chartAction('prediction_open');
                        if (isAnalysing || abortControllerRef.current) return;
                        const text = predict.details || predict.analysis || predict.ai_analysis || predict.description || predict.content || predict.analysis_text;
                        setAnalysisError('');
                        setAnalysisWasCached(true);
                        if (typeof text === 'string' && text.trim()) {
                          setAiAnalysis(text);
                          toast.success('Loaded AI prediction analysis');
                        } else if (predict.id) {
                          setIsAnalysing(true);
                          try {
                            const type = isFreight ? 'freight' : 'product';
                            const res = await getPriceAnalysisDetailsAction(type, predict.id, lang);
                            if (res.success && res.data) {
                              const fetchedText = typeof res.data === 'string' ? res.data : (res.data.details || res.data.analysis || res.data.content || res.data.description || res.data.result || res.data.ai_analysis);
                              if (typeof fetchedText === 'string' && fetchedText.trim()) {
                                setAiAnalysis(fetchedText);
                                toast.success('Loaded AI prediction analysis');
                                return;
                              }
                            }
                            toast.error('No saved analysis is available for this prediction.');
                          } catch (err) {
                            console.error(err);
                            toast.error('Could not load the saved analysis.');
                          } finally {
                            setIsAnalysing(false);
                          }
                        }
                      };

                      if (isFreight) {
                        return (
                          <div key={predict.id || idx} id={`predict-card-${predict.id}`}>
                            <AIPredictFreightCard 
                              predict={predictData} 
                              isDropdownMode={true} 
                              initialExpanded={initialExpandedPredictId === String(predict.id)}
                            />
                          </div>
                        );
                      }

                      return (
                        <div key={predict.id || idx} id={`predict-card-${predict.id}`}>
                          <AIPredictProductCard 
                            predict={predictData} 
                            isDropdownMode={true} 
                            initialExpanded={initialExpandedPredictId === String(predict.id)}
                          />
                        </div>
                      );
                    })}
                    <button 
                      onClick={handleAIPredictClick}
                      disabled={isAnalysing || isCheckingAnalysisLimit}
                      className="mt-2 w-full py-3 bg-brand-blue/10 text-brand-blue text-[13px] font-bold rounded-xl border border-brand-blue/20 shadow-xs hover:bg-brand-blue/20 active:scale-95 cursor-pointer flex items-center justify-center gap-2"
                    >
                      <i className="fa-solid fa-microchip"></i> {isAnalysing ? 'Analyzing...' : 'Run New AI Analysis'}
                    </button>
                  </div>
                ) : !aiAnalysis && !isAnalysing ? (
                  <div className="bg-card rounded-2xl border border-border p-3.5 sm:p-4 shadow-xs flex flex-col items-center justify-center py-12">
                    <div className="w-12 h-12 rounded-full bg-brand-blue/10 text-brand-blue flex items-center justify-center text-xl font-bold mb-3 shadow-xs">
                      <i className="fa-solid fa-microchip"></i>
                    </div>
                    <h2 className="font-extrabold text-[16px] text-foreground">{common.no_ai_predictions || "No AI Predictions"}</h2>
                    <p className="text-[13px] text-foreground/60 mt-1.5 text-center max-w-[260px]">{common.no_ai_predictions_desc || "You haven't run any AI price predictions for this commodity yet."}</p>
                    <button 
                      onClick={handleAIPredictClick} 
                      disabled={isAnalysing || isCheckingAnalysisLimit}
                      className="mt-5 px-5 py-2.5 bg-brand-blue text-white text-[13px] font-bold rounded-xl shadow-xs hover:bg-brand-blue/90 active:scale-95 flex items-center gap-2 cursor-pointer"
                    >
                      <i className="fa-solid fa-microchip"></i> {isAnalysing ? 'Analyzing...' : 'Run AI Analysis'}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : activeTab === 'Historical' ? (
              /* TAB 4: DATE-WISE MARKET COMMENTARY VIEW (ONLY DATES WITH COMMENTS) */
              <div className="space-y-3.5">
                {/* Filter Tabs & Search Bar & Download */}
                <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center justify-between no-export">
                    {/* Filter Pills */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                      <button
                        onClick={() => selectHistoryFilter('all')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold  shrink-0 cursor-pointer ${historicalFilter === 'all'
                            ? 'bg-foreground text-background shadow-xs'
                            : 'bg-card text-foreground/80 border border-border hover:bg-muted'
                          }`}
                      >
                        All Notes
                      </button>
                      {!isFreight && (
                        <button
                          onClick={() => selectHistoryFilter('product_only')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold  shrink-0 flex items-center gap-1 cursor-pointer ${historicalFilter === 'product_only'
                              ? 'bg-foreground text-background shadow-xs'
                              : 'bg-card text-foreground/80 border border-border hover:bg-muted'
                            }`}
                        >
                          <i className="fa-solid fa-wheat-awn text-[10px]"></i>
                          Product Remarks
                        </button>
                      )}
                      <button
                        onClick={() => selectHistoryFilter('freight_only')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold  shrink-0 flex items-center gap-1 cursor-pointer ${historicalFilter === 'freight_only'
                            ? 'bg-foreground text-background shadow-xs'
                            : 'bg-card text-foreground/80 border border-border hover:bg-muted'
                          }`}
                      >
                        <i className="fa-solid fa-ship text-[10px]"></i>
                        Freight Remarks
                      </button>
                    </div>

                    {/* Quick Search */}
                    <div className="relative shrink-0 sm:w-56">
                      <i className="fa-solid fa-magnifying-glass absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground/40 text-[11px]"></i>
                      <input
                        type="text"
                        aria-label="Search remark or date"
                        value={historicalSearch}
                        onChange={(e) => changeHistorySearch(e.target.value)}
                        placeholder={common.search_remark_date || "Search remark or date..."}
                        className="w-full bg-background text-foreground pl-7 pr-7 py-1 text-[11px] rounded-lg border border-border focus:outline-hidden focus:border-brand-blue"
                      />
                      {historicalSearch && (
                        <button
                          onClick={() => changeHistorySearch('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-foreground/40 hover:text-foreground text-[11px] cursor-pointer"
                        >
                          <i className="fa-solid fa-xmark"></i>
                        </button>
                      )}
                      </div>


                    </div>

                {/* Date-wise Comments List (Strictly dates with comments) */}
                {(() => {
                  const allPoints = priceHistory.length > 0 ? priceHistory : filteredData;
                  const commentedDates = [...allPoints]
                    .filter(d => Boolean(d.product_comment || d.freight_comment || d.comment || d.remarks))
                    .reverse();

                  const displayList = commentedDates.filter(d => {
                    if (historicalFilter === 'product_only' && !d.product_comment) return false;
                    if (historicalFilter === 'freight_only' && !d.freight_comment) return false;

                    if (historicalSearch.trim()) {
                      const query = historicalSearch.toLowerCase().trim();
                      const dateStr = (d.formattedDate || '').toLowerCase();
                      const weekdayStr = (d.weekday || '').toLowerCase();
                      const prodComment = (d.product_comment || '').toLowerCase();
                      const freightComment = (d.freight_comment || '').toLowerCase();
                      const genComment = (d.comment || d.remarks || '').toLowerCase();
                      const priceStr = String(d.price);

                      return (
                        dateStr.includes(query) ||
                        weekdayStr.includes(query) ||
                        prodComment.includes(query) ||
                        freightComment.includes(query) ||
                        genComment.includes(query) ||
                        priceStr.includes(query)
                      );
                    }

                    return true;
                  });

                  if (displayList.length === 0) {
                    return (
                      <div className="bg-card rounded-2xl border border-border p-8 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-muted flex items-center justify-center text-foreground/40 mx-auto mb-3 text-lg">
                          <i className="fa-solid fa-comment-slash"></i>
                        </div>
                        <h3 className="font-extrabold text-[14px] text-foreground">
                          No Commentary Found
                        </h3>
                        <p className="text-[12px] text-foreground/75 mt-1 max-w-xs mx-auto">
                          No remarks recorded for the selected filter or search query.
                        </p>
                        <button
                          onClick={() => {
                            setHistoricalFilter('all');
                            setHistoricalSearch('');
                          }}
                          className="mt-3.5 px-3.5 py-1.5 rounded-xl bg-brand-blue text-white font-bold text-[11px] hover:opacity-90 transition-opacity cursor-pointer shadow-xs"
                        >
                          Show All Notes
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-2.5 pr-1">
                      {displayList.map((d, index) => {
                        const hasProductNote = Boolean(d.product_comment);
                        const hasFreightNote = Boolean(d.freight_comment);
                        const hasGeneralNote = Boolean((d.comment || d.remarks) && !d.product_comment);

                        return (
                          <div
                            key={d.date || index}
                            className="bg-card rounded-2xl border border-border hover:border-brand-blue p-3 shadow-xs"
                          >
                            <div className="flex items-center flex-wrap gap-x-3 gap-y-1 pb-1.5 border-b border-border">
                              <div className="flex items-center gap-1.5">
                                <i className="fa-solid fa-calendar-day text-[10px] text-foreground/50"></i>
                                <span className="font-black text-[12px] text-foreground">
                                  {d.formattedDate}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-[13px] font-black text-foreground">
                                  ${d.price.toFixed(0)}
                                </span>
                                {d.changeVal != null && d.changeVal !== 0 ? (
                                  <span className={`text-[10px] font-bold flex items-center gap-1 ${d.changeVal > 0 ? 'text-brand-green' : 'text-brand-red'}`}>
                                    <i className={`fa-solid ${d.changeVal > 0 ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down'} text-[8px]`}></i>
                                    {d.changeVal > 0 ? `+$${d.changeVal}` : `-$${Math.abs(d.changeVal)}`}
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-foreground/50 font-bold">$0 (0%)</span>
                                )}
                              </div>
                            </div>

                            <div className="mt-2 space-y-1">
                              {hasProductNote && (
                                <div className="flex items-start gap-1.5 text-[12px] font-medium text-foreground/90 leading-tight">
                                  <i className="fa-solid fa-wheat-awn text-[10px] mt-[3px] text-foreground/50"></i>
                                  <p>
                                    <span className="font-bold text-foreground mr-1">Product:</span>
                                    {d.product_comment}
                                  </p>
                                </div>
                              )}

                              {hasFreightNote && (
                                <div className="flex items-start gap-1.5 text-[12px] font-medium text-foreground/90 leading-tight">
                                  <i className="fa-solid fa-ship text-[10px] mt-[3px] text-foreground/50"></i>
                                  <p>
                                    <span className="font-bold text-foreground mr-1">Freight:</span>
                                    {d.freight_comment}
                                  </p>
                                </div>
                              )}

                              {hasGeneralNote && (
                                <div className="flex items-start gap-1.5 text-[12px] font-medium text-foreground/90 leading-tight">
                                  <i className="fa-solid fa-comment-dots text-[10px] mt-[3px] text-foreground/50"></i>
                                  <p>
                                    <span className="font-bold text-foreground mr-1">General:</span>
                                    {d.comment || d.remarks}
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            ) : (
              /* TAB 1: OVERVIEW VIEW */
              <div className="space-y-3.5">
                {/* Detailed Period Price Range Card */}
                <div className="bg-card rounded-2xl border border-border p-3.5 shadow-xs">
                  <div className="flex items-center justify-between pb-2 border-b border-border">
                    <span className="text-[11px] font-bold text-foreground/75 uppercase tracking-wider">
                      {timeRange} Price Range & Occurrence Dates
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-brand-blue/10 text-brand-blue rounded-md">
                      Spread: ${(periodMaxPoint.price - periodMinPoint.price).toFixed(0)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-3 text-center">
                    <div className="flex flex-col items-start text-left">
                      <span className="text-[10px] font-bold text-foreground/50 uppercase tracking-wider">Period Low</span>
                      <span className="text-[15px] font-black text-brand-red mt-0.5">
                        ${periodMinPoint.price.toFixed(0)}
                      </span>
                      <span className="text-[10px] text-foreground/75 font-medium leading-tight mt-0.5">
                        {periodMinPoint.formattedDate}
                      </span>
                    </div>

                    <div className="flex flex-col items-center text-center">
                      <span className="text-[10px] font-bold text-foreground/50 uppercase tracking-wider">Current Rate</span>
                      <span className="text-[15px] font-black text-foreground mt-0.5">
                        ${periodLatestPoint.price.toFixed(0)}
                      </span>
                      <span className="text-[10px] text-foreground/75 font-medium leading-tight mt-0.5">
                        {periodLatestPoint.formattedDate}
                      </span>
                    </div>

                    <div className="flex flex-col items-end text-right">
                      <span className="text-[10px] font-bold text-foreground/50 uppercase tracking-wider">Period High</span>
                      <span className="text-[15px] font-black text-brand-green mt-0.5">
                        ${periodMaxPoint.price.toFixed(0)}
                      </span>
                      <span className="text-[10px] text-foreground/75 font-medium leading-tight mt-0.5">
                        {periodMaxPoint.formattedDate}
                      </span>
                    </div>
                  </div>

                  <div className="relative w-full h-2 rounded-full bg-gradient-to-r from-brand-red via-amber-400 to-brand-green mt-3.5">
                    <div
                      className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-foreground rounded-full shadow-lg border-2 border-background  "
                      style={{ left: `${periodPositionPercent}%` }}
                      title={`Current: $${periodLatestPoint.price.toFixed(0)}`}
                    ></div>
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-foreground/50 mt-1 font-medium">
                    <span>Low Range (${periodMinPoint.price.toFixed(0)})</span>
                    <span>Avg (${avgPrice.toFixed(0)})</span>
                    <span>High Range (${periodMaxPoint.price.toFixed(0)})</span>
                  </div>
                </div>

                {/* FOB Base Price vs Estimated Freight & Shipping Spread */}
                {fobPrice != null && (
                  <div className="bg-card rounded-2xl border border-border p-3.5 shadow-xs">
                    <div className="flex items-center justify-between pb-2 border-b border-border">
                      <span className="text-[11px] font-bold text-foreground/75 uppercase tracking-wider">
                        Cost Breakdown (FOB vs Estimated Freight)
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 bg-purple-500/10 text-purple-600 dark:text-purple-400 rounded-md">
                        {item.term || 'CIF'} Basis
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-2.5 text-center">
                      <div className="flex flex-col items-start text-left">
                        <span className="text-[10px] font-bold text-foreground/50 uppercase">FOB Origin</span>
                        <span className="text-[14px] font-extrabold text-foreground mt-0.5">
                          ${fobPrice}
                        </span>
                        <span className="text-[10px] text-foreground/75 font-medium leading-tight" title={item.pol || 'POL'}>
                          {item.pol || 'Port'}
                        </span>
                      </div>

                      <div className="flex flex-col items-center text-center">
                        <span className="text-[10px] font-bold text-foreground/50 uppercase">Est. Freight Spread</span>
                        <span className="text-[14px] font-extrabold text-purple-600 dark:text-purple-400 mt-0.5">
                          +${cifFreightSpread.toFixed(0)}
                        </span>
                        <span className="text-[10px] text-foreground/75 font-medium">Ocean Logistics</span>
                      </div>

                      <div className="flex flex-col items-end text-right">
                        <span className="text-[10px] font-bold text-foreground/50 uppercase">Total {item.term || 'CIF'}</span>
                        <span className="text-[14px] font-extrabold text-brand-green mt-0.5">
                          ${periodLatestPoint.price.toFixed(0)}
                        </span>
                        <span className="text-[10px] text-foreground/75 font-medium leading-tight" title={item.pod || 'POD'}>
                          {item.pod && item.pod !== 'N/A' ? item.pod : (item.term || 'POD')}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Enhanced "Commodity Insights" Section on Mobile / Overview (Products only) */}
                {!isFreight && (
                  <div className="bg-card rounded-2xl border border-border p-3.5 shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-bold text-[14px] text-foreground">Commodity Insights</h3>
                        <p className="text-[11px] text-foreground/75 mt-0.5">
                          Verified product specifications, packaging options & trade terms.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={openSpecifications}
                        className="text-[10px] font-bold px-2 py-0.5 bg-brand-blue/10 text-brand-blue hover:bg-brand-blue/20 rounded-md flex items-center gap-1 cursor-pointer "
                      >
                        <i className="fa-solid fa-info-circle text-[10px]"></i>
                        <span>Specs</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-background/50 p-2.5 rounded-xl border border-border border-l-4 border-l-brand-blue">
                        <div className="text-[10px] font-bold text-foreground/50 uppercase">Est. Cargo Value</div>
                        <div className="text-[13px] min-[390px]:text-[14px] font-bold mt-0.5 text-foreground">
                          ${(roundedPrice * numericCapacity).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                        </div>
                        <div className="text-[10px] text-foreground/50 mt-0.5">Per {loadingCapacity} MT Container</div>
                      </div>

                      <div className="bg-background/50 p-2.5 rounded-xl border border-border border-l-4 border-l-emerald-500">
                        <div className="text-[10px] font-bold text-foreground/50 uppercase">Unit Rate (Per Bag)</div>
                        <div className="text-[13px] min-[390px]:text-[14px] font-bold mt-0.5 text-foreground">
                          ${pricePerBag.toFixed(2)}
                        </div>
                        <div className="text-[10px] text-foreground/50 mt-0.5">For {bagWeight} KG Bag</div>
                      </div>
                    </div>

                    <div className="bg-background/50 p-3 rounded-xl border border-border space-y-2">
                      <div className="text-[10px] font-bold text-foreground/50 uppercase tracking-wider">
                        Available Packaging & Load Capacity
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {packingTypesList.length > 0 ? (
                          packingTypesList.map((pt: any, idx: number) => (
                            <span
                              key={idx}
                              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-md ${pt.isDefault
                                  ? 'bg-brand-blue/10 text-brand-blue border border-brand-blue/30'
                                  : 'bg-muted text-foreground/80'
                                }`}
                            >
                              {pt.title} {pt.isDefault ? '(Default)' : ''}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] font-semibold px-2.5 py-0.5 bg-brand-blue/10 text-brand-blue rounded-md">
                            {defaultPacking || '50 kg bag (Standard)'}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-foreground/75 pt-1.5 border-t border-border">
                        <span>Container: <strong className="text-foreground">{containerTitle}</strong></span>
                        <span>Capacity: <strong className="text-foreground">{loadingCapacity} Metric Tons</strong></span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN (DESKTOP SIDEBAR WIDGETS - VISIBLE ON >= LG) */}
        <div className="hidden lg:flex lg:w-[320px] xl:w-[350px] lg:shrink-0 lg:flex-col lg:overflow-y-auto lg:pl-1 space-y-3.5 scrollbar-thin">
          {/* Quick Trade / Action Widget */}
          <div className="bg-card rounded-2xl border border-border p-4 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <span className="text-[12px] font-bold text-foreground/75 uppercase tracking-wider">
                Instant Trade Action
              </span>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-brand-blue/10 text-brand-blue">
                {item.term || 'CIF'} Basis
              </span>
            </div>

            <div className="bg-background/50 rounded-xl p-3 border border-border">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-foreground/50 uppercase">Current Rate</span>
                <div className="flex items-center gap-1">
                  <span className="text-[11px] font-medium text-foreground/50">Change:</span>
                  <span className={`text-[12px] font-bold ${isPositive ? 'text-brand-green' : 'text-brand-red'}`}>
                    {isPositive ? `▲ +$${Math.abs(timeframeDiff).toFixed(0)}` : `▼ -$${Math.abs(timeframeDiff).toFixed(0)}`}
                  </span>
                </div>
              </div>
              <div className="text-[24px] font-black text-foreground mt-1">
                ${currentDisplayPrice.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })} <span className="text-[13px] font-normal text-foreground/50">PMT</span>
              </div>
              <div className="text-[11px] text-foreground/75 mt-1 flex items-center gap-1.5">
                <i className="fa-solid fa-box text-brand-blue text-[10px]"></i>
                <span>Load: {loadingCapacity} MT ({containerTitle})</span>
              </div>
            </div>

            {/* CTA Buttons */}
            <div className="space-y-2">
              <ActionButton
                type="button"
                onClick={handleBuySellClick}
                disabled={isActionLoading}
                variant={isFreight ? 'default' : (userType === 'seller' ? 'sell' : userType === 'buyer' ? 'buy' : 'default')}
                icon={isFreight ? 'fa-ship' : (userType === 'seller' ? 'fa-tag' : userType === 'buyer' ? 'fa-cart-shopping' : '')}
              >
                {isActionLoading ? 'WAIT...' : (isFreight ? 'FREIGHT INQUIRY' : (userType === 'seller' ? 'SUBMIT SELL OFFER' : userType === 'buyer' ? 'SEND BUY INQUIRY' : 'BUY / SELL INQUIRY'))}
              </ActionButton>

              {showAlertInput ? (
                <div className="w-full animate-in slide-in-from-right-4 duration-200">
                  <div className="flex w-full items-center gap-2">
                    <button 
                      type="button"
                      onClick={() => { setShowAlertInput(false); setAlertError(''); setAlertSuccess(''); setEditingAlertId(null); }}
                      className="w-10 h-10 shrink-0 bg-muted border border-border text-foreground hover:bg-muted/80 rounded-xl flex items-center justify-center cursor-pointer active:scale-95 transition-colors"
                      aria-label="Cancel"
                    >
                      <i className="fa-solid fa-xmark text-[14px]"></i>
                    </button>
                    <div className="relative flex-1">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground/50 font-bold">$</span>
                      <input
                        type="number"
                        value={alertInputValue}
                        onChange={handleAlertInputChange}
                        className={`w-full pl-6 pr-2 py-2 min-[390px]:py-2.5 bg-background border rounded-xl text-[13px] min-[390px]:text-[14px] font-bold outline-hidden transition-colors ${alertError ? 'border-brand-red focus:border-brand-red' : 'border-border focus:border-brand-blue'}`}
                        placeholder={common.target_price || "Target Price..."}
                        autoFocus
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAlertSubmit}
                      disabled={!!alertError || !alertInputValue}
                      className={`px-4 min-[390px]:px-5 py-2 min-[390px]:py-2.5 rounded-xl font-bold text-[13px] min-[390px]:text-[14px] shadow-md transition-all ${alertError || !alertInputValue ? 'bg-muted-foreground/50 text-white/70 cursor-not-allowed' : 'bg-brand-blue text-white hover:bg-brand-blue/90 active:scale-95 cursor-pointer'}`}
                    >
                      {editingAlertId ? 'Update' : 'Save'}
                    </button>
                  </div>
                  {alertError && (
                    <div className="text-brand-red text-[11px] min-[390px]:text-[12px] font-semibold mt-1.5 text-center flex items-center justify-center gap-1.5 animate-in fade-in duration-150">
                      <i className="fa-solid fa-circle-exclamation text-brand-red"></i>
                      <span>{alertError}</span>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleCreateAlertClick}
                      className="w-full py-2.5 bg-card hover:bg-muted active:scale-95 text-foreground font-bold text-[12px] xl:text-[13px] rounded-xl flex items-center justify-center gap-2 shadow-xs border border-border cursor-pointer"
                    >
                      <i className="fa-solid fa-bell text-amber-500 text-[16px]"></i>
                      <span className="whitespace-nowrap">Create Alert</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleAIPredictClick}
                      disabled={isAnalysing || isCheckingAnalysisLimit}
                      className={`w-full py-2.5 bg-card hover:bg-muted active:scale-95 text-foreground font-bold text-[12px] xl:text-[13px] rounded-xl flex items-center justify-center gap-2 shadow-xs border border-border cursor-pointer ${isAnalysing ? 'opacity-50' : ''}`}
                    >
                      {isAnalysing ? (
                        <i className="fa-solid fa-circle-notch fa-spin text-brand-blue text-[16px]"></i>
                      ) : (
                        <i className="fa-solid fa-microchip text-brand-blue text-[16px]"></i>
                      )}
                      <span className="whitespace-nowrap">{common.ai_predict || "AI Predict"}</span>
                    </button>
                  </div>
                  {alertError && !showAlertInput && (
                    <div className="mt-2 w-full bg-brand-red/10 border border-brand-red/30 text-brand-red text-[12px] font-bold px-3 py-2 rounded-lg flex items-center justify-center gap-2 animate-in fade-in duration-150">
                      <i className="fa-solid fa-circle-exclamation text-brand-red"></i>
                      <span>{alertError}</span>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Period Range & Market Metrics Card */}
          <div className="bg-card rounded-2xl border border-border p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <span className="text-[12px] font-bold text-foreground/75 uppercase tracking-wider">
                {timeRange} & Market Key Stats
              </span>
              <i className="fa-solid fa-chart-simple text-brand-blue text-sm"></i>
            </div>

            {/* Period Range */}
            <div>
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-foreground/50 uppercase">{timeRange} Range</span>
                <span className="text-foreground">${periodMinPoint.price.toFixed(0)} — ${periodMaxPoint.price.toFixed(0)}</span>
              </div>
              <div className="relative w-full h-2 rounded-full bg-gradient-to-r from-brand-red via-amber-400 to-brand-green mt-2">
                <div
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-foreground rounded-full shadow-md border-2 border-background  "
                  style={{ left: `${periodPositionPercent}%` }}
                ></div>
              </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="bg-muted p-2.5 rounded-xl border border-border">
                <div className="text-[10px] font-bold text-foreground/50 uppercase">Avg. Price</div>
                <div className="text-[13px] font-extrabold text-foreground mt-0.5">${avgPrice.toFixed(0)}</div>
              </div>
              <div className="bg-muted p-2.5 rounded-xl border border-border">
                <div className="text-[10px] font-bold text-foreground/50 uppercase">Fluctuation</div>
                <div className="text-[13px] font-extrabold text-brand-blue mt-0.5">{volatilityInfo.value}</div>
              </div>
            </div>

            {/* Alert Limits (if available) */}
            {alertRange && (
              <div className="bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/30 rounded-xl p-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <i className="fa-solid fa-bell text-amber-500 text-xs"></i>
                  <div>
                    <div className="text-[9px] font-bold text-amber-700 dark:text-amber-400 uppercase">Alert Limits</div>
                    <div className="text-[12px] font-extrabold text-foreground">${alertRange.min} — ${alertRange.max}</div>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-200/60 dark:bg-amber-900/40 px-2 py-0.5 rounded">Active</span>
              </div>
            )}
          </div>

          {/* Quick Specifications / Freight Route Details Preview */}
          {!isFreight ? (
            <div className="bg-card rounded-2xl border border-border p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-border">
                <span className="text-[12px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                  Commodity Specifications
                </span>
                <button
                  onClick={openSpecifications}
                  className="text-[11px] font-bold text-brand-blue hover:underline cursor-pointer flex items-center gap-1"
                >
                  <span>Full View</span>
                  <i className="fa-solid fa-arrow-right text-[10px]"></i>
                </button>
              </div>

              <div className="space-y-2">
                {parsedSpecs.tableData.slice(0, 4).map((row, i) => (
                  <div key={i} className="flex justify-between items-center text-xs py-1 border-b border-zinc-100 dark:border-zinc-800/60 last:border-0">
                    <span className="text-zinc-500 dark:text-zinc-400 font-medium">{row.key}</span>
                    <span className="font-bold text-zinc-900 dark:text-white">{row.value}</span>
                  </div>
                ))}
              </div>

              <button
                onClick={openSpecifications}
                className="w-full py-2 bg-blue-50 dark:bg-blue-900/20 text-brand-blue dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 font-bold text-xs rounded-xl border border-blue-200/80 dark:border-blue-800/60  cursor-pointer flex items-center justify-center gap-1.5"
              >
                <i className="fa-solid fa-file-lines text-xs"></i>
                <span>View All Quality Specs</span>
              </button>
            </div>
          ) : (
            <div className="bg-card rounded-2xl border border-border p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-border">
                <span className="text-[12px] font-bold text-foreground/70 uppercase tracking-wider">
                  Freight Route Summary
                </span>
                <span className="text-[11px] font-bold text-brand-blue flex items-center gap-1">
                  <i className="fa-solid fa-ship text-[11px]"></i>
                  <span>{item.shipBy || 'Container'}</span>
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center py-1 border-b border-border/50">
                  <span className="text-foreground/70 font-medium">Loading Port (POL)</span>
                  <span className="font-bold text-foreground flex items-center gap-1">
                    {renderFlagIcon(freightRoute?.polFlag || item.polFlag, `${freightRoute?.pol || item.pol} Flag`, 'w-3.5 h-2.5 object-cover rounded-[1px]')}
                    <span>{freightRoute?.pol || item.pol || 'N/A'}</span>
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-border/50">
                  <span className="text-foreground/70 font-medium">Destination Port (POD)</span>
                  <span className="font-bold text-foreground flex items-center gap-1">
                    {renderFlagIcon(freightRoute?.podFlag || item.podFlag, `${freightRoute?.pod || item.pod} Flag`, 'w-3.5 h-2.5 object-cover rounded-[1px]')}
                    <span>{freightRoute?.pod || item.pod || 'N/A'}</span>
                  </span>
                </div>
                <div className="flex justify-between items-center py-1 border-b border-border/50">
                  <span className="text-foreground/70 font-medium">Ship By Equipment</span>
                  <span className="font-bold text-foreground">{item.shipBy || item.term || 'Container'}</span>
                </div>
                <div className="flex justify-between items-center py-1">
                  <span className="text-foreground/70 font-medium">Indicative Freight Rate</span>
                  <span className="font-bold text-brand-blue dark:text-blue-400">
                    ${item.price} / PMT
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Sticky Bottom Action Bar (Shrink-0 / Always pinned in Half-Sheet & Full-Screen on Mobile) */}
      <div className="lg:hidden shrink-0 bg-card/95 border-t border-border px-2.5 min-[390px]:px-3.5 pt-2 min-[390px]:pt-2.5 pb-3.5 min-[390px]:pb-4 sm:pb-3 pb-safe z-30">
        {showAlertInput ? (
          <div className="w-full animate-in fade-in slide-in-from-bottom-2 duration-200">
            <div className="flex w-full items-center gap-2">
              <button 
                type="button"
                onClick={() => { setShowAlertInput(false); setAlertError(''); setAlertSuccess(''); setEditingAlertId(null); }}
                className="w-9 h-9 min-[390px]:w-10 min-[390px]:h-10 shrink-0 bg-muted border border-border text-foreground hover:bg-muted/80 rounded-xl flex items-center justify-center cursor-pointer active:scale-95 transition-colors"
                aria-label="Cancel"
              >
                <i className="fa-solid fa-xmark text-[14px]"></i>
              </button>
              <div className="relative flex-1">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground/50 font-bold">$</span>
                <input
                  type="number"
                  min={!isFreight ? supportResistance.support : undefined}
                  max={!isFreight ? supportResistance.resistance : undefined}
                  value={alertInputValue}
                  onChange={handleAlertInputChange}
                  className={`w-full pl-6 pr-2 py-2 min-[390px]:py-2.5 bg-background border rounded-xl text-[13px] min-[390px]:text-[14px] font-bold outline-hidden transition-colors ${alertError ? 'border-brand-red focus:border-brand-red' : 'border-border focus:border-brand-blue'}`}
                  placeholder={common.target_price || "Target Price..."}
                  autoFocus
                />
              </div>
              <button
                type="button"
                onClick={handleAlertSubmit}
                disabled={!!alertError || !alertInputValue}
                className={`px-3.5 min-[390px]:px-5 py-2 min-[390px]:py-2.5 rounded-xl font-bold text-[12px] min-[390px]:text-[14px] shadow-md transition-all ${alertError || !alertInputValue ? 'bg-muted-foreground/50 text-white/70 cursor-not-allowed' : 'bg-brand-blue text-white hover:bg-brand-blue/90 active:scale-95 cursor-pointer'}`}
              >
                {editingAlertId ? 'Update' : 'Save'}
              </button>
            </div>
            {alertError && (
              <div className="text-brand-red text-[11px] min-[390px]:text-[12px] font-semibold mt-1.5 text-center flex items-center justify-center gap-1.5 animate-in fade-in duration-150">
                <i className="fa-solid fa-circle-exclamation text-brand-red"></i>
                <span>{alertError}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 w-full">
            {/* 1. Create Alert (Left) */}
            <button
              type="button"
              onClick={handleCreateAlertClick}
              className="px-2.5 min-[390px]:px-3.5 py-2 min-[390px]:py-2.5 bg-muted border border-border text-foreground hover:bg-muted/80 active:scale-95 font-bold text-[11px] min-[390px]:text-[13px] rounded-xl flex items-center justify-center gap-1.5 shrink-0 shadow-xs cursor-pointer transition-colors"
            >
              <i className="fa-solid fa-bell text-amber-500 text-[12px] min-[390px]:text-[13px]"></i>
              <span className="whitespace-nowrap">Create Alert</span>
            </button>

            {/* 2. Buy / Sell / Freight Action Button (Center) */}
            <ActionButton
              type="button"
              onClick={handleBuySellClick}
              disabled={isActionLoading}
              variant={isFreight ? 'default' : (userType === 'seller' ? 'sell' : userType === 'buyer' ? 'buy' : 'default')}
              className="flex-1 py-2 min-[390px]:py-2.5 text-[12px] min-[390px]:text-[14px]"
            >
              {isActionLoading ? 'WAIT...' : (isFreight ? 'FREIGHT INQUIRY' : (userType === 'seller' ? 'SELL OFFER' : userType === 'buyer' ? 'BUY INQUIRY' : 'BUY / SELL'))}
            </ActionButton>

            {/* 3. AI Predict (Right) */}
            <button
              type="button"
              onClick={handleAIPredictClick}
              disabled={isAnalysing || isCheckingAnalysisLimit}
              className={`px-2.5 min-[390px]:px-3.5 py-2 min-[390px]:py-2.5 bg-muted hover:bg-muted/80 active:scale-95 text-foreground font-bold text-[11px] min-[390px]:text-[13px] rounded-xl flex items-center justify-center gap-1.5 shrink-0 shadow-xs border border-border cursor-pointer ${isAnalysing ? 'opacity-50' : ''}`}
            >
              {isAnalysing ? (
                <i className="fa-solid fa-circle-notch fa-spin text-blue-500 text-[12px] min-[390px]:text-[13px]"></i>
              ) : (
                <i className="fa-solid fa-microchip text-blue-500 text-[12px] min-[390px]:text-[13px]"></i>
              )}
              <span className="whitespace-nowrap">{common.ai_predict || "AI Predict"}</span>
            </button>
          </div>
        )}
      </div>

      {/* 4. Specifications & Description Information Icon Popup Modal (Products only) */}
      {!isFreight && showSpecsModal && (
        <div
          className="fixed inset-0 z-[550] flex items-center justify-center p-2 sm:p-4 overscroll-contain overflow-hidden"
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/55" />
          
          <div
            className="relative z-10 bg-card text-foreground rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden border border-border flex flex-col max-h-[92vh] sm:max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-4 py-3 sm:px-5 sm:py-3.5 border-b border-border flex items-center justify-between bg-background/50">
              <h3 className="font-extrabold text-base sm:text-lg text-brand-blue flex items-center gap-2">
                <i className="fa-solid fa-file-lines"></i>
                <span>Specifications & Details</span>
              </h3>
              <button
                onClick={() => setShowSpecsModal(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-muted  text-foreground/80 focus:outline-none cursor-pointer"
                aria-label="Close"
              >
                <i className="fa-solid fa-xmark text-lg"></i>
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="px-3.5 sm:px-5 py-3 sm:py-4 overflow-y-auto space-y-3 sm:space-y-4">
              {/* Product Profile Top Banner */}
              <div className="flex flex-row items-center gap-3.5 p-3 rounded-xl bg-background/50 border border-border">
                {(productDetails?.thumbnail || productDetails?.image || item.countryFlag) && (
                  <div className="w-14 h-14 rounded-lg overflow-hidden border border-brand-blue/20 shadow-xs relative flex-shrink-0 bg-card flex items-center justify-center">
                    {productDetails?.thumbnail || productDetails?.image ? (
                      <Image
                        src={getProductImgUrl(productDetails.thumbnail || productDetails.image)!}
                        alt={item.product || 'Product'}
                        title={item.product || 'Product'}
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    ) : item.countryFlag ? (
                      <Image
                        src={getFlagUrl(item.countryFlag)!}
                        alt={`${item.country || 'Country'} Flag`}
                        title={`${item.country || 'Country'} Flag`}
                        width={32}
                        height={24}
                        className="w-8 h-6 object-cover rounded"
                      />
                    ) : (
                      <i className="fa-solid fa-seedling text-xl text-brand-green"></i>
                    )}
                  </div>
                )}

                <div className="flex flex-col flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-extrabold text-[15px] sm:text-[16px] text-foreground line-clamp-2">
                      {item.product || apiProduct?.product?.name}
                    </h4>
                    {fobPrice != null && (
                      <span className="text-[15px] font-black text-brand-green shrink-0">
                        ${fobPrice} <span className="text-[9px] font-normal text-foreground/50">FOB</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-brand-blue bg-brand-blue/10 px-2 py-0.5 rounded border border-brand-blue/20 whitespace-nowrap">
                      {item.countryFlag && (
                        <Image src={getFlagUrl(item.countryFlag)!} alt={`${item.country || 'Country'} Flag`} title={`${item.country || 'Country'} Flag`} width={14} height={10} className="w-3.5 h-2.5 object-cover rounded-[1px]" />
                      )}
                      <span>{item.category || 'Commodity'} • {item.country || 'Global'}</span>
                    </div>

                    <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20 whitespace-nowrap">
                      POL: {item.pol || 'Port'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Product Description */}
              {productDescClean && (
                <div>
                  <h5 className="text-[11px] font-bold text-foreground/50 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                    <i className="fa-solid fa-align-left text-brand-blue text-[10px]"></i>
                    <span>Description & Quality Overview</span>
                  </h5>
                  <div className="p-3 bg-background/50 rounded-xl border border-border text-[12px] text-foreground/80 leading-relaxed">
                    {productDescClean}
                  </div>
                </div>
              )}

              {/* Specifications Table */}
              <div>
                <h5 className="text-[11px] font-bold text-foreground/50 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <i className="fa-solid fa-list-check text-brand-green text-[10px]"></i>
                  <span>Quality Specifications Table</span>
                </h5>
                <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                  <table className="w-full text-xs text-left">
                    <tbody className="divide-y divide-ag-header-border">
                      {parsedSpecs.tableData.map((row, i) => (
                        <tr key={i} className="hover:bg-muted ">
                          <td className="px-3.5 py-2.5 font-bold text-foreground/80 bg-background/40 w-1/2 border-r border-border align-top">
                            {row.key}
                          </td>
                          <td className="px-3.5 py-2.5 text-foreground font-semibold align-top">
                            {row.value}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Packaging & Shipping Breakdown */}
              <div>
                <h5 className="text-[11px] font-bold text-foreground/50 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <i className="fa-solid fa-box-open text-purple-500 text-[10px]"></i>
                  <span>Packaging & Container Specifications</span>
                </h5>
                <div className="p-3 bg-background/50 rounded-xl border border-border space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {packingTypesList.length > 0 ? (
                      packingTypesList.map((pt: any, idx: number) => (
                        <span
                          key={idx}
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${pt.isDefault
                              ? 'bg-brand-blue/10 text-brand-blue border border-brand-blue/30'
                              : 'bg-muted text-foreground/80'
                            }`}
                        >
                          {pt.title} {pt.isDefault ? '(Default)' : ''}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] font-semibold px-2 py-0.5 bg-brand-blue/10 text-brand-blue rounded-md">
                        {defaultPacking || '50 kg bag (Standard)'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-foreground/75 pt-1.5 border-t border-border">
                    <span>Container: <strong className="text-foreground">{containerTitle}</strong></span>
                    <span>Capacity: <strong className="text-foreground">{loadingCapacity} MT</strong></span>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 border-t border-border bg-background/50 flex items-center justify-between">
              <span className="text-[11px] text-foreground/75 font-medium">
                Standard Verified Specifications
              </span>
              <button
                onClick={() => setShowSpecsModal(false)}
                className="px-4 py-1.5 rounded-lg bg-brand-blue hover:opacity-90 text-white text-[12px] font-bold transition-opacity cursor-pointer shadow-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inquiry Modal */}
      <ChartProductInquiryModal 
        isOpen={isInquiryModalOpen}
        onClose={() => setIsInquiryModalOpen(false)}
        onSuccess={() => {
          chartAction('inquiry_result', inquiryAction, 'success');
          setIsInquiryModalOpen(false);
          onClose?.();
        }}
        item={{
          ...item,
          productId: inquiryData?.product?.id || item.productId || item.id,
          product: item.product || inquiryData?.product?.name,
          country: item.country || inquiryData?.product?.country?.name,
          price: inquiryData?.itemPrice || item.price,
          polId: item.polId || apiProduct?.loading_port?.id,
          podId: item.podId || apiProduct?.destination_port?.id,
          termId: item.termId || apiProduct?.shipping_term?.id,
          shipById: item.shipById || apiProduct?.shipping_container?.id
        }}
        lang={lang}
        actionType={inquiryAction}
        packingTypes={inquiryData?.product?.packing_types || (item as any).packingTypes || []}
        containers={inquiryData?.product?.containers || []}
        paymentTerms={inquiryData?.paymentTerms || []}
      />

      <ActionIndicationModal
        isOpen={isKYCModalOpen}
        onClose={() => setIsKYCModalOpen(false)}
        onConfirm={() => {
          setIsKYCModalOpen(false);
          router.push(kycRedirectUrl);
        }}
        title={kycTitle}
        description={kycMessage}
        indicationText={kycIndicationText}
        type={kycType}
        icon={kycIcon}
        secondaryActionText={kycSecondaryText}
        onSecondaryAction={kycSecondaryText ? () => {
          setIsKYCModalOpen(false);
          router.push(kycSecondaryUrl || `/${lang}/login`);
        } : undefined}
      />
    </div>
  );
}
