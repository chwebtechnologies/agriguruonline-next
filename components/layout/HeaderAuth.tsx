'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import CategoryLink from '@/components/category/CategoryLink'
import { usePathname, useRouter } from 'next/navigation'

import { HeaderGuest, AgriGuruLogo } from './HeaderGuest'
import { AppMenu } from '@/components/layout/AppMenu'
import { getAssetsUrl, getNormalizedUserType, getUserApiUrl, getTradingApiUrl } from '@/lib/api-utils';
import { isRegularAccount, isMembershipExpired, isUserMember, getUserFromClientCookie } from '@/lib/membership-status';
import { authService, customFetch } from '@/lib/api';
import { extractPredicts } from '@/lib/api/user.service';
import { HeaderSearch } from '@/components/search/HeaderSearch'
import { useNotification } from '@/components/providers/NotificationProvider'
import { getUnreadStatusFromIndexedDB, setUnreadStatusInIndexedDB } from '@/lib/notificationStorage'
import { ProductAlertCard } from '@/components/alerts/ProductAlertCard'
import { FreightAlertCard } from '@/components/alerts/FreightAlertCard'
import { AIPredictProductCard } from '@/components/alerts/AIPredictProductCard'
import { AIPredictFreightCard } from '@/components/alerts/AIPredictFreightCard'
import { ChartBottomSheetContainer, ChartBottomSheetItem } from '@/components/ui/charts/ChartBottomSheetContainer'
import BecomeMemberModal from '@/components/membership/BecomeMemberModal'
import { isJwtExpired } from '@/lib/jwt-utils'

import { SearchProduct } from '@/types/search'

interface HeaderAuthProps {
  token: string
  dict: {
    navigation: {
      login: string
      register: string
      logout: string
      dashboard?: string
      products?: string
      profile?: string
    }
    header: {
      announcement: string
      download_app: string
      contact_us: string
      search_placeholder: string
      home: string
      about_us: string
      register_here: string
      menu: string
      insights?: string
      news?: string
      events?: string
      market_reports?: string
      market_updates?: string
      video_gallery?: string
      participation_gallery?: string
      media_coverage?: string
      upgrade_plan?: string
      free_trial?: string
      notifications?: string
      alerts?: string
      ai_predicts?: string
      no_notifications?: string
      no_alerts?: string
      no_ai_predictions?: string
      categories: {
        rice: string
        sugar: string
        grains: string
        pulses: string
        spices: string
        oil_seeds: string
        feed_meal: string
        flours: string
        edible_oil: string
        others: string
        fertilizers?: string
        pesticides?: string
        machinery?: string
      }
    }
    common?: any
    membership?: any
  }
  activeLang: string
  categories?: Array<{ name: string; href: string }>
  profile?: any
  alerts?: any[]
  notifications?: any[]
  aiPredicts?: any[]
  initialSearchProducts?: SearchProduct[]
}

