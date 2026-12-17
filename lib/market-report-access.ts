import { cache } from 'react'
import { getAssetsUrl } from '@/lib/api-utils'
import { userService } from '@/lib/api/user.service'
import { getActiveMembershipPlanName, isMembershipExpired } from '@/lib/membership-status'
import { getAuthenticatedReport, getMarketReportCatalog } from '@/lib/market-reports'

export const canReadMarketReports = cache(async (token: string) => {
  const [{ userProfile }, plans] = await Promise.all([
    userService.getUserProfile(token, 'en', true),
    userService.getMembershipPlans('en'),
  ])
  if (!userProfile || isMembershipExpired(userProfile)) return false

  const planName = getActiveMembershipPlanName(userProfile).trim().toLowerCase()
  const plan = plans.find((plan) => plan.plan_name.trim().toLowerCase() === planName)
  return plan?.features?.some((feature) =>
    feature.name.trim().toLowerCase() === 'download market reports' && feature.is_enabled === true,
  ) ?? false
})

export async function getMarketReportFile(lang: string, slug: string, token: string) {
  const [catalog, allowed] = await Promise.all([getMarketReportCatalog(lang), canReadMarketReports(token)])
  const entry = catalog?.bySlug.get(slug)
  if (!entry || !allowed) return null

  const report = await getAuthenticatedReport(lang, entry, token)
  if (!report) return null
  const rawUrl = report.pdf_file || report.file_url || report.file
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null

  try {
    const url = new URL(rawUrl.trim().replace(/^\/+/, ''), `${getAssetsUrl()}/`)
    if (!['https:', 'http:'].includes(url.protocol)) return null
    const filename = report.file_name || url.pathname.split('/').pop() || ''
    const hasExtension = /\.[a-z0-9]{1,8}$/i.test(filename)
    const isPdf = !!report.pdf_file || /\.pdf$/i.test(url.pathname) || !hasExtension || /\.pdf$/i.test(filename)
    const extension = filename.match(/\.[a-z0-9]{1,8}$/i)?.[0] || ''
    return { url: url.href, isPdf, extension }
  } catch {
    return null
  }
}
