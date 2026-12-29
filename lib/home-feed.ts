import { cmsService, EDITORIAL_PAGE_SIZE, MARKET_UPDATES_PAGE_SIZE } from '@/lib/api/cms.service'
import { tradingService } from '@/lib/api/trading.service'
import { getNormalizedUserType, withTimeout } from '@/lib/api-utils'
import { getValidAuthToken } from '@/lib/auth-token'
import { getActiveMembershipPlanName, isUserMember } from '@/lib/membership-status'
import { getTextExcerpt } from '@/lib/seo'
import { getUserProfile } from '@/lib/user-data'

function loadSection<T>(request: Promise<T>) {
  return withTimeout(request.catch(() => null), 8000, null)
}

export function getHomeFeed(lang: string) {
  // Share the cached first page with the editorial listings.
  const editorialPage = { lang, page: 1, limit: EDITORIAL_PAGE_SIZE }

  return {
    articles: loadSection(cmsService.getLatestNews(editorialPage)).then((result) =>
      (result?.data?.news ?? []).slice(0, 8).map((article) => {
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
    events: loadSection(cmsService.getLatestEvents(editorialPage)).then((result) => (result?.data?.events ?? []).slice(0, 8)),
    products: loadSection(tradingService.getMarketedProducts(lang, 1, 8)).then((result) => result?.products ?? []),
    mediaVideos: loadSection(cmsService.getMediaVideos({ lang, page: 1, limit: 8 })).then((result) => result?.data?.media_videos ?? []),
    marketUpdates: loadSection(cmsService.getMarketUpdates(lang, 1, MARKET_UPDATES_PAGE_SIZE)).then((result) => (result?.data?.flyers ?? []).slice(0, 8)),
    participationCategories: loadSection(cmsService.getParticipationCategories(lang, 1, 8)).then((result) => result?.data?.categories ?? []),
    associatePartners: loadSection(cmsService.getAssociatePartners(1, 15)).then((result) => result?.data?.logo ?? []),
    buyerOffers: loadSection(tradingService.getLatestTradingInquiries({ type: 'SELLER', page: 1, limit: 8, lang })),
    sellerInquiries: loadSection(tradingService.getLatestTradingInquiries({ type: 'BUYER', page: 1, limit: 8, lang })),
    viewer: getHomeFeedViewer(lang),
  }
}

async function getHomeFeedViewer(lang: string) {
  const guest = { userType: null, isLoggedIn: false, isMember: false }
  const token = await getValidAuthToken()
  if (!token) return guest

  const { userProfile } = await getUserProfile(token, lang)
  if (!userProfile) return guest

  const type = getNormalizedUserType(userProfile.user_type).trim()
  const role = getNormalizedUserType(userProfile.role).trim()
  const userType = [type, role].find((value) => value === 'buyer' || value === 'seller')
    ?? (type || role || null)
  const planName = getActiveMembershipPlanName(userProfile).toLowerCase()
  const isNonMemberPlan = /^(guest|regular|free|none|null|undefined)$/.test(planName)

  return { userType, isLoggedIn: true, isMember: !isNonMemberPlan && isUserMember(userProfile) }
}