export function HeaderAuth({ token, dict, activeLang, categories: apiCategories, profile: initialProfile, alerts: initialAlerts = [], notifications: initialNotifications = [], aiPredicts: initialAiPredicts = [], initialSearchProducts = [] }: HeaderAuthProps) {
  const currentPath = usePathname()
  const isGuestPage = currentPath ? (currentPath.includes('/login') || currentPath.includes('/register')) : false

  const [profile, setProfile] = useState<any>(() => {
    if (initialProfile) return initialProfile;
    if (typeof window !== 'undefined') {
      return getUserFromClientCookie();
    }
    return null;
  })
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isBecomeMemberOpen, setIsBecomeMemberOpen] = useState(false)
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)
  const [activeNotificationTab, setActiveNotificationTab] = useState<'notifications' | 'alerts' | 'ai_predicts'>('notifications')

  const isMember = isUserMember(profile);
  const isRegular = isRegularAccount(profile);



  // Notification and alert state initialized from SSR props with client-side refresh capability
  const [notificationsData, setNotificationsData] = useState<any[]>(initialNotifications)
  const [alertsData, setAlertsData] = useState<any[]>(initialAlerts)
  const [aiPredictsData, setAiPredictsData] = useState<any[]>(initialAiPredicts)
  const [currentToken, setCurrentToken] = useState<string>(token || '')

  const [isLoadingNotifications, setIsLoadingNotifications] = useState(false)
  const [isLoadingAlerts, setIsLoadingAlerts] = useState(false)
  const [isLoadingAiPredicts, setIsLoadingAiPredicts] = useState(false)

  // Keep state synced if SSR props change
  useEffect(() => {
    if (token) {
      setCurrentToken(token);
    }
  }, [token]);

  useEffect(() => {
    const handleRefreshed = (e: any) => {
      if (e.detail?.token) {
        setCurrentToken(e.detail.token);
      }
    };
    window.addEventListener('auth-token-refreshed', handleRefreshed);
    return () => window.removeEventListener('auth-token-refreshed', handleRefreshed);
  }, []);

  useEffect(() => {
    if (initialProfile) {
      setProfile(initialProfile);
    } else {
      const clientUser = getUserFromClientCookie();
      if (clientUser) {
        setProfile(clientUser);
      }
    }
  }, [initialProfile]);

  useEffect(() => {
    const handleAuthChange = () => {
      const clientUser = getUserFromClientCookie();
      if (clientUser) {
        setProfile(clientUser);
      }
    };
    window.addEventListener('auth-state-change', handleAuthChange);
    window.addEventListener('profile-updated', handleAuthChange);
    return () => {
      window.removeEventListener('auth-state-change', handleAuthChange);
      window.removeEventListener('profile-updated', handleAuthChange);
    };
  }, []);

  useEffect(() => {
    if (initialNotifications && initialNotifications.length > 0) {
      setNotificationsData(initialNotifications);
    }
  }, [initialNotifications]);

  useEffect(() => {
    if (initialAlerts && initialAlerts.length > 0) {
      setAlertsData(initialAlerts);
    }
  }, [initialAlerts]);

  useEffect(() => {
    if (initialAiPredicts && initialAiPredicts.length > 0) {
      setAiPredictsData(initialAiPredicts);
    }
  }, [initialAiPredicts]);

  const fetchNotifications = useCallback(async (showLoading = false) => {
    if (!currentToken) return;
    if (showLoading) setIsLoadingNotifications(true);
    try {
      const url = `${getUserApiUrl()}/custom-notification?lang_code=${activeLang}&source=web`;
      const res = await customFetch(url, { token: currentToken });
      if (res.ok) {
        const data = await res.json();
        const extractedItems = Array.isArray(data) ? data : 
          (Array.isArray(data?.data?.notifications) ? data.data.notifications : 
          (Array.isArray(data?.data?.data) ? data.data.data : 
          (Array.isArray(data?.data) ? data.data : 
          (Array.isArray(data?.notifications) ? data.notifications : []))));
        setNotificationsData(extractedItems);
        if (extractedItems.length > 0 && extractedItems[0]?.id && typeof window !== 'undefined') {
          localStorage.setItem('ag_last_seen_notif_id', String(extractedItems[0].id));
        }
      }
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    } finally {
      if (showLoading) setIsLoadingNotifications(false);
    }
  }, [currentToken, activeLang]);

  const fetchAlerts = useCallback(async (showLoading = false) => {
    if (!currentToken) return;
    if (showLoading) setIsLoadingAlerts(true);
    try {
      const url = `${getTradingApiUrl()}/price-alert?lang_code=${activeLang}&source=web`;
      const res = await customFetch(url, { token: currentToken });
      if (res.ok) {
        const data = await res.json();
        const extracted = Array.isArray(data) ? data :
          (Array.isArray(data?.data?.alerts) ? data.data.alerts :
          (Array.isArray(data?.data?.notifications) ? data.data.notifications :
          (Array.isArray(data?.data?.data) ? data.data.data :
          (Array.isArray(data?.data?.results) ? data.data.results :
          (Array.isArray(data?.results) ? data.results :
          (Array.isArray(data?.data) ? data.data :
          (Array.isArray(data?.alerts) ? data.alerts :
          (Array.isArray(data?.notifications) ? data.notifications : []))))))));
        setAlertsData(extracted);
      }
    } catch (error) {
      console.error("Failed to fetch alerts:", error);
    } finally {
      if (showLoading) setIsLoadingAlerts(false);
    }
  }, [currentToken, activeLang]);

  const fetchAiPredicts = useCallback(async (showLoading = false) => {
    if (!currentToken) return;
    if (showLoading) setIsLoadingAiPredicts(true);
    try {
      const url = `${getTradingApiUrl()}/price-analysis?lang_code=${activeLang}&source=web`;
      const res = await customFetch(url, { token: currentToken });
      if (res.ok) {
        const data = await res.json();
        const extracted = extractPredicts(data);
        setAiPredictsData(extracted);
      }
    } catch (error) {
      console.error("Failed to fetch AI predicts:", error);
    } finally {
      if (showLoading) setIsLoadingAiPredicts(false);
    }
  }, [currentToken, activeLang]);

  const fetchNotificationsRef = useRef(fetchNotifications);
  fetchNotificationsRef.current = fetchNotifications;

  const [activeChartData, setActiveChartData] = useState<ChartBottomSheetItem | null>(null)
  const [activeChartInitialTab, setActiveChartInitialTab] = useState<string>('Alert Setups')
  const [initialExpandedPredictId, setInitialExpandedPredictId] = useState<string | undefined>(undefined)

  const handleOpenChartForAlert = (alert: any, isFreight: boolean) => {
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

    const targetPrice = alert.alert_price || alert.target_price || alert.target_freight || alert.freight_rate || alert.price || alert.threshold || 0;
    
    const originPortObj = alert.loading_port || alert.origin || alert.pol;
    const destPortObj = alert.destination_port || alert.destination || alert.pod;

    const pol = getTitle(originPortObj, 'N/A');
    const polFlag = getFlag(originPortObj);
    
    const pod = getTitle(destPortObj, 'N/A');
    const podFlag = getFlag(destPortObj);

    const prodName = isFreight 
      ? (pol && pod && pol !== 'N/A' && pod !== 'N/A' ? `${pol} → ${pod}` : 'Freight (PMT)') 
      : getTitle(alert.product) !== 'N/A' ? getTitle(alert.product) : (alert.product_name || alert.commodity?.name || alert.name || alert.title || 'N/A');
    
    const catName = getTitle(alert.category) !== 'N/A' ? getTitle(alert.category) : (alert.category_name || 'N/A');

    const shipByStr = alert.shipping_container || alert.container_type || alert.equipment_type || '';
    const shipBy = shipByStr.split(' ')[0] || '20FT';

    const term = alert.shipping_term || alert.incoterm?.name || alert.incoterm || 'FOB';

    const favId = alert.favourite_port_id || alert.favorite_port_id || alert.freight_id || alert.favourite_record_id || alert.favourite_record?.id || alert.favourite_product_id || alert.favourite_product?.id || alert.favorite_product_id;
    const prodId = alert.product_id || alert.product?.id;

    const chartItem: ChartBottomSheetItem = {
      id: favId || prodId || alert.freight_id || alert.id,
      productId: prodId,
      favoriteProductId: favId,
      category: isFreight ? 'FREIGHT' : catName,
      product: prodName,
      shipBy,
      term,
      pol,
      polFlag,
      pod,
      podFlag,
      price: alert.freight_pmt || alert.pmt_price || alert.current_price || alert.price || 0,
      change: alert.change || alert.price_change || alert.change_percentage || 0,
      chartStatus: true,
      alertPrice: targetPrice,
      alertId: alert.id,
      country: originPortObj?.country?.name || 'N/A',
      countryFlag: getFlag(originPortObj?.country)
    };

    setActiveChartData(chartItem);
    setActiveChartInitialTab("Alert Setups");
    setInitialExpandedPredictId(undefined);
    setIsNotificationsOpen(false);
  };

  const handleOpenChartForPredict = (predict: any, isFreight: boolean) => {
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

    const targetPrice = predict.alert_price || predict.target_price || predict.target_freight || predict.freight_rate || predict.price || predict.threshold || 0;
    
    const originPortObj = predict.loading_port || predict.origin || predict.pol;
    const destPortObj = predict.destination_port || predict.destination || predict.pod;

    const pol = getTitle(originPortObj, 'N/A');
    const polFlag = getFlag(originPortObj);
    
    const pod = getTitle(destPortObj, 'N/A');
    const podFlag = getFlag(destPortObj);

    const prodName = isFreight 
      ? (pol && pod && pol !== 'N/A' && pod !== 'N/A' ? `${pol} → ${pod}` : 'Freight (PMT)') 
      : getTitle(predict.product) !== 'N/A' ? getTitle(predict.product) : (predict.product_name || predict.commodity?.name || predict.name || predict.title || 'N/A');
    
    const catName = getTitle(predict.category) !== 'N/A' ? getTitle(predict.category) : (predict.category_name || 'N/A');

    const shipByStr = predict.shipping_container || predict.container_type || predict.equipment_type || '';
    const shipBy = shipByStr.split(' ')[0] || '20FT';

    const term = predict.shipping_term || predict.incoterm?.name || predict.incoterm || 'FOB';

    const favId = predict.favourite_port_id || predict.favorite_port_id || predict.freight_id || predict.favourite_record_id || predict.favourite_record?.id || predict.favourite_product_id || predict.favourite_product?.id || predict.favorite_product_id;
    const prodId = predict.product_id || predict.product?.id;

    const chartItem: ChartBottomSheetItem = {
      id: favId || prodId || predict.freight_id || predict.id,
      productId: prodId,
      favoriteProductId: favId,
      category: isFreight ? 'FREIGHT' : catName,
      product: prodName,
      shipBy,
      term,
      pol,
      polFlag,
      pod,
      podFlag,
      price: predict.freight_pmt || predict.pmt_price || predict.current_price || predict.price || 0,
      change: predict.change || predict.price_change || predict.change_percentage || 0,
      chartStatus: true,
      alertPrice: targetPrice,
      alertId: predict.id,
      country: originPortObj?.country?.name || 'N/A',
      countryFlag: getFlag(originPortObj?.country),
      predictId: predict.id
    };

    setActiveChartData(chartItem);
    setActiveChartInitialTab("AI Predict");
    setInitialExpandedPredictId(String(predict.id));
    setIsNotificationsOpen(false);
  };

  const { hasUnread, setHasUnread, fcmToken } = useNotification()

  // Local unread state synced with localStorage, IndexedDB, and real-time events
  const [localUnread, setLocalUnread] = useState(false)

  useEffect(() => {
    let isMounted = true;

    // 1. Sync from both localStorage and IndexedDB (on mount)
    const syncUnreadState = async () => {
      if (!isMounted) return;
      const isIdbUnread = await getUnreadStatusFromIndexedDB();
      const isLocalUnread = typeof window !== 'undefined' && localStorage.getItem('ag_has_unread_notif') === '1';
      const isUnread = isIdbUnread || isLocalUnread;
      setLocalUnread(isUnread);
      setHasUnread(isUnread);
    };

    syncUnreadState();

    // Trigger unread blinking and refetch notifications when a real push notification arrives
    const triggerUnread = () => {
      setLocalUnread(true);
      setHasUnread(true);
      if (typeof window !== 'undefined') {
        localStorage.setItem('ag_has_unread_notif', '1');
      }
      setUnreadStatusInIndexedDB(true);
      // Immediately fetch fresh notifications in background
      fetchNotificationsRef.current?.(false);
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === 'ag_has_unread_notif') {
        const val = e.newValue === '1';
        setLocalUnread(val);
        setHasUnread(val);
      }
    };

    window.addEventListener('fcm-message', triggerUnread);
    window.addEventListener('new-notification', triggerUnread);
    window.addEventListener('notification-received', triggerUnread);
    window.addEventListener('storage', onStorage);

    return () => {
      isMounted = false;
      window.removeEventListener('fcm-message', triggerUnread);
      window.removeEventListener('new-notification', triggerUnread);
      window.removeEventListener('notification-received', triggerUnread);
      window.removeEventListener('storage', onStorage);
    };
  }, [token, activeLang, setHasUnread]);

  // Active session silent refresh: check token expiry periodically and on tab focus/visibility.
  // Only triggers refresh when the token is actually expiring (<60s) to prevent redundant token rotations.
  const tokenRef = useRef(currentToken);
  useEffect(() => {
    tokenRef.current = currentToken;
  }, [currentToken]);

  useEffect(() => {
    if (!token && !currentToken) return;
    let isCancelled = false;

    const performSilentRefresh = async (force = false) => {
      const activeToken = tokenRef.current;
      if (!activeToken) return;

      // Only refresh if token is expiring within 60s or already expired
      if (!force && !isJwtExpired(activeToken, 60)) {
        return;
      }

      try {
        const { refreshTokensAction } = await import('@/app/actions/auth');
        const res = await refreshTokensAction();
        if (res.success && res.access_token && !isCancelled) {
          setCurrentToken(res.access_token);
          tokenRef.current = res.access_token;
          window.dispatchEvent(
            new CustomEvent('auth-token-refreshed', { detail: { token: res.access_token } })
          );
        }
      } catch (e) {
        // Silently fail on network hiccup; on-demand interceptors will handle
      }
    };

    // Check every 30 seconds; only refreshes if token has <60s remaining
    const interval = setInterval(() => performSilentRefresh(false), 30000);

    const handleActive = () => {
      if (document.visibilityState === 'visible') {
        // When tab is re-focused / woken from sleep, only refresh if token is expiring (<60s)
        performSilentRefresh(false);
      }
    };

    document.addEventListener('visibilitychange', handleActive);
    window.addEventListener('focus', handleActive);

    return () => {
      isCancelled = true;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleActive);
      window.removeEventListener('focus', handleActive);
    };
  }, [token]);

  // Combined: show dot if either context OR local listener has unread
  const showUnreadDot = hasUnread || localUnread


  const categoriesRef = useRef<HTMLDivElement>(null)
  const notificationsRef = useRef<HTMLDivElement>(null)

  const router = useRouter()
  const pathname = usePathname()
  const isHomeActive = pathname === `/${activeLang}` || pathname === `/` || pathname === `/${activeLang}/`
  const isAboutActive = pathname === `/${activeLang}/about-us` || pathname === `/about-us` || pathname === `/${activeLang}/about` || pathname === `/about`
  const isDashboardActive = pathname === `/${activeLang}/dashboard` || pathname === `/dashboard`
  
  const [hideInsights, setHideInsights] = useState(false)
  const isMarketUpdatesActive = pathname === `/${activeLang}/market-updates` || pathname === `/market-updates`
  const isNewsActive = pathname === `/${activeLang}/news` || pathname === `/news`
  const isMarketReportsActive = pathname === `/${activeLang}/market-reports` || pathname === `/market-reports` || pathname?.startsWith(`/${activeLang}/market-reports/`) || pathname?.startsWith('/market-reports/')
  const isEventsActive = pathname === `/${activeLang}/events` || pathname === `/events`
  const isVideoGalleryActive = pathname === `/${activeLang}/video-gallery` || pathname === `/video-gallery`
  const isParticipationGalleryActive = pathname === `/${activeLang}/participation-gallery` || pathname === `/participation-gallery` || pathname?.startsWith(`/${activeLang}/participation-gallery/`) || pathname?.startsWith('/participation-gallery/') || pathname === `/${activeLang}/photo-gallery` || pathname === `/photo-gallery`
  const isMediaCoverageActive = pathname === `/${activeLang}/media-coverage` || pathname === `/media-coverage` || pathname?.startsWith(`/${activeLang}/media-coverage/`) || pathname?.startsWith('/media-coverage/')
  const isInsightsActive = isMarketUpdatesActive || isNewsActive || isMarketReportsActive || isEventsActive || isVideoGalleryActive || isParticipationGalleryActive || isMediaCoverageActive
  
  const dir = activeLang === 'ar' ? 'rtl' : 'ltr'

  useEffect(() => {
    setIsMenuOpen(false)
  }, [pathname])

  // SSR props are used directly for state initialization above.
  // No useEffect needed to sync them — they are passed once at mount time from the Server Component.

  // Scroll listener for sticky collapse behavior with hysteresis to prevent blinking loops (desktop only)
  useEffect(() => {
    let scrolled = false
    const handleScroll = () => {
      // isScrolled only controls collapsing the categories bar and switching logo on desktop (>= 1024px)
      if (window.innerWidth < 1024) return

      const sy = window.scrollY

      if (scrolled) {
        if (sy < 15) {
          scrolled = false
          setIsScrolled(false)
        }
      } else {
        if (sy > 45) {
          scrolled = true
          setIsScrolled(true)
        }
      }
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])







  const categoriesList = apiCategories || []

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Notifications, alerts, and AI predicts are loaded from SSR props and refreshed on demand on bell click

  // Sync FCM Token with backend reliably
  const fcmSyncedRef = useRef<string | null>(null);
  useEffect(() => {
    if (fcmToken && token) {
      if (fcmSyncedRef.current === fcmToken) return;
      fcmSyncedRef.current = fcmToken;

      authService.setFcmToken(fcmToken, token)
      .then(res => {
        if (res.ok) {
          console.log('[FCM] Token synced with backend successfully:', fcmToken);
        } else {
          console.warn('[FCM] Token sync responded with status:', res.status);
          fcmSyncedRef.current = null; // Allow retry if backend temporarily failed
        }
      })
      .catch(err => {
        console.error("Failed to sync FCM token to backend:", err);
        fcmSyncedRef.current = null; // Allow retry on failure
      });
    }
  }, [fcmToken, token]);

  // Hydration-safe responsive logic to prevent category item overflow
  const [width, setWidth] = useState(1280)

  useEffect(() => {
    const handleResize = () => setWidth(window.innerWidth)
    // Defer to after first paint to avoid blocking main thread (TBT)
    const raf = requestAnimationFrame(() => {
      setWidth(window.innerWidth)
    })
    window.addEventListener('resize', handleResize)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  // Calculate dynamic fit based on estimated text width to keep items within bounds
  // width defaults to 1280 (SSR-safe), so initial render = after-hydration render → no CLS
  const layoutWidth = Math.min(width, 1280)
  const horizontalPadding = width >= 1280 ? 160 : (width >= 1024 ? 112 : 32)
  const otherElementsWidth = 220
  const availableWidth = Math.max(200, layoutWidth - horizontalPadding - otherElementsWidth)
  let accumulatedWidth = 0
  let fitCount = 0
  const othersWidth = 100

  for (let i = 0; i < categoriesList.length; i++) {
    const cat = categoriesList[i]
    // Estimation formula: charLength * 7.5px + 20px (paddings and gaps)
    const estimatedWidth = cat.name.length * 7.5 + 20
    // If it is the last item and all fit, we don't reserve space for "Others" trigger
    const neededSpace = (i === categoriesList.length - 1) ? estimatedWidth : (estimatedWidth + othersWidth)

    if (accumulatedWidth + neededSpace <= availableWidth) {
      accumulatedWidth += estimatedWidth
      fitCount++
    } else {
      break
    }
  }

  const finalFitCount = categoriesList.length > 0 ? Math.max(1, fitCount) : 0
  const displayCategories = categoriesList.slice(0, finalFitCount)
  const dropdownCategories = categoriesList.slice(finalFitCount)

  if (currentPath?.includes('/smart-docs')) {
    return null
  }

  if (isGuestPage) {
    return <HeaderGuest dict={dict} activeLang={activeLang} categories={apiCategories} initialSearchProducts={initialSearchProducts} />
  }

  return (
    <div id="site-header" data-clarity-mask="true" className="w-full flex flex-col z-[70] bg-background sticky top-0" dir={dir}>

        {/* 2. Main Header Bar (Always sticky) */}
      <header data-auth="true" className="relative w-full bg-card text-foreground py-2 sm:py-2.5 border-b border-border shadow-sm transition-all duration-300" style={{ paddingLeft: 'var(--ag-container-px)', paddingRight: 'var(--ag-container-px)' }}>
        <div className="mx-auto max-w-7xl flex items-center justify-between gap-2 sm:gap-4">

          {/* Left side group containing Logo/Menu and Search bar with short spacing */}
          <div className="flex items-center flex-1 gap-2 sm:gap-3 md:gap-4 min-w-0">
            {/* Mobile & Desktop Menu Trigger and Logo inline */}
            <div className="flex items-center shrink-0 w-auto">
              {/* On Mobile & Tablet (< 1024px): Always show Hamburger Menu */}
              <div className="lg:hidden w-[38px] h-[38px] sm:w-[44px] sm:h-[42px] flex items-center shrink-0">
                <AppMenu dict={dict} align="left" profile={profile} isOpen={isMenuOpen} onOpenChange={setIsMenuOpen} onOpenBecomeMemberModal={() => setIsBecomeMemberOpen(true)}>
                  <div className="flex items-center gap-2 text-foreground hover:text-primary p-1 -ml-1 rounded transition-colors w-[38px] h-[38px] sm:w-[44px] sm:h-[42px] justify-center cursor-pointer">
                    <i className="fa-solid fa-bars text-2xl sm:text-3xl flex items-center justify-center"></i>
                  </div>
                </AppMenu>
              </div>
              {/* On Desktop / Laptop (>= 1024px): Only show Hamburger Menu when scrolled (replacing Logo) */}
              {isScrolled && (
                <div className="hidden lg:block animate-in fade-in duration-300">
                  <AppMenu dict={dict} align="left" profile={profile} isOpen={isMenuOpen} onOpenChange={setIsMenuOpen} onOpenBecomeMemberModal={() => setIsBecomeMemberOpen(true)}>
                    <div className="flex items-center gap-3 text-foreground hover:text-primary p-1.5 -ml-1.5 rounded transition-colors">
                      <i className="fa-solid fa-bars text-3xl"></i>
                      <span className="font-bold text-[21px] tracking-wide leading-none">{dict.header.menu}</span>
                    </div>
                  </AppMenu>
                </div>
              )}

              {/* Logo:
                  On Desktop / Laptop (>= 1024px): Show only when NOT scrolled.
                  On Mobile & Tablet (< 1024px): Always show. */}
              <Link 
                href={`/${activeLang}`} 
                aria-label="AgriGuru Online Home" 
                className={`flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 focus:outline-none rounded shrink-0 ${isScrolled ? 'lg:hidden' : ''}`}
              >
                <AgriGuruLogo size={48} />
              </Link>
            </div>

            {/* Search bar next to logo */}
            <div className="flex-1 min-w-0 max-w-sm md:max-w-md lg:max-w-lg">
              <HeaderSearch
                placeholder={dict.header?.search_placeholder}
                lang={activeLang}
                categories={categoriesList}
                dict={dict.common}
                initialSearchProducts={initialSearchProducts}
                userType={getNormalizedUserType(profile?.user_type)}
              />
            </div>
          </div>

          {/* Right Section: Navigation Links & Profile */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            {/* Desktop link shortcuts - matching category styling but in main header */}
            <nav className="hidden lg:flex items-center gap-8 text-[18px] whitespace-nowrap">
              <Link
                href={`/${activeLang}`}
                className={`transition-colors duration-150 font-extrabold ${isHomeActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                  }`}
              >
                {dict.header.home}
              </Link>
              <Link
                href={`/${activeLang}/products`}
                className="transition-colors duration-150 font-extrabold text-muted-foreground hover:text-foreground"
              >
                {dict.navigation.products || 'Products'}
              </Link>
              <div className="relative group" onMouseLeave={() => setHideInsights(false)}>
                <button className={`flex items-center gap-1.5 transition-colors duration-150 font-extrabold focus:outline-none ${isInsightsActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}>
                  <span>{dict.header.insights || 'Insights'}</span>
                  <i className={`fa-solid fa-chevron-down text-[11px] ml-0.5 ${isInsightsActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'}`}></i>
                </button>
                <div className={`absolute ${activeLang === 'ar' ? 'right-0' : 'left-0'} mt-5 w-52 rounded-md bg-card border border-border p-1.5 shadow-xl transition-all duration-150 z-50 ${hideInsights ? 'hidden' : 'invisible opacity-0 group-hover:visible group-hover:opacity-100'}`}>
                  <Link href={`/${activeLang}/market-updates`} onClick={() => setHideInsights(true)} className={`block px-3.5 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap ${isMarketUpdatesActive ? 'bg-primary text-white' : 'text-foreground hover:bg-muted hover:text-foreground'}`}>{dict.header.market_updates || 'Latest Updates'}</Link>
                  <Link href={`/${activeLang}/news`} onClick={() => setHideInsights(true)} className={`block px-3.5 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap ${isNewsActive ? 'bg-primary text-white' : 'text-foreground hover:bg-muted hover:text-foreground'}`}>{dict.header.news || 'Global Agri News'}</Link>
                  <Link href={`/${activeLang}/market-reports`} onClick={() => setHideInsights(true)} className={`block px-3.5 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap ${isMarketReportsActive ? 'bg-primary text-white' : 'text-foreground hover:bg-muted hover:text-foreground'}`}>{dict.header.market_reports || 'Market Reports'}</Link>
                  <Link href={`/${activeLang}/events`} onClick={() => setHideInsights(true)} className={`block px-3.5 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap ${isEventsActive ? 'bg-primary text-white' : 'text-foreground hover:bg-muted hover:text-foreground'}`}>{dict.header.events || 'Global Agri Events'}</Link>
                  <Link href={`/${activeLang}/video-gallery`} onClick={() => setHideInsights(true)} className={`block px-3.5 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap ${isVideoGalleryActive ? 'bg-primary text-white' : 'text-foreground hover:bg-muted hover:text-foreground'}`}>{dict.header.video_gallery || 'Video Gallery'}</Link>
                  <Link href={`/${activeLang}/participation-gallery`} onClick={() => setHideInsights(true)} className={`block px-3.5 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap ${isParticipationGalleryActive ? 'bg-primary text-white' : 'text-foreground hover:bg-muted hover:text-foreground'}`}>{dict.header.participation_gallery || 'Our Participation'}</Link>
                  <Link href={`/${activeLang}/media-coverage`} onClick={() => setHideInsights(true)} className={`block px-3.5 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap ${isMediaCoverageActive ? 'bg-primary text-white' : 'text-foreground hover:bg-muted hover:text-foreground'}`}>{dict.header.media_coverage || 'Media Coverage'}</Link>
                </div>
              </div>
            </nav>

            <div className="flex items-center gap-2 sm:gap-4 select-none border-l border-border pl-2 sm:pl-4 dir-none">
              <div className="flex items-center gap-1.5 sm:gap-3">
                <Link
                  href={`/${activeLang}/membership`}
                  className="h-10 px-5 hidden lg:inline-flex items-center justify-center rounded-lg bg-primary-gradient text-[15px] font-black text-white shadow-md hover:scale-105 active:scale-95 transition-all duration-200"
                >
                  {isMember ? (dict.header.upgrade_plan || 'Upgrade Plan') : (dict.header.free_trial || 'Free Trial')}
                </Link>

                <div className="relative" ref={notificationsRef}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const willOpen = !isNotificationsOpen;
                      setIsNotificationsOpen(willOpen);
                      if (willOpen) {
                        setHasUnread(false);
                        setLocalUnread(false);
                        if (typeof window !== 'undefined') {
                          localStorage.removeItem('ag_has_unread_notif');
                          if (notificationsData && notificationsData.length > 0) {
                            const firstId = notificationsData[0].id;
                            if (firstId) {
                              localStorage.setItem('ag_last_seen_notif_id', firstId.toString());
                            }
                          }
                        }
                        setUnreadStatusInIndexedDB(false);

                        // Trigger API call immediately on bell click for active tab
                        if (activeNotificationTab === 'notifications') {
                          fetchNotifications(notificationsData.length === 0);
                        } else if (activeNotificationTab === 'alerts') {
                          fetchAlerts(alertsData.length === 0);
                        } else if (activeNotificationTab === 'ai_predicts') {
                          fetchAiPredicts(aiPredictsData.length === 0);
                        }
                      }
                    }}
                    className="relative flex items-center justify-center p-1 sm:p-2 text-muted-foreground hover:text-primary transition-colors focus:outline-none hover:scale-110 active:scale-95 duration-200 cursor-pointer"
                    aria-label="Open notifications"
                  >
                    <div className="relative inline-flex items-center justify-center">
                      <i className="fa-solid fa-bell text-[22px] sm:text-[28px]"></i>
                      {showUnreadDot && (
                        <span className="absolute -top-1 -right-1 w-3 h-3 md:w-3.5 md:h-3.5 rounded-full bg-red-600 border-2 border-background animate-notif-blink z-30 pointer-events-none" />
                      )}
                    </div>
                  </button>

                  {isNotificationsOpen && (
                  <div className={`absolute ${activeLang === 'ar' ? 'left-0' : 'right-0'} mt-3 w-[360px] sm:w-[420px] md:w-[520px] max-w-[calc(100vw-1.5rem)] rounded-2xl bg-card border border-border p-3 sm:p-4 shadow-2xl z-50 animate-in fade-in slide-in-from-top-2 duration-200`}>

                      <div className="flex items-center p-1 bg-muted rounded-lg mb-2">
                        <button 
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            setActiveNotificationTab('notifications'); 
                            fetchNotifications(notificationsData.length === 0);
                          }}
                          className={`flex-1 py-1.5 text-[13px] font-bold rounded-md transition-all ${activeNotificationTab === 'notifications' ? 'bg-primary text-white shadow-md' : 'text-muted-foreground hover:text-foreground hover:bg-background'}`}
                        >
                          {dict.header.notifications || 'Notifications'}
                        </button>
                        <button 
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            setActiveNotificationTab('alerts'); 
                            fetchAlerts(alertsData.length === 0);
                          }}
                          className={`flex-1 py-1.5 text-[13px] font-bold rounded-md transition-all ${activeNotificationTab === 'alerts' ? 'bg-primary text-white shadow-md' : 'text-muted-foreground hover:text-foreground hover:bg-background'}`}
                        >
                          {dict.header.alerts || 'Alerts'}
                        </button>
                        <button 
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            setActiveNotificationTab('ai_predicts'); 
                            fetchAiPredicts(aiPredictsData.length === 0);
                          }}
                          className={`flex-1 py-1.5 text-[13px] font-bold rounded-md transition-all ${activeNotificationTab === 'ai_predicts' ? 'bg-primary text-white shadow-md' : 'text-muted-foreground hover:text-foreground hover:bg-background'}`}
                        >
                          {dict.header.ai_predicts || 'AI Predicts'}
                        </button>
                      </div>
                      
                      <div className="mt-2 min-h-[120px] flex flex-col justify-center">
                        {activeNotificationTab === 'notifications' && (
                          <div className="flex flex-col w-full max-h-[350px] overflow-y-auto custom-scrollbar animate-in fade-in duration-200 mt-2">
                            {isLoadingNotifications && notificationsData.length === 0 ? (
                              <div className="flex items-center justify-center py-8">
                                <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-primary"></div>
                              </div>
                            ) : notificationsData.length > 0 ? (
                              <div className="flex flex-col w-full space-y-2 relative">
                                {isLoadingNotifications && (
                                  <div className="flex items-center justify-center py-1">
                                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-primary border-t-transparent"></div>
                                  </div>
                                )}
                                {notificationsData.map((item, idx) => {
                                  // If the API structure is completely unexpected, this item might be the raw JSON
                                  if (!item || typeof item !== 'object') return null;

                                  const isRead = item.is_read || item.read || false;
                                  const title = item.title || item.heading || 'Notification';
                                  const message = item.message || item.description || item.short_message || '';
                                  const image = item.image || item.thumbnail;
                                  
                                  const getActionText = (type: string, notificationType: string) => {
                                    const nt = (notificationType || '').toUpperCase();
                                    const t = (type || '').toUpperCase();
                                    
                                    if (t.includes('MEMBERSHIP') || nt.includes('MEMBERSHIP') || title.toUpperCase().includes('MEMBERSHIP') || message.toUpperCase().includes('MEMBERSHIP')) {
                                      return dict?.membership?.view_plans || 'View Plans';
                                    }
                                    if (nt.includes('INQUIRY') || nt.includes('OFFER') || nt.includes('NEGOTIATION') || nt.includes('ASSIGN')) {
                                      return 'Review Updates';
                                    }
                                    if (nt.includes('KYC')) {
                                      return 'Check Status';
                                    }
                                    if (nt.includes('MARKET') || nt.includes('REPORT') || nt.includes('PRICE')) {
                                      return 'Read Report';
                                    }
                                    if (nt.includes('NEWS') || nt.includes('EVENT')) {
                                      return 'Read More';
                                    }
                                    return 'Read More';
                                  };
                                  
                                  const notificationType = item.meta_data?.notification_type || '';
                                  const actionText = getActionText(item.type, notificationType);
                                  
                                  const handleNotificationClick = () => {
                                    setIsNotificationsOpen(false);
                                    const link = item.url || item.meta_data?.redirect_link;
                                    const typeStr = (item.type || '').toUpperCase();
                                    const ntStr = (notificationType || '').toUpperCase();
                                    const titleStr = (title || '').toUpperCase();
                                    const msgStr = (message || '').toUpperCase();

                                    const isMembershipNotif = 
                                      typeStr.includes('MEMBERSHIP') || 
                                      ntStr.includes('MEMBERSHIP') || 
                                      titleStr.includes('MEMBERSHIP') || 
                                      msgStr.includes('MEMBERSHIP');

                                    if (isMembershipNotif) {
                                      router.push(`/${activeLang}/profile`);
                                    } else if (link) {
                                      try {
                                        const url = new URL(link, window.location.origin);
                                        if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

                                        if (url.origin === window.location.origin || /(^|\.)agriguruonline\.(com|cloud)$/.test(url.hostname)) {
                                          const hasLocale = /^\/(en|ar|zh|fr)(\/|$)/.test(url.pathname);
                                          const pathname = url.pathname.replace(/^(\/(?:(?:en|ar|zh|fr)\/)?)alerts-setups\/?$/, '$1alerts');
                                          const localizedPath = hasLocale ? pathname : `/${activeLang}${pathname}`;
                                          router.push(`${localizedPath}${url.search}${url.hash}`);
                                        } else {
                                          window.location.href = url.href;
                                        }
                                      } catch {
                                        // Ignore malformed notification links.
                                      }
                                    }
                                  };
                                  
                                  const cleanMessage = message ? message.replace(/<\/?[^>]+(>|$)/g, "").replace(/&nbsp;/g, ' ') : '';
                                  
                                  return (
                                    <div 
                                      key={item.id || idx} 
                                      onClick={handleNotificationClick}
                                      className={`group flex gap-3 p-3 rounded-lg border border-border transition-colors cursor-pointer ${
                                        !isRead 
                                          ? 'bg-muted/60 hover:bg-muted' 
                                          : 'bg-transparent hover:bg-muted/30'
                                      }`}
                                    >
                                      
                                      {image ? (
                                        <div className="shrink-0 w-[108px] h-[72px] rounded-md bg-muted flex items-center justify-center border border-border/50 shadow-sm overflow-hidden relative">
                                          <Image 
                                            src={image.startsWith('http') ? image : `${getAssetsUrl()}${image.startsWith('/') ? '' : '/'}${image}`} 
                                            alt={title} 
                                            fill
                                            sizes="108px"
                                            className="object-cover" 
                                          />
                                        </div>
                                      ) : (
                                        <div className="shrink-0 w-[108px] h-[72px] rounded-md bg-white flex items-center justify-center border border-border/60 shadow-sm overflow-hidden relative">
                                          <Image src="/logo.webp" alt="AgriGuru Logo" fill className="object-contain p-3" sizes="108px" />
                                        </div>
                                      )}
                                      
                                      <div className="flex-1 min-w-0 flex flex-col h-[72px] justify-start">
                                        <h4 className={`text-[13.5px] leading-tight ${!isRead ? 'font-bold text-foreground' : 'font-semibold text-foreground/80'} truncate`}>
                                          {title}
                                        </h4>
                                        {cleanMessage && (
                                          <p className={`text-[12.5px] mt-0.5 line-clamp-2 leading-snug ${!isRead ? 'font-medium text-foreground/90' : 'text-muted-foreground'}`}>
                                            {cleanMessage}
                                          </p>
                                        )}
                                        <div className="mt-auto flex items-center justify-between pt-1">
                                          {item.created_at ? (
                                            <span className="text-[10px] text-muted-foreground whitespace-nowrap font-medium flex items-center gap-1.5">
                                              <i className="fa-regular fa-clock text-[9.5px]"></i>
                                              {new Date(item.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })}
                                            </span>
                                          ) : (
                                            <span />
                                          )}
                                          <span className="text-[10.5px] font-bold text-primary group-hover:underline flex items-center gap-1">
                                            {actionText} <i className="fa-solid fa-chevron-right text-[8px]"></i>
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  )
                                })}
                              </div>
                            ) : (
                              <div className="flex flex-col items-center justify-center py-6 text-center">
                                <i className="fa-regular fa-bell-slash text-3xl text-zinc-400 mb-3"></i>
                                <p className="text-sm text-zinc-500 dark:text-zinc-400">{dict.header.no_notifications || 'No notifications'}</p>
                              </div>
                            )}
                          </div>
                        )}
                        {activeNotificationTab === 'alerts' && (
                          <div className="flex flex-col w-full max-h-[350px] overflow-y-auto custom-scrollbar animate-in fade-in duration-200 mt-2">
                            {isLoadingAlerts && alertsData.length === 0 ? (
                              <div className="flex items-center justify-center py-8">
                                <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-primary"></div>
                              </div>
                            ) : alertsData.length > 0 ? (
                              <div className="flex flex-col w-full space-y-2 relative">
                                {isLoadingAlerts && (
                                  <div className="flex items-center justify-center py-1">
                                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-primary border-t-transparent"></div>
                                  </div>
                                )}
                                {alertsData.map((item, idx) => {
                                  if (!item || typeof item !== 'object') return null;

                                  const alertType = item.alert_type || item.type || 'Price Alert';
                                  const isFreight = alertType.toLowerCase().includes('freight') || !!(item.freight_pmt || item.target_freight || item.freight_rate || item.pmt_price) || (!!item.loading_port && !!item.destination_port && !item.product?.name && !item.product_name && !item.commodity?.name);

                                  return (
                                    <div key={item.id || idx} className="w-full">
                                      {isFreight ? (
                                        <FreightAlertCard 
                                          alert={item} 
                                          isDropdownMode={true} 
                                          onCardClick={() => handleOpenChartForAlert(item, true)}
                                        />
                                      ) : (
                                        <ProductAlertCard 
                                          alert={item} 
                                          isDropdownMode={true} 
                                          onCardClick={() => handleOpenChartForAlert(item, false)}
                                        />
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="flex flex-col items-center justify-center py-6 text-center">
                                <i className="fa-regular fa-bell text-3xl text-zinc-400 mb-3"></i>
                                <p className="text-sm text-zinc-500 dark:text-zinc-400">{dict.header.no_alerts || 'No alerts'}</p>
                              </div>
                            )}
                          </div>
                        )}
                        {activeNotificationTab === 'ai_predicts' && (
                          <div className="flex flex-col w-full max-h-[350px] overflow-y-auto custom-scrollbar animate-in fade-in duration-200 mt-2">
                            {isLoadingAiPredicts && aiPredictsData.length === 0 ? (
                              <div className="flex items-center justify-center py-8">
                                <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-primary"></div>
                              </div>
                            ) : aiPredictsData.length > 0 ? (
                              <div className="flex flex-col w-full space-y-2 relative">
                                {isLoadingAiPredicts && (
                                  <div className="flex items-center justify-center py-1">
                                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-primary border-t-transparent"></div>
                                  </div>
                                )}
                                {aiPredictsData.map((item, idx) => {
                                  if (!item || typeof item !== 'object') return null;

                                  const predictType = item.predict_type || item.type || item.analysis_type || item.alert_type || 'Product';
                                  const isFreight = predictType.toLowerCase().includes('freight') || !!(item.freight_pmt || item.target_freight || item.pmt_price) || (!!item.loading_port && !!item.destination_port && !item.product?.name && !item.product_name && !item.commodity?.name);

                                  return (
                                    <div key={item.id || idx} className="w-full">
                                      {isFreight ? (
                                        <AIPredictFreightCard 
                                          predict={item} 
                                          isDropdownMode={true} 
                                          onCardClick={() => handleOpenChartForPredict(item, true)}
                                        />
                                      ) : (
                                        <AIPredictProductCard 
                                          predict={item} 
                                          isDropdownMode={true} 
                                          onCardClick={() => handleOpenChartForPredict(item, false)}
                                        />
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="flex flex-col items-center justify-center py-4 text-center animate-in fade-in duration-200">
                                <i className="fa-solid fa-brain text-3xl text-zinc-400 mb-3"></i>
                                <p className="text-sm text-zinc-500 dark:text-zinc-400">{dict.header.no_ai_predictions || 'No AI predictions'}</p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    if (isRegular) {
                      setIsBecomeMemberOpen(true);
                    } else {
                      router.push(`/${activeLang}/profile`);
                    }
                  }}
                  className="relative flex flex-col items-center justify-center w-10 h-10 sm:w-12 sm:h-12 shrink-0 rounded-full bg-muted text-foreground hover:bg-muted/80 transition-all border border-border shadow-xs hover:scale-105 active:scale-95 duration-200 cursor-pointer overflow-hidden"
                  aria-label={dict.navigation.profile || "User Profile"}
                >
                  {profile?.profile_image ? (
                    <Image
                      className="rounded-full object-cover"
                      src={profile.profile_image.startsWith('http') ? profile.profile_image : `${getAssetsUrl()}${profile.profile_image.startsWith('/') ? '' : '/'}${profile.profile_image}`}
                      alt="Profile"
                      title={dict.navigation.profile || "User Profile"}
                      fill
                      sizes="48px"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        if (e.currentTarget.nextElementSibling) {
                          (e.currentTarget.nextElementSibling as HTMLElement).style.display = 'flex';
                        }
                      }}
                    />
                  ) : null}
                  
                  <div 
                    className="flex flex-col items-center justify-center w-full h-full"
                    style={{ display: profile?.profile_image ? 'none' : 'flex' }}
                  >
                    <i className="fa-solid fa-user text-[13px] sm:text-[15px] mb-0.5"></i>
                    <span className="text-[8px] sm:text-[9px] font-extrabold leading-none mt-0.5 whitespace-nowrap">{dict.navigation.profile || 'Profile'}</span>
                  </div>

                  <span className="absolute bottom-0.5 right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-500 border-2 border-background ring-1 ring-emerald-500/20 z-10" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* 3. Categories Subheader Bar */}
      <div
        className={`hidden lg:block w-full bg-card text-muted-foreground transition-all duration-300 ease-in-out border-b border-border ${
          isScrolled ? 'max-h-0 py-0 border-b-0 opacity-0 overflow-hidden' : 'max-h-[100px] py-1 opacity-100 overflow-visible'
        }`}
        style={{ paddingLeft: 'var(--ag-container-px)', paddingRight: 'var(--ag-container-px)' }}
      >
        <div className="mx-auto w-full max-w-7xl flex items-center justify-between gap-6">
          {/* Left-aligned Menu Trigger */}
          <div className="shrink-0 border-e border-border pe-5 flex items-center">
            <AppMenu dict={dict} align="left" profile={profile} isOpen={isMenuOpen} onOpenChange={setIsMenuOpen} onOpenBecomeMemberModal={() => setIsBecomeMemberOpen(true)}>
              <div className="flex items-center gap-3 text-foreground hover:text-primary p-1.5 -ml-1.5 rounded transition-colors">
                <i className="fa-solid fa-bars text-3xl"></i>
                <span className="font-bold text-[21px] tracking-wide leading-none">{dict.header.menu}</span>
              </div>
            </AppMenu>
          </div>

          {/* Right-aligned container containing all categories with Others at the very last */}
          <div ref={categoriesRef} className="flex-1 flex justify-end items-center gap-6 overflow-visible">
            <nav className="flex items-center gap-5 text-[16px] font-bold tracking-wide whitespace-nowrap">
              {displayCategories.map((category) => {
                  const isActive = pathname === category.href
                  return (
                    <CategoryLink
                      key={category.href || category.name}
                      href={category.href}
                      isActive={isActive}
                      baseClassName="transition-colors border-y-2 border-t-transparent pt-1 pb-1"
                      activeClassName="text-primary border-b-primary font-extrabold"
                      inactiveClassName="text-muted-foreground border-b-transparent hover:text-foreground hover:border-b-primary font-bold"
                    >
                      {category.name}
                    </CategoryLink>
                  )
                })}

              {/* "Others" Dropdown inside the same row, at the very last (on the right) */}
              {dropdownCategories.length > 0 && (
                <div className="relative group">
                  <button className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground font-bold text-[16px] focus:outline-none border-y-2 border-t-transparent border-b-transparent hover:border-b-primary pt-1 pb-1">
                    <span>{dict.header.categories.others}</span>
                    <i className="fa-solid fa-chevron-down text-[11px] ml-1 text-muted-foreground group-hover:text-foreground"></i>
                  </button>
                  <div className={`absolute ${activeLang === 'ar' ? 'left-0' : 'right-0'} mt-3.5 w-48 rounded-md bg-card border border-border p-1.5 shadow-xl invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-all duration-150 z-50`}>
                    {dropdownCategories.map((category) => (
                      <Link
                        key={category.href || category.name}
                        href={category.href}
                        className="block px-3.5 py-2.5 text-sm text-foreground hover:bg-muted hover:text-foreground rounded transition-colors"
                      >
                        {category.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </nav>
          </div>
        </div>
      </div>

      {activeChartData && (
        <ChartBottomSheetContainer 
          activeItem={activeChartData} 
          onClose={() => setActiveChartData(null)} 
          lang={activeLang}
          swipeText="Swipe up for Commodity Details"
          initialTab={activeChartInitialTab}
          initialExpandedPredictId={initialExpandedPredictId}
        />
      )}

      {/* Become Member Modal for Regular Users */}
      <BecomeMemberModal
        isOpen={isBecomeMemberOpen}
        onClose={() => setIsBecomeMemberOpen(false)}
        lang={activeLang}
        userProfile={profile}
        dict={dict}
      />
    </div>
  )
}
