This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

Inter is served from `public/fonts/inter/v1` over same-origin URLs. Keep the URLs in `app/inter.css` root-relative so they work whether Next.js inlines the styles or serves a stylesheet. If the font binaries change, use a new versioned directory and update both the CSS and the Latin preload in the localized root layout. Versioned font URLs are cached as immutable.

## Production Build

Run `npm ci` and `npm run build` on macOS or Linux. The build defaults to two native worker threads per pool and a single Next.js page worker to reduce CPU and memory pressure. `npm start` serves the completed build on port 3001.

CMS and catalog detail pages render on request. Their slugs are resolved from the configured APIs at request time, so publishing a new article or category requires no frontend rebuild.

For the VPS, build from a clean checkout in CI or on a separate Linux builder with the same CPU architecture and Node.js version as the VPS. Set the production `NEXT_PUBLIC_*` values before building. Assemble the release on the builder with the source, production dependencies (`npm ci --omit=dev`), the `.next` build output, and `public`, including the generated `public/sw.js`. The Webpack cache at `.next/cache/webpack` can stay on the builder. Transfer the release to a separate directory on the VPS and set runtime environment variables in the service configuration.

Start the new release on a separate port with `npm start -- --port 3002` and check `/en` before switching the reverse proxy to it. Keep the previous release available until the new one passes the check.

## Google Analytics 4

Create a GA4 web data stream and set its Measurement ID in `.env` or the deployment build environment.

```dotenv
NEXT_PUBLIC_GA_MEASUREMENT_ID="G-XXXXXXXXXX"
```

Restart the development server after changing the value. Set it before running `npm run build` for production. An empty or invalid ID leaves analytics disabled. The web tag uses only the public Measurement ID.

1. Open **Admin → Data streams → your web stream** in GA4. Turn off **Enhanced measurement** for this stream. The app sends its own page views, and this setting prevents duplicate history-based page views and automatic collection of search or form interactions. [Google's page-view setup guide](https://developers.google.com/analytics/devguides/collection/ga4/views)
2. To report guests and signed-in users side by side, create an event-scoped custom dimension under **Admin → Custom definitions** with event parameter `auth_state`. The values are `guest` and `signed_in`. GA4 also receives the internal account ID as User-ID when one is available in a supported format. [Google's User-ID guide](https://developers.google.com/analytics/devguides/collection/ga4/user-id)
3. Use Tag Assistant and GA4 DebugView on the deployed site. In a fresh browser profile, check for one cookieless `page_view` per navigation. Then select **Allow analytics cookies** under **Analytics preferences** in the footer. Sign in and out to verify `login` and the change back to guest status. Complete a new registration to verify `sign_up`. Select **Turn off analytics** and verify that collection stops. [Google's verification guide](https://developers.google.com/analytics/devguides/collection/ga4/troubleshoot)

GA4 starts in cookieless mode for visitors without a saved preference. Account identifiers, auth events and detailed feature events require an explicit analytics opt-in. The app omits query strings, fragments, and private route details from GA4 page locations. It uses a sanitized page path for page titles and keeps only the origin of external referrers. [Google consent mode](https://developers.google.com/tag-platform/security/concepts/consent-mode)

The [Market Watchlist and Add Product GA4 guide](docs/ga4-market-watchlist.md) covers event parameters, timing, report setup, BigQuery journey analysis and QA scenarios.

## Microsoft Clarity

Set `NEXT_PUBLIC_CLARITY_PROJECT_ID` to the public project ID shown in **Settings → Setup → Install manually** before building. Use a separate Clarity project for staging. [Microsoft Clarity setup](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-setup)

1. In the Clarity project, enable consent mode and select **Relaxed** under **Settings → Masking**. Remove any old element rules that mask whole sections. Clarity masks native form inputs and dropdowns in every mode. The site also explicitly masks displayed account email addresses, OTP fields and the rich-text form editor. Keep personal information and secrets out of URLs because Clarity captures page URL metadata. [Consent V2](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-consent-api-v2) · [Masking](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-masking)
2. Open the deployed site in a fresh browser profile. Verify that both tags start without a popup, make collection requests and leave analytics cookies unset. Open **Analytics preferences** in the footer, allow analytics cookies and verify the grant. Select **Turn off analytics** and verify both tags stay off after reloading. Repeat with a second open tab to check that the choice syncs.
3. Allow analytics as a guest, navigate, then sign in and sign out. In Clarity Recordings, use the `auth_state` custom tag, the `login`, `sign_up` and `logout` events, and **Custom user ID** with an internal account ID. Guest visits use Clarity’s anonymous browser ID. A recording that spans sign-in can contain both auth states. [Identify API](https://learn.microsoft.com/en-us/clarity/setup-and-installation/identify-api)
4. Check a new production recording for styles, icons and visible page content. Verify the email and OTP values are masked. Keep versioned CSS and fonts from previous releases publicly available for the recording retention window so that replays can still fetch assets linked during navigation. [Troubleshoot recordings](https://learn.microsoft.com/en-us/clarity/session-recordings/troubleshooting-recordings)

A previously saved decline still turns both providers off. Saved grants apply only if they cover the configured providers. Cookieless Clarity has limited session and returning-visitor reporting. [Clarity cookieless reporting](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-without-cookie-consent)

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

# agriguruonline-harshit-chavda
