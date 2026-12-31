import { getDictionary } from '@/app/[lang]/dictionaries'
import { lang } from 'next/root-params'
import { getCategories } from '@/lib/category'
import { getSafeLanguage } from '@/lib/seo'
import { withTimeout } from '@/lib/api-utils'
import { AnalyticsSession } from '@/components/analytics/Analytics'
import { analyticsEnabled } from '@/lib/analytics-consent'
import { getAnalyticsAccountId } from '@/lib/analytics-identity'
import { HeaderGuest } from './HeaderGuest'


interface HeaderProps {
  dict?: any
  activeLang?: string
  categories?: Array<{ name: string; href: string }>
}

async function loadHeaderAuth(activeLang: string) {
  try {
    const cookieStore = await import('next/headers').then((mod) => mod.cookies())
    const hasSession = ['user_info', 'auth_token', '__Secure-uid', 'refresh_token', 'web_refresh_token']
      .some((name) => cookieStore.has(name))

    if (hasSession) {
      const { getClientAuthData } = await import('@/app/actions/authData')
      return await getClientAuthData(activeLang)
    }
  } catch {
    // The header can render for guests during prerendering and session lookup failures.
  }
  return null
}

export default async function Header(props?: HeaderProps) {
  const activeLang = props?.activeLang || getSafeLanguage(await lang())

  let dict = props?.dict
  if (!dict) {
    const rawDict = await getDictionary()
    const defaultNav = {
      login: "Login",
      register: "Register",
      logout: "Log Out",
      dashboard: "Dashboard"
    }
    const defaultHead = {
      announcement: "Download Our Mobile App Now ! Click Here",
      download_app: "Download Application",
      contact_us: "Contact Us",
      search_placeholder: "Search Product",
      home: "Home",
      about_us: "About Us",
      register_here: "Register Here",
      menu: "Menu"
    }
    dict = {
      navigation: {
        ...defaultNav,
        ...rawDict?.navigation
      },
      header: {
        ...defaultHead,
        ...rawDict?.header,
        categories: { ...rawDict?.header?.categories }
      },
      common: rawDict?.common || {}
    }
  }

  const categoriesPromise = props?.categories
    ? Promise.resolve(props.categories)
    : withTimeout(getCategories(activeLang), 2500, []).then((categories) =>
      categories.filter((category) => category.is_active !== false).map((category) => ({
        name: category.name,
        href: `/${activeLang}/category/${category.slug}`,
      }))
    )

  const authState = await loadHeaderAuth(activeLang)

  const profile = authState?.userProfile
  const analytics = analyticsEnabled && (
    <AnalyticsSession userId={authState?.isAuthenticated
      ? (getAnalyticsAccountId(profile?.id) ?? getAnalyticsAccountId(profile?._id) ?? getAnalyticsAccountId(profile?.customer_id))
      : undefined}
    />
  )

  if (authState?.isAuthenticated && authState?.token) {
    const [{ HeaderAuth }, categories] = await Promise.all([import('./HeaderAuth'), categoriesPromise])
    return (
      <>
        {analytics}
        <HeaderAuth
          key={`${activeLang}:${profile?.id ?? authState.token}`}
          token={authState.token as string}
          dict={dict}
          activeLang={activeLang}
          categories={categories}
          profile={profile}
          alerts={authState.alertsData}
          notifications={authState.notificationsData}
          aiPredicts={authState.aiPredictsData}
        />
      </>
    );
  }

  return (
    <>
      {analytics}
      <HeaderGuest
        dict={dict}
        activeLang={activeLang}
        pendingCategories={categoriesPromise}
      />
    </>
  )
}
