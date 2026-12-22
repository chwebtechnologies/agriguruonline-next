# AgriGuru Online architecture

AgriGuru Online serves localized public market and editorial content alongside authenticated trading, membership and document tools. The Next.js app renders pages, exposes frontend actions and handlers, and calls upstream APIs through its service layer.

## Request and data flow

1. [proxy.ts](../proxy.ts) handles locale negotiation, redirects and session refresh for matched requests. The supported locales are `en`, `ar`, `zh` and `fr`, with English as the default.
2. [The localized layout](../app/%5Blang%5D/layout.tsx) sets language and direction, loads the dictionary, and renders the shared header, footer and providers. The layout gives the header a Suspense fallback while session and navigation data load. [Theme styles](../app/globals.css) and the layout's early theme script control the light and dark surfaces.
3. A route under `app/[lang]/` composes its feature UI and server reads. A browser interaction can call its Server Action in `app/actions/` or a Route Handler, typically in `app/api/`. Some handlers live beside their pages, such as the market report file endpoint and news RSS.
4. Domain services in [lib/api/](../lib/api/) map calls to the user, trading, CMS and Smart Docs APIs. [api-utils.ts](../lib/api-utils.ts) resolves service origins and the shared fetcher applies request and cache policy. Service response types live alongside the domain code or in [types/](../types/).

## Feature entry points

| Feature | Start here | Follow the data to |
| --- | --- | --- |
| Home and navigation | `app/[lang]/(home)/`, `components/home/`, `components/layout/` | `lib/home-feed.ts`, `lib/category.ts`, `lib/api/cms.service.ts` |
| Catalog, products and market tools | Under `app/[lang]/`, see `category/`, `product/`, `product-charts/`, `freight-charts/` and `alerts/` | `lib/api/trading.service.ts`, feature actions in `app/actions/`, `lib/revalidate-watchlist.ts` |
| Editorial and galleries | Under `app/[lang]/`, see `news/`, `market-updates/`, `events/`, `video-gallery/` and `participation-gallery/` | `lib/api/cms.service.ts`, feature helpers such as `lib/news-article.ts` and `lib/video-gallery.ts` |
| Market reports | `app/[lang]/market-reports/`, including its `[slug]/file/route.ts` | `lib/market-reports.ts`, `lib/market-report-access.ts`, `components/marketReports/` for reader UI |
| Auth, account and membership | Under `app/[lang]/`, see `login/`, `register/`, `dashboard/`, `profile/` and `membership/` | `app/actions/auth.ts`, `app/actions/authData.ts`, `app/actions/profile.ts`, `app/actions/membership.ts`, `app/api/membership/`, `lib/api/user.service.ts` |
| Smart Docs | `app/[lang]/smart-docs/`, `components/smart-docs/` | `app/actions/smart-docs.ts`, `lib/api/smart-docs.service.ts` for payloads and upstream calls |
| Founder media coverage | `app/[lang]/media-coverage/`, `app/api/media-coverage/thumbnail/` | `lib/media-coverage/` and the [publishing runbook](media-coverage.md) |
| SEO and publishing | Route `generateMetadata`, `app/robots.txt/`, `app/sitemap*.xml/`, `app/[lang]/news/rss.xml/` | `lib/seo.ts`, `lib/seo-policy.ts`, `lib/sitemap-generator.ts`, `lib/editorial-sitemap.ts`, `next.config.ts` |
| Analytics | `components/analytics/`, `lib/site-analytics.ts`, `lib/market-analytics.ts` | [Analytics runbook](website-analytics.md), [watchlist events](ga4-market-watchlist.md) |
| Offline and push | `components/ui/ServiceWorkerRegister.tsx`, `app/~offline/`, `components/providers/NotificationProvider.tsx` | `public/sw.js`, `public/firebase-messaging-sw.js`, `lib/firebase.ts` |

## Sessions and caching

- Auth actions set session cookies. Server code resolves the session with `getValidAuthToken()`, then the protected service call uses the bearer token. Keep entitlement checks next to the protected operation, including direct file requests and mutations.
- Public catalog and editorial fetches use the feature's existing revalidation strategy. Slugs for CMS and catalog detail pages are resolved at request time. React request memoization, HTTP fetch caching and feature-level caches have separate lifetimes.
- The shared fetcher defaults authenticated requests and mutations to `no-store`. Some services have their own short-lived state or memoization, so trace both layers when debugging freshness. Cache Components is disabled in the current Webpack configuration.

See the [development guide](../DEVELOPMENT.md) for local checks and the [README](../README.md) for the Linux VPS release workflow.
