/// <reference lib="webworker" />
import type { PrecacheEntry, SerwistGlobalConfig, SerwistPlugin } from "serwist";
import {
  Serwist,
  CacheFirst,
  NetworkOnly,
  ExpirationPlugin,
  CacheableResponsePlugin,
} from "serwist";

// This allows TypeScript to recognize the injected manifest variable
declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const staticAssetsCache = "agriguru-static-assets-v5";
const localIconsCache = "agriguru-local-icons-v5";
const precache = "agriguru-precache-v5";

function isValidAssetResponse(request: Request, response: Response): boolean {
  if (response.status !== 200) return false;

  const { pathname } = new URL(request.url);
  if (!pathname.startsWith("/_next/static/")) return true;

  const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (pathname.endsWith(".css")) return contentType === "text/css";
  if (pathname.endsWith(".js")) {
    return /^(application|text)\/(javascript|ecmascript)$/.test(contentType ?? "");
  }
  return true;
}

const validateStaticAssets: SerwistPlugin = {
  async fetchDidSucceed({ request, response }) {
    if (response.status === 200 && !isValidAssetResponse(request, response)) {
      // Recover from an HTML response still present in the browser's HTTP cache.
      return fetch(request, { cache: "reload" });
    }
    return response;
  },
  async cacheWillUpdate({ request, response }) {
    return isValidAssetResponse(request, response) ? response : null;
  },
};

// Import Firebase Messaging into the main worker for background push coverage
try {
  self.importScripts('/firebase-messaging-sw.js');
} catch (e) {
  // Ignored if file is loaded separately
}

const serwist = new Serwist({
  precacheEntries: [
    ...(self.__SW_MANIFEST || []),
    { url: "/~offline", revision: "offline-fallback-v3" }
  ],
  precacheOptions: {
    cacheName: precache,
    plugins: [validateStaticAssets],
  },
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: false,
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
  runtimeCaching: [
    // 1. All Page Navigations (request.mode === 'navigate') use NetworkOnly so offline fallback (/~offline) works.
    // RSC prefetches (?_rsc=...), /api/*, and cross-origin requests are intentionally NOT matched
    // so the browser handles them natively without Service Worker interception or `no-response` errors.
    {
      matcher: ({ request }) => request.mode === "navigate",
      handler: new NetworkOnly(),
    },
    // 2. Next.js static content-hashed CSS and JS bundles, and static webfonts:
    // Safe to cache with CacheFirst because they have immutable content hashes.
    // Only cache status 200 OK responses.
    {
      matcher: ({ url, sameOrigin }) =>
        sameOrigin &&
        (
          (url.pathname.startsWith("/_next/static/") && /\.(?:css|js)$/i.test(url.pathname)) ||
          url.pathname === "/fa-all.min.css" ||
          url.pathname.startsWith("/webfonts/")
        ),
      handler: new CacheFirst({
        cacheName: staticAssetsCache,
        plugins: [
          validateStaticAssets,
          new ExpirationPlugin({
            maxEntries: 150,
            maxAgeSeconds: 7 * 24 * 60 * 60, // 7 days
            purgeOnQuotaError: true,
          }),
        ],
      }),
    },
    // 3. Local same-origin static icons/images (/logo.png, /agriguruonline.ico, /favicon.ico, /manifest.json)
    {
      matcher: ({ url, sameOrigin }) =>
        sameOrigin &&
        /\.(?:png|jpg|jpeg|svg|webp|gif|avif|ico)$/i.test(url.pathname),
      handler: new CacheFirst({
        cacheName: localIconsCache,
        plugins: [
          new CacheableResponsePlugin({
            statuses: [200],
          }),
          new ExpirationPlugin({
            maxEntries: 60,
            maxAgeSeconds: 14 * 24 * 60 * 60, // 14 days
            purgeOnQuotaError: true,
          }),
        ],
      }),
    },
  ],
});

// Remove the prior worker's cache so returning visitors refetch previously stored HTML.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames
          .filter((name) =>
            (name.startsWith("agriguru-") || name.startsWith("serwist-precache-")) &&
            ![staticAssetsCache, localIconsCache, precache].includes(name)
          )
          .map((name) => caches.delete(name))
      )
    )
  );
});

serwist.addEventListeners();
