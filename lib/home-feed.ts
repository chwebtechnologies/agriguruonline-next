import { cookies } from 'next/headers'
import { cmsService } from '@/lib/api/cms.service'
import { tradingService } from '@/lib/api/trading.service'
import { withTimeout } from '@/lib/api-utils'
import { getValidAuthToken } from '@/lib/auth-token'
import { isUserMember } from '@/lib/membership-status'
import { getTextExcerpt } from '@/lib/seo'
import { getUserProfile } from '@/lib/user-data'

function loadSection<T>(request: Promise<T>) {
  return withTimeout(request.catch(() => null), 8000, null)
}

export function getHomeFeed(lang: string) {
  return {
    articles: loadSection(cmsService.getLatestNews({ lang, page: 1, limit: 12 })).then((result) =>
      (result?.data?.news ?? []).map((article) => {
        const translation = article.translations?.find((entry) => entry.lang_code === lang)
        return {
          id: article.id,
          slug: article.slug,
          thumbnail: article.thumbnail,
          posting_date: article.posting_date,
          title: translation?.title || article.title,
          description: getTextExcerpt(translation?.description || article.description || '', 150),
        }
      }),
    ),
    events: loadSection(cmsService.getLatestEvents({ lang, page: 1, limit: 12 })).then((result) => result?.data?.events ?? []),
    products: loadSection(tradingService.getMarketedProducts(lang, 1, 12)).then((result) => result?.products ?? []),
    mediaVideos: loadSection(cmsService.getMediaVideos({ lang, page: 1, limit: 10 })).then((result) => result?.data?.media_videos ?? []),
    marketUpdates: loadSection(cmsService.getMarketUpdates(lang, 1, 12)).then((result) => result?.data?.flyers ?? []),
    participationCategories: loadSection(cmsService.getParticipationCategories(lang, 1, 12)).then((result) => result?.data?.categories ?? []),
    associatePartners: loadSection(cmsService.getAssociatePartners(1, 25)).then((result) => result?.data?.logo ?? []),
    buyerOffers: loadSection(tradingService.getLatestTradingInquiries({ type: 'SELLER', page: 1, limit: 12, lang })),
    sellerInquiries: loadSection(tradingService.getLatestTradingInquiries({ type: 'BUYER', page: 1, limit: 12, lang })),
    viewer: getHomeFeedViewer(lang),
  }
}

async function getHomeFeedViewer(activeLang: string) {
  // Resolve user authentication, membership & role securely
  let userType: string | null = null;
  let isLoggedIn = false;
  let isMember = false;

  try {
    const cookieStore = await cookies();
    const token = await getValidAuthToken();
    if (token) {
      const userResult = await withTimeout(getUserProfile(token, activeLang), 2000, { userProfile: null, shouldLogout: false });
      if (userResult.userProfile) {
        isLoggedIn = true;
        const u = userResult.userProfile;
        const rawUserType = typeof u.user_type === 'object' && u.user_type !== null ? (u.user_type.name || u.user_type.title) : u.user_type;
        const rawRole = typeof u.role === 'object' && u.role !== null ? u.role.name : u.role;
        const normUT = String(rawUserType || '').toLowerCase();
        const normR = String(rawRole || '').toLowerCase();
        if (normUT === 'buyer' || normR === 'buyer') userType = 'buyer';
        else if (normUT === 'seller' || normR === 'seller') userType = 'seller';
        else userType = normUT || normR || null;

        // Check membership:
        if (isUserMember(u)) {
          isMember = true;
        } else {
          const planName = String(u.membership?.plan_name || '').toLowerCase();
          const isRegularUser = normUT === 'regular' || normR === 'regular' || planName === 'regular' || planName === 'guest';
          if ((userType === 'buyer' || userType === 'seller') && !isRegularUser) {
            isMember = true;
          }
        }
      }
    }
    if (!userType) {
      const userInfoCookie = cookieStore.get('user_info')?.value;
      if (userInfoCookie) {
        const u = JSON.parse(decodeURIComponent(userInfoCookie));
        isLoggedIn = true;
        const rawType = String(u.user_type || u.role || '').toLowerCase();
        if (rawType.includes('buyer')) userType = 'buyer';
        else if (rawType.includes('seller')) userType = 'seller';

        if (isUserMember(u)) {
          isMember = true;
        } else {
          const planName = String(u.membership?.plan_name || '').toLowerCase();
          const isRegularUser = rawType.includes('regular') || planName === 'regular' || planName === 'guest';
          if ((userType === 'buyer' || userType === 'seller') && !isRegularUser) {
            isMember = true;
          }
        }
      }
    }
  } catch {}

  return { userType, isLoggedIn, isMember };
}
