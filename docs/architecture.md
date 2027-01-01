# AgriGuru Online architecture

AgriGuru Online serves localized public market and editorial content alongside authenticated trading, membership and document tools. The Next.js app renders pages, exposes frontend actions and handlers, and calls upstream APIs through its service layer.

## Request and data flow

1. [proxy.ts](../proxy.ts) handles locale negotiation, redirects and session refresh for matched requests. The supported locales are `en`, `ar`, `zh` and `fr`, with English as the default.
2. [The localized layout](../app/%5Blang%5D/layout.tsx) sets language and direction, loads the dictionary, and renders the shared header, footer and providers. The layout gives the header a Suspense fallback while the session loads. The guest navigation can render before the category-dependent search and links. [Theme styles](../app/globals.css) and the layout's early theme script control the light and dark surfaces.
3. A route under `app/[lang]/` composes its feature UI and server reads. A browser interaction can call its Server Action in `app/actions/` or a Route Handler, typically in `app/api/`. Some handlers live beside their pages, such as the market report file endpoint and news RSS.
4. Domain services in [lib/api/](../lib/api/) map calls to the user, trading, CMS and Smart Docs APIs. [api-utils.ts](../lib/api-utils.ts) resolves service origins and the shared fetcher applies request and cache policy. Service response types live alongside the domain code or in [types/](../types/).

## Feature entry points

| Feature | Start here | Follow the data to |
| --- | --- | --- |
| Home and navigation | `app/[lang]/(home)/`, `components/home/`, `components/layout/` | `lib/home-feed.ts`, `lib/category.ts`, `lib/api/cms.service.ts` |
| Catalog, products and market tools | Under `app/[lang]/`, see `category/`, `product/`, `product-charts/`, `freight-charts/` and `alerts/` | `lib/api/trading.service.ts`, feature actions in `app/actions/`, `lib/revalidate-watchlist.ts` |
| Latest inquiries and offers | `components/shared/OfferCard.tsx` and `components/shared/InquiryNegotiationModal.tsx` serve the homepage and both latest-listings pages | `app/actions/inquiries.ts` submits the user's price through `POST /trading-inquiry/latest/assign`. On confirmation, the modal shows a toast and opens the product tab in My Inquiries for buyers or My Offers for sellers. |
| Editorial and galleries | Under `app/[lang]/`, see `news/`, `market-updates/`, `events/`, `video-gallery/` and `participation-gallery/` | `lib/api/cms.service.ts`, feature helpers such as `lib/news-article.ts` and `lib/video-gallery.ts` |
| Market reports | `app/[lang]/market-reports/`, including its `[slug]/file/route.ts` | `lib/market-reports.ts`, `lib/market-report-access.ts`, `components/marketReports/` for reader UI |
| Auth, account and membership | Under `app/[lang]/`, see `login/`, `register/`, `dashboard/`, `profile/` and `membership/` | `app/actions/auth.ts`, `app/actions/authData.ts`, `app/actions/profile.ts`, `app/actions/membership.ts`, `app/api/membership/`, `lib/api/user.service.ts` |
| Smart Docs | `app/[lang]/smart-docs/`, `components/smart-docs/` | `app/actions/smart-docs.ts`, `lib/api/smart-docs.service.ts` for payloads and upstream calls |
| Founder media coverage | `app/[lang]/media-coverage/`, `app/api/media-coverage/thumbnail/` | `lib/media-coverage/` and the [publishing runbook](media-coverage.md) |
| SEO and publishing | Route `generateMetadata`, `app/robots.txt/`, `app/sitemap*.xml/`, `app/[lang]/news/rss.xml/` | `lib/seo.ts`, `lib/seo-policy.ts`, `lib/sitemap-generator.ts`, `lib/editorial-sitemap.ts`, `next.config.ts` |
| Analytics | `components/analytics/`, `lib/site-analytics.ts`, `lib/market-analytics.ts` | [Analytics runbook](website-analytics.md), [watchlist events](ga4-market-watchlist.md) |
| Offline and push | `components/ui/ServiceWorkerRegister.tsx`, `app/~offline/`, `components/providers/NotificationProvider.tsx` | `public/sw.js`, `public/firebase-messaging-sw.js`, `lib/firebase.ts` |

