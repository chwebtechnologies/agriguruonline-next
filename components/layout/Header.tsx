import { getDictionary } from '@/app/[lang]/dictionaries'
import { lang } from 'next/root-params'
import { getCategories } from '@/lib/category'
import { tradingService } from '@/lib/api'
import { SearchProduct } from '@/types/search'
import { getSafeLanguage } from '@/lib/seo'
import { withTimeout } from '@/lib/api-utils'
import { AnalyticsSession } from '@/components/analytics/Analytics'
import { analyticsEnabled } from '@/lib/analytics-consent'
import { getAnalyticsAccountId } from '@/lib/analytics-identity'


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
    : withTimeout(getCategories(activeLang), 1200, []).then((categories) =>
      categories.filter((category) => category.is_active !== false).map((category) => ({
        name: category.name,
        href: `/${activeLang}/category/${category.slug}`,
      }))
    )

  const authStatePromise = loadHeaderAuth(activeLang)

  // Fetch initial search products for SearchModal and HeaderSearch
  let initialSearchProducts: SearchProduct[] = []
  try {
    const getCachedProducts = (await import('next/cache')).unstable_cache(
      async () => tradingService.searchProducts({ isActive: true, lang: activeLang, limit: 50 }),
      ['header-search-products', activeLang],
      { revalidate: 3600 }
    );
    const searchRes = await withTimeout(getCachedProducts(), 1200, null);
    let productsArray: SearchProduct[] = []
    if (searchRes?.data?.products && Array.isArray(searchRes.data.products)) {
      productsArray = searchRes.data.products
    } else if (searchRes?.data && Array.isArray(searchRes.data)) {
      productsArray = searchRes.data
    } else if (Array.isArray(searchRes)) {
      productsArray = searchRes
    }
    const activeProducts = productsArray.filter((p: any) => p.is_active !== false)
    
    // Select only the items needed by the frontend search menus (max 12 total)
    const freq = activeProducts.filter((p: any) => p.frequently_search).slice(0, 4)
    const freqIds = new Set(freq.map((p: any) => p.id))
    const marketed = activeProducts.filter((p: any) => p.is_marketed && !freqIds.has(p.id)).slice(0, 4)
    const marketedIds = new Set(marketed.map((p: any) => p.id))
    const best = activeProducts.filter((p: any) => p.best_seller && !freqIds.has(p.id) && !marketedIds.has(p.id)).slice(0, 4)
    
    const selectedProducts = [...freq, ...marketed, ...best]

    initialSearchProducts = selectedProducts.map((p: any) => {
      const mapped: any = {
        id: p.id,
        name: p.name,
      }
      if (p.slug) mapped.slug = p.slug;
      if (p.product_code) mapped.product_code = p.product_code;
      if (p.image) mapped.image = p.image;
      if (p.thumbnail) mapped.thumbnail = p.thumbnail;
      if (p.frequently_search) mapped.frequently_search = true;
      if (p.is_marketed) mapped.is_marketed = true;
      if (p.best_seller) mapped.best_seller = true;
      if (p.country?.name) {
        mapped.country = { name: p.country.name };
        if (p.country.flag) mapped.country.flag = p.country.flag;
      }
      if (p.category?.name) mapped.category = { name: p.category.name };
      
      return mapped;
    })
  } catch (error) {
    console.error('Error fetching initial search products:', error)
  }

  const [categories, authState] = await Promise.all([categoriesPromise, authStatePromise])

  const profile = authState?.userProfile
  const analytics = analyticsEnabled && (
    <AnalyticsSession userId={authState?.isAuthenticated
      ? (getAnalyticsAccountId(profile?.id) ?? getAnalyticsAccountId(profile?._id) ?? getAnalyticsAccountId(profile?.customer_id))
      : undefined}
    />
  )

  if (authState?.isAuthenticated && authState?.token) {
    const HeaderAuth = (await import('./HeaderAuth')).HeaderAuth;
    return (
      <>
        {analytics}
        <HeaderAuth
          token={authState.token as string}
          dict={dict}
          activeLang={activeLang}
          categories={categories}
          profile={profile}
          alerts={authState.alertsData}
          notifications={authState.notificationsData}
          aiPredicts={authState.aiPredictsData}
          initialSearchProducts={initialSearchProducts}
        />
      </>
    );
  }

  const HeaderGuest = (await import('./HeaderGuest')).HeaderGuest;
  return (
    <>
      {analytics}
      <HeaderGuest
        dict={dict}
        activeLang={activeLang}
        categories={categories}
        initialSearchProducts={initialSearchProducts}
      />
    </>
  )
}
