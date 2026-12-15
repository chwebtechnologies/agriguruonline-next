import { getUserFromClientCookie } from '@/lib/membership-status'

let fallbackAccountId: string | null | undefined

export function getAnalyticsAccountId(accountId: unknown) {
  // Only use internal numeric, UUID, or ObjectId account identifiers.
  const id = typeof accountId === 'string' || typeof accountId === 'number' ? String(accountId) : ''
  return /^(?:\d{1,30}|[a-f\d]{24}|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})$/i.test(id) ? id : null
}

export function setAnalyticsSession(userId: string | null | undefined) {
  fallbackAccountId = getUserFromClientCookie() ? undefined : userId
}

export function getAnalyticsIdentity() {
  const user = getUserFromClientCookie()
  if (user) {
    fallbackAccountId = undefined
    return {
      userId: getAnalyticsAccountId(user.id) ?? getAnalyticsAccountId(user._id) ?? getAnalyticsAccountId(user.customer_id),
      authState: 'signed_in',
    } as const
  }
  return {
    userId: fallbackAccountId ?? null,
    authState: fallbackAccountId === undefined ? 'guest' : 'signed_in',
  } as const
}
