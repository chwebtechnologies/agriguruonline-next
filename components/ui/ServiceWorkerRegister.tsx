import { CHUNK_RELOAD_KEY_PREFIX } from '@/lib/chunk-recovery'

const recoveryLabels = {
  en: ['The page could not load.', 'Reload page'],
  ar: ['تعذر تحميل الصفحة.', 'إعادة تحميل الصفحة'],
  fr: ['Impossible de charger la page.', 'Recharger la page'],
  zh: ['页面加载失败。', '重新加载页面'],
}

export default function ServiceWorkerRegister({ lang }: { lang: keyof typeof recoveryLabels }) {
  if (process.env.NODE_ENV !== 'production') {
    return (
      <script id="service-worker-cleanup" dangerouslySetInnerHTML={{ __html: `
        if ('serviceWorker' in navigator) {
          navigator.serviceWorker.getRegistration('/').then(function (registration) {
            var worker = registration && (registration.active || registration.waiting || registration.installing);
            if (worker && new URL(worker.scriptURL).pathname === '/sw.js') return registration.unregister();
          }).catch(function () {});
        }
      ` }} />
    )
  }

  // Run before React so a missing entry chunk cannot prevent recovery or the worker update.
  return (
    <script id="deployment-recovery" dangerouslySetInnerHTML={{ __html: `
      (function () {
        if ('serviceWorker' in navigator) {
          var rootScope = location.origin + '/';
          var registration = navigator.serviceWorker.getRegistrations().then(function (registrations) {
            return Promise.all(registrations.map(async function (worker) {
              if (worker.scope === rootScope) return;
              var scripts = [worker.active, worker.waiting, worker.installing].filter(Boolean);
              if (!scripts.length || !scripts.every(function (script) {
                var url = new URL(script.scriptURL);
                return url.origin === location.origin && url.pathname === '/sw.js';
              })) return;

              // Updating preserves existing push subscriptions. Retire only redundant scopes.
              try {
                if (worker.pushManager && await worker.pushManager.getSubscription()) {
                  worker.update().catch(function () {});
                } else {
                  await worker.unregister();
                }
              } catch {}
            }));
          }).catch(function () {}).then(function () {
            return navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
          });
          registration.catch(function () {});
          document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'visible') {
              registration.then(function (worker) { return worker.update(); }).catch(function () {});
            }
          });
        }

        function showRetry() {
          function render() {
            var notice = document.createElement('div');
            notice.setAttribute('role', 'alert');
            notice.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-content:center;text-align:center;background:Canvas;color:CanvasText;font:1rem system-ui;padding:1rem';
            var message = document.createElement('p');
            message.textContent = ${JSON.stringify(recoveryLabels[lang][0])};
            var retry = document.createElement('button');
            retry.type = 'button';
            retry.textContent = ${JSON.stringify(recoveryLabels[lang][1])};
            retry.addEventListener('click', function () { location.reload(); });
            notice.append(message, retry);
            document.body.append(notice);
          }
          if (document.body) render();
          else document.addEventListener('DOMContentLoaded', render, { once: true });
        }

        function handleAssetError(event) {
          var target = event.target;
          if (!target || target.tagName !== 'SCRIPT' || !target.src) return;
          var url = new URL(target.src, location.href);
          if (url.origin !== location.origin || url.pathname.indexOf('/_next/static/') !== 0) return;
          window.removeEventListener('error', handleAssetError, true);

          try {
            var key = ${JSON.stringify(CHUNK_RELOAD_KEY_PREFIX)} + location.pathname;
            if (navigator.onLine && !sessionStorage.getItem(key)) {
              sessionStorage.setItem(key, '1');
              location.reload();
              return;
            }
          } catch {}
          showRetry();
        }
        window.addEventListener('error', handleAssetError, true);
        window.addEventListener('load', function () {
          window.removeEventListener('error', handleAssetError, true);
        }, { once: true });
      })();
    ` }} />
  )
}
