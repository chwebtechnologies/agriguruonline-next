"use server";

import { cookies } from "next/headers";
import { getSafeLang, getTradingApiUrl } from "@/lib/api-utils";
import { tradingService } from "@/lib/api";
import { encryptData } from "@/lib/crypto-utils";
import { getUserProfile } from "@/lib/user-data";
import { getValidAuthToken } from "@/lib/auth-token";
import { revalidateWatchlist } from "@/lib/revalidate-watchlist";
import { customFetch } from "@/lib/api/fetcher";
export interface ServerActionResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  response_indication?: string;
  is_free_trial_applicable?: boolean;
}

/**
 * Fetch shipping containers for a product on server side
 */
export async function getShippingContainersAction(
  productId: string,
  lang: string = "en"
): Promise<ServerActionResponse> {
  try {
    if (!productId) return { success: false, data: [] };
    const safeLang = getSafeLang(lang);
    const containers = await tradingService.getProductShippingContainers(productId, safeLang);
    return { success: true, data: containers };
  } catch (err: any) {
    console.error("getShippingContainersAction error:", err);
    return { success: false, error: err.message, data: [] };
  }
}

/**
 * Fetch detailed product info on server side
 */
export async function getProductDetailsAction(
  productId: string,
  lang: string = "en"
): Promise<ServerActionResponse> {
  try {
    if (!productId) return { success: false, data: null };
    const safeLang = getSafeLang(lang);
    const product = await tradingService.getProduct(productId, safeLang);
    if (product) {
      return { success: true, data: product };
    }
    return { success: false, data: null };
  } catch (err: any) {
    console.error("getProductDetailsAction error:", err);
    return { success: false, error: err.message, data: null };
  }
}

/**
 * Fetch loading ports on server side
 */
export async function getLoadingPortsAction(
  productId: string,
  shipBy: string,
  term: string,
  lang: string = "en"
): Promise<ServerActionResponse> {
  try {
    if (!productId || !shipBy || !term) return { success: false, data: [] };
    const safeLang = getSafeLang(lang);
    const ports = await tradingService.getProductLoadingPorts(productId, shipBy, term, safeLang);
    return { success: true, data: ports };
  } catch (err: any) {
    console.error("getLoadingPortsAction error:", err);
    return { success: false, error: err.message, data: [] };
  }
}

/**
 * Fetch destination ports on server side
 */
export async function getDestinationPortsAction(
  productId: string,
  shipBy: string,
  pol: string,
  lang: string = "en"
): Promise<ServerActionResponse> {
  try {
    if (!productId || !shipBy || !pol) return { success: false, data: [] };
    const safeLang = getSafeLang(lang);
    const ports = await tradingService.getProductDestinationPorts(productId, shipBy, pol, safeLang);
    return { success: true, data: ports };
  } catch (err: any) {
    console.error("getDestinationPortsAction error:", err);
    return { success: false, error: err.message, data: [] };
  }
}

/**
 * Fetch all active products on server side (for dropdowns)
 */
export async function getAllProductsAction(
  lang: string = "en"
): Promise<ServerActionResponse> {
  try {
    const safeLang = getSafeLang(lang);
    const rawProducts = await tradingService.getAllProducts(safeLang);
    const products = (rawProducts || []).map((p: any) => ({
      id: p.id || '',
      name: p.name || '',
      category: p.category ? { id: p.category.id || '', name: p.category.name || '' } : { id: '', name: '' },
      country: p.country ? { id: p.country.id || '', name: p.country.name || '', flag: p.country.flag || '', iso2: p.country.iso2 || '' } : { id: '', name: '', flag: '', iso2: '' },
      chart_status: p.chart_status
    }));
    return { success: true, data: products };
  } catch (err: any) {
    console.error("getAllProductsAction error:", err);
    return { success: false, error: err.message, data: [] };
  }
}

/**
 * Fetch shipping terms on server side
 */
export async function getShippingTermsAction(
  lang: string = "en"
): Promise<ServerActionResponse> {
  try {
    const safeLang = getSafeLang(lang);
    const rawTerms = await tradingService.getShippingTerms(safeLang);
    const terms = Array.isArray(rawTerms) ? rawTerms : ((rawTerms as any)?.data?.shipping_term || []);
    return { success: true, data: terms.map((t: any) => ({ id: t.id || '', title: t.title || t.name || '' })) };
  } catch (err: any) {
    console.error("getShippingTermsAction error:", err);
    return { success: false, error: err.message, data: [] };
  }
}

