import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { executeRefreshToken } from '@/lib/auth-token';
import { getCanonicalPublicSlug, SUPPORTED_LANGUAGES } from '@/lib/seo-policy';
import { parseJwtPayload, sessionCookieNames } from '@/lib/auth-cookie';
import { LEGACY_PRODUCT_SLUGS } from '@/lib/product-slug-utils';

const locales: readonly string[] = SUPPORTED_LANGUAGES;
const defaultLocale = 'en';

// Basic in-memory rate limiter for Edge Runtime
// Note: This is per-isolate. For a distributed edge, use Redis/Upstash.
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

function rateLimit(ip: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const record = rateLimitMap.get(ip);
  if (!record || now > record.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + windowMs });
    return true;
  }
  if (record.count >= limit) {
    return false;
  }
  record.count += 1;
  return true;
}

function getLocale(request: NextRequest): string {
  const acceptLanguage = request.headers.get('accept-language');
  if (!acceptLanguage) return defaultLocale;

  const parsedLanguages = acceptLanguage
    .split(',')
    .map((langStr) => {
      const parts = langStr.split(';');
      const code = parts[0].trim().split('-')[0].toLowerCase();
      let quality = 1.0;
      if (parts[1]) {
        const qParts = parts[1].split('=');
        if (qParts[0].trim() === 'q' && qParts[1]) {
          const parsedQuality = Number(qParts[1]);
          quality = parsedQuality >= 0 && parsedQuality <= 1 ? parsedQuality : 0;
        }
      }
      return { code, quality };
    })
    .sort((a, b) => b.quality - a.quality);

  for (const lang of parsedLanguages) {
    if (lang.quality > 0 && locales.includes(lang.code)) {
      return lang.code;
    }
  }

  return defaultLocale;
}

