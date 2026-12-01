/// <reference lib="webworker" />
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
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
        cacheName: "agriguru-static-assets-v4",
        plugins: [
          new CacheableResponsePlugin({
            statuses: [200],
          }),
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
        cacheName: "agriguru-local-icons-v5",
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

// Purge ALL stale legacy caches on SW activation so corrupted RSC, old pages, and failed image caches are immediately wiped
self.addEventListener("activate", (event) => {
  const currentCaches = ["agriguru-static-assets-v4", "agriguru-local-icons-v5", "serwist-precache-v2"];
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames
          .filter((name) => !currentCaches.includes(name) || name.includes("v1") || name.includes("v2") || name.includes("v3"))
          .map((name) => caches.delete(name))
      )
    )
  );
});

serwist.addEventListeners();