import { refreshTokensAction } from "@/app/actions/auth";

/**
 * Add favorite product on server side
 */
export async function addFavoriteProductAction(
  payload: any,
  lang: string = "en"
): Promise<ServerActionResponse> {
  try {
    const token = await getValidAuthToken();
    const safeLang = getSafeLang(lang);

    let result = await tradingService.addFavoriteProduct(payload, token || undefined, safeLang);
    if (!result.success && result.error && /unauthori/i.test(result.error)) {
      const refreshRes = await refreshTokensAction();
      const retryToken = refreshRes.success ? refreshRes.access_token : undefined;
      result = await tradingService.addFavoriteProduct(payload, retryToken, safeLang);
    }
    if (result.success) revalidateWatchlist(safeLang, "product-charts");
    return result;
  } catch (err: any) {
    console.error("addFavoriteProductAction error:", err);
    return { success: false, error: err.message };
  }
}

/**
 * Delete favorite product on server side
 */
export async function deleteFavoriteProductAction(
  id: number | string,
  lang: string = "en"
): Promise<ServerActionResponse> {
  try {
    const token = await getValidAuthToken();
    const safeLang = getSafeLang(lang);

    let result = await tradingService.deleteFavoriteProduct(id, token || undefined, safeLang);
    if (!result.success && result.error && /unauthori/i.test(result.error)) {
      const refreshRes = await refreshTokensAction();
      const retryToken = refreshRes.success ? refreshRes.access_token : undefined;
      result = await tradingService.deleteFavoriteProduct(id, retryToken, safeLang);
    }
    if (result.success) revalidateWatchlist(safeLang, "product-charts");
    return result;
  } catch (err: any) {
    console.error("deleteFavoriteProductAction error:", err);
    return { success: false, error: err.message };
  }
}

/**
 * Fetch favorite products on server side
 */
export async function getFavoriteProductsAction(
  lang: string = "en"
): Promise<ServerActionResponse> {
  try {
    const token = await getValidAuthToken();
    const safeLang = getSafeLang(lang);

    const rawFavs = await tradingService.getFavoriteProducts(token || '', safeLang);
    return { success: true, data: rawFavs };
  } catch (err: any) {
    console.error("getFavoriteProductsAction error:", err);
    return { success: false, error: err.message, data: [] };
  }
}

/**
 * Fetch price history on server side
 */
export async function getPriceHistoryAction(
  id: string | number,
  lang: string = "en",
  type: string = "product"
): Promise<ServerActionResponse> {
  try {
    if (!id) return { success: false, data: null };
    const token = await getValidAuthToken();
    const safeLang = getSafeLang(lang);

    const isFreight = type === "freight" || String(type).toLowerCase().includes("freight");
    let res = isFreight
      ? await tradingService.getFreightPriceHistory(id, token || undefined, safeLang)
      : await tradingService.getPriceHistory(id, token || undefined, safeLang);

    // Fallback if initial fetch failed
    if (!res?.success || !res?.data) {
      if (isFreight) {
        const altRes = await tradingService.getPriceHistory(id, token || undefined, safeLang);
        if (altRes?.success && altRes?.data) res = altRes;
      } else {
        const altRes = await tradingService.getFreightPriceHistory(id, token || undefined, safeLang);
        if (altRes?.success && altRes?.data) res = altRes;
      }
    }
    
    if (res.success && res.data) {
      const rawList = res.data?.price_history || res.data?.history || res.data?.freight_history || (Array.isArray(res.data) ? res.data : []);
      if (Array.isArray(rawList) && rawList.length > 0) {
        // Data Minimization: only keep required fields
        const filteredHistory = rawList.map((item: any) => ({
          date: item.date || item.created_at || item.updated_at,
          price: Number(item.price ?? item.freight ?? item.freight_pmt ?? item.freightPMT ?? 0),
          product_comment: item.product_comment || item.product_remarks || item.productComment || (!isFreight ? (item.comment || item.remarks) : undefined) || undefined,
          freight_comment: item.freight_comment || item.freight_remarks || item.freightComment || (isFreight ? (item.comment || item.remarks) : undefined) || undefined,
          comment: item.comment || item.remarks || item.note || undefined,
          remarks: item.remarks || undefined,
        }));

        const encryptedData = encryptData(filteredHistory);
        return { success: true, data: { ...res.data, price_history: encryptedData, is_encrypted: true } };
      }
    }

    return res;
  } catch (err: any) {
    console.error("getPriceHistoryAction error:", err);
    return { success: false, error: err.message, data: null };
  }
}