function isSecureRequest(req: NextRequest): boolean {
  const proto = req.headers.get('x-forwarded-proto') || req.nextUrl.protocol.replace(':', '');
  if (proto === 'https') return true;
  if (proto === 'http') return false;

  const referer = req.headers.get('referer');
  if (referer?.startsWith('https://')) return true;
  if (referer?.startsWith('http://')) return false;

  const host = req.headers.get('host') || req.nextUrl.host;
  if (
    host.includes('localhost') ||
    host.includes('127.0.0.1') ||
    host.startsWith('192.168.') ||
    host.startsWith('10.') ||
    host.startsWith('172.')
  ) {
    return false;
  }

  return process.env.NODE_ENV === 'production';
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const ip = request.headers.get('x-forwarded-for') || 'unknown';

  // Pass current pathname to downstream server components
  request.headers.set('x-pathname', pathname);

  // 1. Basic Rate Limiting for API routes
  if (pathname.startsWith('/api/')) {
    // Limit to 60 requests per minute per IP
    const isAllowed = rateLimit(ip, 60, 60 * 1000);
    if (!isAllowed) {
      return new NextResponse('Too Many Requests', { status: 429 });
    }
  }

  // Detect Server Actions or Flight RPC requests
  const isServerAction =
    request.headers.has('next-action') ||
    (request.method === 'POST' && request.headers.get('accept')?.includes('text/x-component'));

  // 2. Auth Guards - Support both auth_token and __Secure-uid cookies
  const rawToken =
    request.cookies.get('auth_token')?.value ||
    request.cookies.get('__Secure-uid')?.value;
  const token = rawToken?.trim();
  const payload = parseJwtPayload(token);
  const expiresAt = payload?.exp ? payload.exp * 1000 : undefined;
  const refreshToken =
    request.cookies.get('refresh_token')?.value ||
    request.cookies.get('web_refresh_token')?.value;
  let isTokenValid = Boolean(payload && (expiresAt === undefined || Date.now() < expiresAt));
  let newAuthToken: string | undefined;
  let newRefreshToken: string | undefined;

  let refreshRejected = !refreshToken;
  if (refreshToken && (!isTokenValid || (expiresAt !== undefined && Date.now() >= expiresAt - 10_000))) {
    const result = await executeRefreshToken(refreshToken, token);
    if (result.success && result.access_token) {
      newAuthToken = result.access_token;
      newRefreshToken = result.refresh_token || refreshToken;
      request.headers.set('x-new-auth-token', newAuthToken);
      request.headers.set('x-auth-token', newAuthToken);
      request.headers.set('x-new-refresh-token', newRefreshToken);
      request.cookies.set('auth_token', newAuthToken);
      request.cookies.set('refresh_token', newRefreshToken);
      request.cookies.set('web_refresh_token', newRefreshToken);
    }
    refreshRejected = result.sessionExpired === true;
    isTokenValid = Boolean(newAuthToken || (payload && (expiresAt === undefined || Date.now() < expiresAt)));
  }

  // Let Server Actions such as sign-in manage their own cookie deletions.
  const clearSession = !isServerAction && !isTokenValid && refreshRejected &&
    sessionCookieNames.some((name) => request.cookies.has(name));
  if (clearSession) {
    for (const name of sessionCookieNames) {
      request.cookies.delete(name);
    }
  }

  const pathnameHasLocale = locales.some(
    (locale) => pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`
  );

  let locale = defaultLocale;
  if (pathnameHasLocale) {
    locale = pathname.split('/')[1];
  } else {
    locale = getLocale(request);
  }

  const hasSessionCookie =
    sessionCookieNames.some((name) => request.cookies.has(name)) ||
    request.cookies.has('user_info');

  const isPrivateOrAuthRoute =
    pathname === '/alerts' ||
    pathname === '/alerts-setups' ||
    /^\/[a-z]{2}\/(alerts|alerts-setups|dashboard|profile|my-inquiries|my-offers|my-settings|become-member|smart-docs|login|register)/.test(pathname);

  // Helper to apply new cookies to any NextResponse
  const applyNewCookies = (res: NextResponse) => {
    // Keep strict no-store for authenticated/private/auth/action/redirect responses.
    // For unauthenticated guest HTML on public routes, omit no-store so mobile bfcache works
    // while still requiring revalidation on fresh navigations across deployments.
    if (!pathname.startsWith('/_next') && !pathname.includes('.')) {
      const isRedirect = res.status >= 300 && res.status < 400;
      const mustNoStore =
        pathname.startsWith('/api/') ||
        hasSessionCookie ||
        isPrivateOrAuthRoute ||
        isServerAction ||
        isRedirect ||
        Boolean(newAuthToken || newRefreshToken || clearSession);

      if (mustNoStore) {
        res.headers.set('Cache-Control', 'private, no-cache, no-store, max-age=0, must-revalidate');
        res.headers.set('Pragma', 'no-cache');
        res.headers.set('Expires', '0');
      } else {
        res.headers.set('Cache-Control', 'private, no-cache, must-revalidate');
      }
    }

    const isSecure = isSecureRequest(request);
    if (clearSession) {
      for (const name of sessionCookieNames) {
        res.cookies.set(name, '', { path: '/', maxAge: 0, secure: isSecure });
      }
    }
    if (newAuthToken) {
      res.cookies.set('auth_token', newAuthToken, {
        httpOnly: true,
        secure: isSecure,
        sameSite: 'lax',
        path: '/',
        maxAge: 7 * 24 * 60 * 60,
      });
    }
    if (newRefreshToken) {
      res.cookies.set('refresh_token', newRefreshToken, {
        httpOnly: true,
        secure: isSecure,
        sameSite: 'lax',
        path: '/',
        maxAge: 30 * 24 * 60 * 60,
      });
      res.cookies.set('web_refresh_token', newRefreshToken, {
        httpOnly: true,
        secure: isSecure,
        sameSite: 'lax',
        path: '/',
        maxAge: 30 * 24 * 60 * 60,
      });
    }
    return res;
  };

  // Keep previously shared Alerts Setups links valid, including notification query parameters.
  if (pathname === '/alerts-setups' || (pathnameHasLocale && pathname === `/${locale}/alerts-setups`)) {
    const alertsUrl = request.nextUrl.clone();
    alertsUrl.pathname = pathnameHasLocale ? `/${locale}/alerts` : '/alerts';
    return applyNewCookies(NextResponse.redirect(alertsUrl, 308));
  }

  const publicPath = pathnameHasLocale ? pathname.slice(locale.length + 1) : pathname;
  const legacyLocale = request.nextUrl.searchParams.get('lang_code');
  const flyer = /^\/flyer\/([^/]+)$/.exec(publicPath);
  const hasLegacyLocale = request.nextUrl.searchParams.has('lang_code');
  const supportsLegacyLocale = /^\/(?:(?:news|events|market-updates)(?:\/[^/]+)?|product\/[^/]+|category\/[^/]+(?:\/[^/]+)?)$/.test(publicPath);
  const isLegacyCatalog = publicPath === '/category';
  const productSlug = /^\/product\/([^/]+)$/.exec(publicPath)?.[1];
  const replacementSlug = productSlug && Object.hasOwn(LEGACY_PRODUCT_SLUGS, productSlug)
    ? LEGACY_PRODUCT_SLUGS[productSlug as keyof typeof LEGACY_PRODUCT_SLUGS]
    : undefined;
  if (!isServerAction && (request.method === 'GET' || request.method === 'HEAD') &&
      (flyer || isLegacyCatalog || replacementSlug || (hasLegacyLocale && supportsLegacyLocale))) {
    const targetLocale = pathnameHasLocale ? locale
      : legacyLocale && locales.includes(legacyLocale) ? legacyLocale : defaultLocale;
    const localizedUrl = request.nextUrl.clone();
    const targetPath = flyer ? `/market-updates/${flyer[1]}`
      : isLegacyCatalog ? '/products'
      : replacementSlug ? `/product/${replacementSlug}`
      : publicPath;
    localizedUrl.pathname = `/${targetLocale}${targetPath}`;
    localizedUrl.searchParams.delete('lang_code');
    return applyNewCookies(NextResponse.redirect(localizedUrl, 308));
  }

  const isUnlocalizedAlerts = pathname === '/alerts';
  const isAlertsRoute = isUnlocalizedAlerts || (pathnameHasLocale && pathname === `/${locale}/alerts`);
  const isProtectedRoute = isAlertsRoute || /^\/[a-z]{2}\/(dashboard|profile|my-inquiries|my-offers|become-member|smart-docs)/.test(pathname);

  // Server Actions need a Flight response from the handler, even when unauthenticated.
  if (isProtectedRoute && !isTokenValid && !isServerAction) {
    const loginUrl = new URL(`/${locale}/login`, request.url);
    loginUrl.searchParams.set('redirectUrl', isAlertsRoute ? pathname + request.nextUrl.search : pathname);
    const loginRedirect = NextResponse.redirect(loginUrl);
    if (isUnlocalizedAlerts) loginRedirect.headers.append('Vary', 'Accept-Language');
    return applyNewCookies(loginRedirect);
  }

  // Define guest-only routes (redirect if logged in)
  const isGuestRoute = pathname.match(/^\/[a-z]{2}\/(login|register)/);

  if (isGuestRoute && isTokenValid && !isServerAction) {
    const storedPlan = request.cookies.get('selected-plan')?.value;
    if (storedPlan) {
      return applyNewCookies(NextResponse.redirect(new URL(`/${locale}/become-member`, request.url)));
    }
    const redirectUrl = request.nextUrl.searchParams.get('redirectUrl');
    if (redirectUrl && redirectUrl.startsWith('/') && !redirectUrl.includes('/login') && !redirectUrl.includes('/register')) {
      return applyNewCookies(NextResponse.redirect(new URL(redirectUrl, request.url)));
    }
    return applyNewCookies(NextResponse.redirect(new URL(`/${locale}/dashboard`, request.url)));
  }

  // 3. Locale Redirect Logic
  if (pathnameHasLocale) return applyNewCookies(NextResponse.next({ request: { headers: request.headers } }));

  if (pathname === '/') {
    // Keep the root homepage deterministic on the default locale so its canonical
    // does not fluctuate with Accept-Language (x-default points to /en).
    request.headers.set('x-homepage-locale', defaultLocale);
    return applyNewCookies(NextResponse.next({ request: { headers: request.headers } }));
  }

  if (isUnlocalizedAlerts) {
    const localizedUrl = request.nextUrl.clone();
    localizedUrl.pathname = `/${locale}/alerts`;
    const localizedResponse = NextResponse.rewrite(localizedUrl, { request: { headers: request.headers } });
    localizedResponse.headers.append('Vary', 'Accept-Language');
    return applyNewCookies(localizedResponse);
  }

  // Avoid redirecting static files, api endpoints, images, offline fallback, and next internal files
  const isInternalOrStatic =
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname === '/~offline' ||
    pathname.startsWith('/~offline/') ||
    pathname.includes('.') ||
    pathname === '/favicon.ico' ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/manifest.json' ||
    pathname === '/robots.txt' ||
    pathname.startsWith('/sitemap') ||
    pathname === '/image-sitemap.xml' ||
    pathname === '/video-sitemap.xml' ||
    pathname.endsWith('.xml') ||
    pathname === '/llms.txt';

  if (isInternalOrStatic) return applyNewCookies(NextResponse.next({ request: { headers: request.headers } }));

  // Redirect to correct locale
  const localizedPath = /^\/[^/]+$/.test(pathname) ? `/${getCanonicalPublicSlug(pathname.slice(1))}` : pathname;
  request.nextUrl.pathname = `/${locale}${localizedPath}`;
  const localizedRedirect = NextResponse.redirect(request.nextUrl);
  localizedRedirect.headers.append('Vary', 'Accept-Language');
  return applyNewCookies(localizedRedirect);
}

// Next.js standard export
export default proxy;

export const config = {
  matcher: [
    // Match all paths except internal paths, static files, and metadata routes
    '/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|manifest.json|robots.txt|sitemap.xml|image-sitemap.xml|llms.txt|.*\\.(?:png|jpg|jpeg|svg|gif|webp|ico|css|js|xml|txt|json|woff2)$).*)',
  ],
};
