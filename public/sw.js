// Keep the existing script URL and root scope so this replaces the caching worker
// and retains the Firebase push subscription on that registration.
try {
  importScripts('/firebase-messaging-sw.js');
} catch {
  // Navigation must still work if the messaging SDK is unavailable.
}

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const names = await caches.keys();
      const legacyPrecache = `serwist-precache-v2-${self.registration.scope}`;
      await Promise.allSettled(names
        .filter((name) => name.startsWith('agriguru-') || name === 'serwist-precache-v2' || name === legacyPrecache)
        .map((name) => caches.delete(name)));
    } catch {
      // The replacement worker can take control even when cache storage is unavailable.
    }
    await self.clients.claim();
  })());
});

const offlineMessages = {
  en: ["You're offline", 'Check your connection and try again.', 'Try again'],
  ar: ['أنت غير متصل بالإنترنت', 'تحقق من اتصالك وحاول مرة أخرى.', 'إعادة المحاولة'],
  fr: ['Vous êtes hors ligne', 'Vérifiez votre connexion et réessayez.', 'Réessayer'],
  zh: ['您已离线', '请检查网络连接后重试。', '重试'],
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Let the browser handle assets, Flight requests, APIs and form submissions.
  if (request.mode !== 'navigate' || request.method !== 'GET') return;
  const { origin, pathname } = new URL(request.url);
  if (origin !== self.location.origin || pathname === '/api' || pathname.startsWith('/api/')) return;

  event.respondWith(fetch(request).catch(() => {
    const locale = pathname.split('/')[1];
    const lang = Object.hasOwn(offlineMessages, locale) ? locale : 'en';
    const [title, description, retry] = offlineMessages[lang];

    // This page can render and retry without any Next.js assets.
    return new Response(`<!doctype html>
<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
  :root { color-scheme: light dark; }
  body { font: 1rem system-ui; min-height: 90vh; display: grid; place-items: center; text-align: center; }
  main { padding: 1rem; }
</style>
<main><h1>${title}</h1><p>${description}</p><a href="">${retry}</a></main>
<script>window.addEventListener('online', () => location.reload(), { once: true });</script>
</html>`, {
      status: 503,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }));
});