/**
 * Save price alert on server side
 */
export async function savePriceAlertAction(
  payload: any,
  lang: string = "en"
): Promise<ServerActionResponse> {
  try {
    const token = await getValidAuthToken();
    if (!token) return { success: false, error: "Not authenticated" };

    const safeLang = getSafeLang(lang);
    const result = await tradingService.savePriceAlert(payload, token, safeLang);

    if (!result.success) {
      try {
        const profileResult = await getUserProfile(token, safeLang);
        const profile = profileResult?.userProfile;
        const isTrialApplicable = profile ? (profile.is_free_trial_applicable !== false && !profile.membership?.plan_name) : true;
        return {
          ...result,
          is_free_trial_applicable: isTrialApplicable,
          data: profile || result.data
        };
      } catch {
        // Fallback
      }
    }

    return result;
  } catch (err: any) {
    console.error("savePriceAlertAction error:", err);
    return { success: false, error: err.message };
  }
}

/**
 * Update price alert on server side
 */
export async function updatePriceAlertAction(
  id: string | number,
  payload: any,
  lang: string = "en"
): Promise<ServerActionResponse> {
  try {
    const token = await getValidAuthToken();
    if (!token) return { success: false, error: "Not authenticated" };

    const safeLang = getSafeLang(lang);
    const result = await tradingService.updatePriceAlert(id, payload, token, safeLang);

    if (!result.success) {
      try {
        const profileResult = await getUserProfile(token, safeLang);
        const profile = profileResult?.userProfile;
        const isTrialApplicable = profile ? (profile.is_free_trial_applicable !== false && !profile.membership?.plan_name) : true;
        return {
          ...result,
          is_free_trial_applicable: isTrialApplicable,
          data: profile || result.data
        };
      } catch {
        // Fallback
      }
    }

    return result;
  } catch (err: any) {
    console.error("updatePriceAlertAction error:", err);
    return { success: false, error: err.message };
  }
}

/**
 * Fetch user alert setups on server side
 */
export async function getAlertSetupsAction(
  lang: string = "en"
): Promise<ServerActionResponse> {
  try {
    const token = await getValidAuthToken();
    if (!token) return { success: false, error: "Not authenticated", data: [] };

    const safeLang = getSafeLang(lang);
    const { userService } = await import("@/lib/api/user.service");
    const alerts = await userService.getUserAlerts(token, safeLang);
    return { success: true, data: Array.isArray(alerts) ? alerts : [] };
  } catch (err: any) {
    console.error("getAlertSetupsAction error:", err);
    return { success: false, error: err.message, data: [] };
  }
}

/**
 * Fetch user AI predictions on server side
 */
export async function getAiPredictsAction(
  lang: string = "en"
): Promise<ServerActionResponse> {
  try {
    const token = await getValidAuthToken();
    if (!token) return { success: false, error: "Not authenticated", data: [] };

    const safeLang = getSafeLang(lang);
    const { userService } = await import("@/lib/api/user.service");
    const predicts = await userService.getUserAiPredicts(token, safeLang);
    return { success: true, data: Array.isArray(predicts) ? predicts : [] };
  } catch (err: any) {
    console.error("getAiPredictsAction error:", err);
    return { success: false, error: err.message, data: [] };
  }
}

/**
 * Fetch price analysis details on server side
 */
export async function getPriceAnalysisDetailsAction(
  type: string,
  id: string | number,
  lang: string = "en"
): Promise<ServerActionResponse> {
  try {
    const token = await getValidAuthToken();
    if (!token) return { success: false, error: "Not authenticated", data: null };

    const safeLang = getSafeLang(lang);
    const safeType = String(type || 'product').toLowerCase().includes('freight') ? 'freight' : 'product';
    const { getTradingApiUrl } = await import("@/lib/api-utils");
    const { customFetchJSON } = await import("@/lib/api/fetcher");
    const url = `${getTradingApiUrl()}/price-analysis/details/${safeType}/${id}?lang_code=${safeLang}&source=web`;
    
    const json: any = await customFetchJSON(url, {
      token,
      timeout: 15000,
      headers: {
        "Content-Type": "application/json",
      },
    });

    if (!json) {
      return { success: false, error: "Failed to fetch details or server timeout", data: null };
    }

    return { success: true, data: json.data || json };
  } catch (err: any) {
    console.error("getPriceAnalysisDetailsAction error:", err);
    return { success: false, error: err.message, data: null };
  }
}

/**
 * Fetch dashboard stats and metrics on server side
 */
