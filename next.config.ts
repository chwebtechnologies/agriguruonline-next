import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";
import path from "path";
import { getIndexableHostname, getSiteUrl, NO_INDEX_HEADER, PRIVATE_SEO_ROUTES, PRODUCTION_APEX_HOSTNAME } from "./lib/seo-policy";

// Suppress Serwist warning about Turbopack not being supported
process.env.SERWIST_SUPPRESS_TURBOPACK_WARNING = "1";

const apexHostnamePattern = PRODUCTION_APEX_HOSTNAME.replace(/\./g, '\\.');

const nextConfig: NextConfig = {
  compress: true,
  poweredByHeader: false,
  // A release ID gives each deployment fresh asset URLs and enables Next's version-skew recovery.
  deploymentId: process.env.NEXT_DEPLOYMENT_ID || process.env.BUILD_ID,
  ...(process.env.BUILD_ID ? { generateBuildId: async () => process.env.BUILD_ID! } : {}),
  // cacheComponents: true,     // REMOVED: caches RSC payloads in memory but skips CSS chunk re-injection on navigation
  // partialPrefetching: true,  // REMOVED: lazily loads CSS chunks causing FOUC (Flash of Unstyled Content) on first visit
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },

  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    // Include styles in the initial DOM snapshot so replays survive asset rotation.
    inlineCss: true,
    cpus: 1,
    staticGenerationMaxConcurrency: 2,
    webpackBuildWorker: true,
    webpackMemoryOptimizations: true,
    serverActions: {
      bodySizeLimit: '100mb',
      allowedOrigins: [
        '192.168.*.*',
        '192.168.*.*:*',
        '10.*.*.*',
        '10.*.*.*:*',
        '172.*.*.*',
        '172.*.*.*:*',
        'localhost:*',
        '127.0.0.1:*',
        '*.agriguruonline.com',
        '*.agriguruonline.cloud',
      ],
    },
    // optimizeCss: true,  // DISABLED: critters defers page-unique CSS (IPhoneFrame, gradients) — never re-injected on client-nav
    staleTimes: {
      dynamic: 30,   // 30 seconds: enables instant prefetch-to-click transition while avoiding stale builds
      static: 300,   // 5 minutes for static routes
    },
    optimizePackageImports: [
      '@fortawesome/fontawesome-free',
      'recharts',
      'libphonenumber-js',
      'sonner',
      'yet-another-react-lightbox',
      'date-fns',
    ],
  },
  webpack(config, { dev }) {
    if (!dev) config.parallelism = 10;
    return config;
  },
  turbopack: {
    root: __dirname,
  },
  // Allow mobile devices on local network & cloudflare tunnels to access dev server HMR in development
  allowedDevOrigins: [
    '*.trycloudflare.com',
    '*.ngrok-free.app',
    '*.ngrok.io',
    '*.loca.lt',
    'localhost:*',
    '127.0.0.1:*',
    '192.168.*.*',
    '192.168.*.*:*',
    '10.*.*.*',
    '10.*.*.*:*',
    '172.*.*.*',
    '172.*.*.*:*',
  ],
  async headers() {
    const indexableHostname = getIndexableHostname();
    const indexableHostPattern = indexableHostname?.replace(/\./g, '\\.');
    const knownHostPattern = indexableHostname === `www.${PRODUCTION_APEX_HOSTNAME}`
      ? `(?:${indexableHostPattern}|${apexHostnamePattern})`
      : indexableHostPattern;
    const noIndexHeaders = [{ key: 'X-Robots-Tag', value: NO_INDEX_HEADER }];
    const cspHeader = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' https://cdnjs.cloudflare.com https://unpkg.com https://www.google.com/recaptcha/ https://www.gstatic.com https://accounts.google.com https://ssl.gstatic.com https://appleid.cdn-apple.com https://checkout.razorpay.com https://*.razorpay.com https://www.paypal.com https://www.sandbox.paypal.com https://*.paypal.com https://*.paypalobjects.com https://paypalobjects.com https://www.googletagmanager.com https://*.clarity.ms https://c.bing.com",
      "style-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://fonts.googleapis.com https://accounts.google.com",
      "img-src 'self' data: blob: https://assets.agriguruonline.com https://assets.agriguruonline.cloud https://agriguruonline.com https://images.unsplash.com https://www.transparenttextures.com https://*.tile.openstreetmap.org https://tile.openstreetmap.org https://*.tile.openstreetmap.fr https://tile.openstreetmap.fr https://*.basemaps.cartocdn.com https://basemaps.cartocdn.com https://img.youtube.com https://i.ytimg.com https://*.ytimg.com https://*.youtube.com https://youtube.com https://lh3.googleusercontent.com https://appleid.cdn-apple.com https://*.razorpay.com https://badges.razorpay.com https://www.paypalobjects.com https://*.paypal.com https://www.googletagmanager.com https://*.google-analytics.com https://*.clarity.ms https://c.bing.com",
      "font-src 'self' data: https://cdnjs.cloudflare.com https://fonts.gstatic.com",
      "connect-src 'self' https://trading-api.agriguruonline.cloud https://cms-api.agriguruonline.cloud https://user-api.agriguruonline.cloud https://smart-docs-api.agriguruonline.cloud https://*.agriguruonline.cloud https://assets.agriguruonline.com https://assets.agriguruonline.cloud https://agriguruonline.com https://images.unsplash.com ws: wss: https://unpkg.com https://get.geojs.io https://api.country.is https://*.googleapis.com https://*.firebaseio.com https://fcmregistrations.googleapis.com https://firebaseinstallations.googleapis.com https://*.firebase.com https://firebase.googleapis.com https://accounts.google.com https://appleid.apple.com https://api.razorpay.com https://*.razorpay.com https://lumberjack.razorpay.com https://lumberjack-cx.razorpay.com https://www.paypal.com https://www.sandbox.paypal.com https://*.paypal.com https://*.paypalobjects.com https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://*.google.com https://*.clarity.ms https://c.bing.com",
      "media-src 'self' data: blob: https://assets.agriguruonline.com https://assets.agriguruonline.cloud",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'",
      "frame-src 'self' https://www.youtube.com https://youtube.com https://www.google.com/recaptcha/ https://accounts.google.com https://appleid.apple.com https://api.razorpay.com https://checkout.razorpay.com https://*.razorpay.com https://www.paypal.com https://www.sandbox.paypal.com https://*.paypal.com https://*.paypalobjects.com",
      // "require-trusted-types-for 'script'",
      // "trusted-types default nextjs nextjs#bundler 'allow-duplicates'",
      // Note: upgrade-insecure-requests intentionally omitted.
      // HTTPS is enforced via Strict-Transport-Security (HSTS) header in production.
      // Including this directive breaks mobile/LAN HTTP testing environments.
    ].join('; ');

    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: cspHeader,
          },
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin-allow-popups',
          },
          {
            key: 'Cross-Origin-Resource-Policy',
            value: 'cross-origin',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()',
          },
        ],
      },
      {
        source: '/',
        headers: [
          {
            key: 'Cache-Control',
            value: 'private, no-cache, no-store, max-age=0, must-revalidate',
          },
          {
            key: 'Pragma',
            value: 'no-cache',
          },
          {
            key: 'Expires',
            value: '0',
          },
        ],
      },
      {
        source: '/:lang(en|ar|zh|fr)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'private, no-cache, no-store, max-age=0, must-revalidate',
          },
          {
            key: 'Pragma',
            value: 'no-cache',
          },
          {
            key: 'Expires',
            value: '0',
          },
        ],
      },
      {
        source: '/:lang(en|ar|zh|fr)/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'private, no-cache, no-store, max-age=0, must-revalidate',
          },
          {
            key: 'Pragma',
            value: 'no-cache',
          },
          {
            key: 'Expires',
            value: '0',
          },
        ],
      },
      {
        source: '/:path*',
        ...(knownHostPattern && {
          missing: [{ type: 'host' as const, value: knownHostPattern }],
        }),
        headers: noIndexHeaders,
      },
      {
        source: '/api/:path*',
        headers: noIndexHeaders,
      },
      {
        source: '/~offline/:path*',
        headers: noIndexHeaders,
      },
      ...PRIVATE_SEO_ROUTES.map((route) => ({
        source: `/:lang(en|ar|zh|fr)?/${route}/:path*`,
        headers: route === 'smart-docs'
          ? [...noIndexHeaders, { key: 'Cache-Control', value: 'private, no-cache, no-store, max-age=0, must-revalidate' }]
          : noIndexHeaders,
      })),
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
        ],
      },
      {
        source: '/firebase-messaging-sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
        ],
      },
      {
        // Clarity can fetch public stylesheets and their fonts across origins.
        source: '/_next/static/:path*.:ext(css|woff2|woff|ttf)',
        headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }],
      },
      {
        source: '/fa-all.min.css',
        headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }],
      },
      {
        source: '/fa-7.3.1.min.css',
        headers: [
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/webfonts/:file.:ext(woff2|woff|ttf)',
        headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }],
      },
      {
        source: '/fonts/inter/:version/:file.woff2',
        headers: [{ key: 'Access-Control-Allow-Origin', value: '*' }],
      },
      {
        // Only apply 1-year immutable caching to static media/font assets (NOT blanket .css/.js so /sw.js and non-hashed assets never get stuck stale).
        // Next.js automatically sets immutable Cache-Control on content-hashed /_next/static/* CSS & JS bundles in production.
        source: '/(.*).(webp|jpg|jpeg|png|svg|ico|woff2|woff|ttf)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      ...(getIndexableHostname() === `www.${PRODUCTION_APEX_HOSTNAME}` ? [{
        source: '/:path*',
        has: [{ type: 'host' as const, value: apexHostnamePattern }],
        destination: `${getSiteUrl()}/:path*`,
        permanent: true,
      }] : []),
      {
        source: '/:lang/about',
        destination: '/:lang/about-us',
        permanent: true,
      },
      {
        source: '/about',
        destination: '/en/about-us',
        permanent: true,
      },
      {
        source: '/:lang/contact',
        destination: '/:lang/contact-us',
        permanent: true,
      },
      {
        source: '/contact',
        destination: '/en/contact-us',
        permanent: true,
      },
      {
        source: '/:lang/membership-plan',
        destination: '/:lang/membership',
        permanent: true,
      },
      {
        source: '/membership-plan',
        destination: '/en/membership',
        permanent: true,
      },
      {
        source: '/:lang/photo-gallery',
        destination: '/:lang/participation-gallery',
        permanent: true,
      },
      {
        source: '/photo-gallery',
        destination: '/en/participation-gallery',
        permanent: true,
      },
      {
        source: '/:lang/download-app',
        destination: '/:lang/download-application',
        permanent: true,
      },
      {
        source: '/download-app',
        destination: '/en/download-application',
        permanent: true,
      },
      {
        source: '/download-application',
        destination: '/en/download-application',
        permanent: true,
      },
    ];
  },
  async rewrites() {
    const tradingUrl = process.env.NEXT_PUBLIC_TRADING_API_URL || process.env.TRADING_API_URL || '';
    const cmsUrl = process.env.NEXT_PUBLIC_CMS_API_URL || process.env.CMS_API_URL || '';
    const userUrl = process.env.NEXT_PUBLIC_USER_API_URL || process.env.USER_API_URL || '';
    const smartDocsUrl = process.env.NEXT_PUBLIC_SMART_DOCS_API_URL || process.env.SMART_DOCS_API_URL || '';

    return [
      {
        source: '/fa-all.min.css',
        destination: '/fa-7.3.1.min.css',
      },
      {
        source: '/api/proxy-trading/:path*',
        destination: `${tradingUrl.replace(/\/api\/?$/, '').replace(/\/$/, '')}/:path*`,
      },
      {
        source: '/api/proxy-cms/:path*',
        destination: `${cmsUrl.replace(/\/api\/?$/, '').replace(/\/$/, '')}/:path*`,
      },
      {
        source: '/api/proxy-user/:path*',
        destination: `${userUrl.replace(/\/api\/?$/, '').replace(/\/$/, '')}/:path*`,
      },
      {
        source: '/api/proxy-smart-docs/:path*',
        destination: `${smartDocsUrl.replace(/\/api\/?$/, '').replace(/\/$/, '')}/:path*`,
      }
    ]
  },
  images: {
    dangerouslyAllowSVG: true,
    minimumCacheTTL: 31536000,
    formats: ['image/avif', 'image/webp'],
    qualities: [60, 65, 70, 75, 80, 85, 90, 95, 100],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 2560, 3840],
    imageSizes: [32, 64, 96, 128, 256, 384],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'assets.agriguruonline.com',
      },
      {
        protocol: 'https',
        hostname: 'assets.agriguruonline.cloud',
      },
      {
        protocol: 'https',
        hostname: '*.agriguruonline.com',
      },
      {
        protocol: 'https',
        hostname: '*.agriguruonline.cloud',
      },
      {
        protocol: 'https',
        hostname: 'agriguruonline.com',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'img.youtube.com',
      },
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
      },
      {
        protocol: 'https',
        hostname: '*.ytimg.com',
      },
      {
        protocol: 'https',
        hostname: '*.youtube.com',
      },
      {
        protocol: 'https',
        hostname: 'appleid.cdn-apple.com',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'www.transparenttextures.com',
      },
    ],
  },
};

const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV !== "production", // Disabled in dev due to Turbopack, enabled in prod for caching
  reloadOnOnline: false, // Disabled to prevent forced hard page reload; handled gracefully via silent client-side re-fetch
});

export default withSerwist(nextConfig);