For guests, the header and menu link Free Trial, AI Predict, Alert Setups, and Market Reports to the localized Membership Plans page. Dashboard, My Inquiries, and My Contracts redirect guests to Login with the selected page as the return destination.

Sign-in and registration continue directly to the selected destination. Once that page finishes loading in a visible tab, the notification provider requests native browser permission if permission is undecided. Dismissing the guest app offer can also queue a request for a signed-in visit. Leaving permission undecided allows one more invitation on a later signed-in visit at least seven days later. The signed-in header bell offers manual opt-in for browsers that require a user gesture. When permission is granted, the provider uses the existing authenticated FCM token action.

## Search indexing

Public sitemaps list canonical locale URLs. Add legacy single-segment aliases to `LEGACY_PUBLIC_SLUGS` in [seo-policy.ts](../lib/seo-policy.ts) so redirects, sitemap exclusions and footer links agree. For legacy news, event, market update, product, and category URLs, Proxy removes `lang_code` with a permanent redirect and keeps other query parameters. An existing locale prefix takes precedence, then a supported `lang_code`, then English. Legacy flyer URLs use the same locale selection when redirecting to market updates.

The legacy category index redirects to the localized commodity catalog. The legacy product slugs in [product-slug-utils.ts](../lib/product-slug-utils.ts) redirect to their current catalog pages. Product details, video details and the CMS catch-all keep their `loading.tsx` skeletons while resolving the requested item; missing items render the not-found screen with `noindex`, though the HTTP status can remain 200 once the skeleton has started streaming. Links with `?action=buy` or `?action=sell` still open the inquiry flow for available products.

Video cards link directly to individual watch pages. The video sitemap uses the CMS pagination and lists canonical watch pages with thumbnails and a player or media URL. Video structured data uses the CMS upload date or the published date from the public YouTube watch page, cached independently of the player. Check the canonical watch page in Search Console when a gallery listing or an untranslated alternate appears in the video report.

After deploying an indexing fix, check the affected URLs on the canonical production host, including the initial HTTP status, canonical, robots directives and sitemap entry. Use the affected URL examples in Search Console to validate the fix. Private routes, equivalent redirects and canonical alternates can appear in the exclusion report by design.

## Download and share controls

- The guest app promotion shows a store banner on Android and iOS. Desktop browsers show a dialog with QR codes and links to both stores.
- The shared Share button waits 220 ms for a second activation before opening the system share sheet. A second activation opens the custom share dialog immediately. If the Web Share API is unavailable, the first activation opens the custom dialog immediately. The custom dialog also handles system share errors. Canceling the system share sheet leaves the page as it was.

## Sessions and caching

- Shared navigation links start Next.js prefetching on hover, focus or touch by default. Selected links can opt in to viewport prefetching. Save-Data and 2G connections skip speculative prefetching.
- News, events and market updates prefetch the full destination on link intent and use the App Router cache on return navigation. The shared navigation progress component shows destination skeletons before server data arrives. Editorial pagination uses the same feedback while the server checks the requested page.

- Auth actions set session cookies. Server code resolves the session with `getValidAuthToken()`, then the protected service call uses the bearer token. Keep entitlement checks next to the protected operation, including direct file requests and mutations.
- Public catalog and editorial fetches use the feature's existing revalidation strategy. Slugs for CMS and catalog detail pages are resolved at request time. React request memoization, HTTP fetch caching and feature-level caches have separate lifetimes.
- The homepage and the initial news, events and market updates listings share the same cached CMS requests. AgriGuru CDN images for those sections use responsive Next.js variants and fall back to the original image if resizing fails.
- The shared header refreshes the selected bell tab through the session-checked, uncached `/api/user-activity` handler. The AI Predict page uses the same handler on navigation and when the browser tab becomes visible, so prediction records can update independently of the router cache.
- The shared fetcher defaults authenticated requests and mutations to `no-store`. Some services have their own short-lived state or memoization, so trace both layers when debugging freshness. Cache Components is disabled in the current Webpack configuration.

See the [development guide](../DEVELOPMENT.md) for local checks and the [README](../README.md) for the Linux VPS release workflow.