export async function getDashboardStatsAction(
  lang: string = "en"
): Promise<ServerActionResponse> {
  try {
    const token = await getValidAuthToken();
    if (!token) return { success: false, error: "Unauthorized" };

    const safeLang = getSafeLang(lang);
    const { tradingService } = await import("@/lib/api/trading.service");
    let stats = await tradingService.getDashboardStats(token, safeLang);

    const hasCounts =
      stats &&
      Object.entries(stats).some(
        ([k, v]) => !k.includes("limit") && typeof v === "number" && v > 0
      );

    if (!hasCounts) {
      const { userService } = await import("@/lib/api/user.service");
      const [buyerInq, sellerInq, freightInq, favProducts, favPorts, alerts] =
        await Promise.all([
          tradingService
            .getInquiryList("/trading-inquiry/for-user?type=BUYER", token, safeLang)
            .catch(() => []),
          tradingService
            .getInquiryList("/trading-inquiry/for-user?type=SELLER", token, safeLang)
            .catch(() => []),
          tradingService
            .getInquiryList("/freight-inquiry/for-user", token, safeLang)
            .catch(() => []),
          tradingService.getFavoriteProducts(token, safeLang).catch(() => []),
          tradingService.getFavoritePorts(token, safeLang).catch(() => []),
          userService.getUserAlerts(token, safeLang).catch(() => []),
        ]);

      const productInquiriesCount = (buyerInq?.length || 0) + (sellerInq?.length || 0);
      const freightInquiriesCount = freightInq?.length || 0;
      const favProductsCount = favProducts?.length || 0;
      const favPortsCount = favPorts?.length || 0;
      const alertsCount = alerts?.length || 0;

      stats = {
        ...(stats || {}),
        trading_inquiries_count: stats?.trading_inquiries_count || productInquiriesCount,
        freight_inquiries_count: stats?.freight_inquiries_count || freightInquiriesCount,
        favourite_product_count: stats?.favourite_product_count || favProductsCount,
        favourite_product_count_limit: stats?.favourite_product_count_limit || 10,
        favourite_port_count: stats?.favourite_port_count || favPortsCount,
        favourite_port_count_limit: stats?.favourite_port_count_limit || 10,
        alert_count: stats?.alert_count || alertsCount,
        ai_analysis_count: stats?.ai_analysis_count || 0,
        markter_report_count: stats?.markter_report_count || 0,
        instruction_count: stats?.instruction_count || 0,
        smart_doc_count: stats?.smart_doc_count || 0,
      };
    }

    return { success: true, data: stats };
  } catch (error: any) {
    console.error("getDashboardStatsAction error:", error);
    return { success: false, error: error?.message || "Failed to fetch stats" };
  }
}

/**
 * Check Price Alert feature limit status before allowing user to create alert
 * Endpoint: /price-alert/feature-limit/{type}?lang_code=${safeLang}&source=web
 */
export async function checkPriceAlertLimitAction(type: 'product' | 'freight' = 'product', lang: string = 'en') {
  try {
    const safeLang = getSafeLang(lang);
    const token = await getValidAuthToken();

    if (!token) {
      return {
        success: false,
        isUnauthorized: true,
        message: "Please log in to set price alerts.",
        data: {
          can_create: false,
          response_indication: "LOGIN_REQUIRED"
        }
      };
    }

    let isKycVerified = false;
    let userType: any = null;

    try {
      const profileResult = await getUserProfile(token, safeLang);
      const profile = profileResult?.userProfile;
      if (profile) {
        isKycVerified = Boolean(profile.is_kyc_verified);
        userType = profile.user_type;
      }
    } catch (e) {
      console.error("Error retrieving user profile in checkPriceAlertLimitAction:", e);
    }

    if (!userType) {
      const cookieStore = await cookies();
      const userInfoCookie = cookieStore.get("user_info")?.value;
      if (userInfoCookie) {
        try {
          const u = JSON.parse(decodeURIComponent(userInfoCookie));
          if (u?.is_kyc_verified !== undefined) {
            isKycVerified = Boolean(u.is_kyc_verified);
          }
          if (u?.user_type) {
            userType = u.user_type;
          }
        } catch {}
      }
    }

    const tradingApiUrl = getTradingApiUrl();
    const endpointType = String(type).toLowerCase();
    const url = `${tradingApiUrl}/price-alert/feature-limit/${endpointType}?lang_code=${safeLang}&source=web`;

    const res = await customFetch(url, {
      method: "GET",
      token: token || undefined,
      timeout: 15000,
      headers: {
        'Content-Type': 'application/json',
      },
      cache: 'no-store'
    });

    const data = await res.json().catch(() => null);

    if (res.status === 401 || data?.message === 'Unauthorized' || data?.isUnauthorized) {
      return {
        success: false,
        isUnauthorized: true,
        message: "Please log in to set price alerts.",
        data: {
          can_create: false,
          response_indication: "LOGIN_REQUIRED"
        }
      };
    }

    if (data) {
      const canCreate = data?.data?.can_create ?? data?.can_create;
      const indication = data?.data?.response_indication || data?.response_indication;
      const isPermitted = canCreate === true || canCreate === 1;
      return {
        ...data,
        can_create: isPermitted,
        response_indication: indication,
        message: !isPermitted
          ? (data.message || 'You have reached your feature limit for Price Alerts on your current plan. Please upgrade your membership plan to continue.')
          : data.message,
        is_kyc_verified: isKycVerified,
        user_type: userType
      };
    }

    return {
      success: false,
      message: "Failed to check price alert limit",
      data: { can_create: false }
    };
  } catch (error: any) {
    console.error("Error checking price alert limit:", error);
    return {
      success: false,
      message: error?.message || "Failed to check price alert limit",
      data: { can_create: false }
    };
  }
}

/**
 * Check AI Price Analysis feature limit status before allowing user to run AI Predict
 * Endpoint: /price-analysis/feature-limit/{TYPE}?lang_code=${safeLang}&source=web
 */
export async function checkPriceAnalysisLimitAction(type: 'PRODUCT' | 'FREIGHT' = 'PRODUCT', lang: string = 'en') {
  try {
    const safeLang = getSafeLang(lang);
    const token = await getValidAuthToken();

    if (!token) {
      return {
        success: false,
        isUnauthorized: true,
        message: "Please log in or start a free trial to use AI Price Analysis.",
        data: {
          can_create: false,
          response_indication: "LOGIN_REQUIRED"
        }
      };
    }

    let isKycVerified = false;
    let userType: any = null;

    try {
      const profileResult = await getUserProfile(token, safeLang);
      const profile = profileResult?.userProfile;
      if (profile) {
        isKycVerified = Boolean(profile.is_kyc_verified);
        userType = profile.user_type;
      }
    } catch (e) {
      console.error("Error retrieving user profile in checkPriceAnalysisLimitAction:", e);
    }

    if (!userType) {
      const cookieStore = await cookies();
      const userInfoCookie = cookieStore.get("user_info")?.value;
      if (userInfoCookie) {
        try {
          const u = JSON.parse(decodeURIComponent(userInfoCookie));
          if (u?.is_kyc_verified !== undefined) {
            isKycVerified = Boolean(u.is_kyc_verified);
          }
          if (u?.user_type) {
            userType = u.user_type;
          }
        } catch {}
      }
    }

    const tradingApiUrl = getTradingApiUrl();
    const endpointType = String(type).toUpperCase();
    const url = `${tradingApiUrl}/price-analysis/feature-limit/${endpointType}?lang_code=${safeLang}&source=web`;

    const res = await customFetch(url, {
      method: "GET",
      token: token || undefined,
      timeout: 15000,
      headers: {
        'Content-Type': 'application/json',
      },
      cache: 'no-store'
    });

    const data = await res.json().catch(() => null);

    if (res.status === 401 || data?.message === 'Unauthorized' || data?.isUnauthorized) {
      return {
        success: false,
        isUnauthorized: true,
        message: "Please log in or start a free trial to use AI Price Analysis.",
        data: {
          can_create: false,
          response_indication: "LOGIN_REQUIRED"
        }
      };
    }

    if (data) {
      const canCreate = data?.data?.can_create ?? data?.can_create;
      const indication = data?.data?.response_indication || data?.response_indication;
      const isPermitted = canCreate === true || canCreate === 1;
      return {
        ...data,
        can_create: isPermitted,
        response_indication: indication,
        message: !isPermitted
          ? (data.message || 'You have reached your feature limit for AI Predictions on your current plan. Please upgrade your membership plan to continue.')
          : data.message,
        is_kyc_verified: isKycVerified,
        user_type: userType
      };
    }

    return {
      success: false,
      message: "Failed to check AI price analysis limit",
      data: { can_create: false }
    };
  } catch (error: any) {
    console.error("Error checking AI price analysis limit:", error);
    return {
      success: false,
      message: error?.message || "Failed to check AI price analysis limit",
      data: { can_create: false }
    };
  }
}


