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

For the VPS, build from a clean checkout in CI or on a separate Linux builder with the same CPU architecture and Node.js version as the VPS. Set the production `NEXT_PUBLIC_*` values before building. Assemble the release on the builder with the source, production dependencies (`npm ci --omit=dev`), the `.next` build output, and `public`, including the checked-in `public/sw.js`. The Webpack cache at `.next/cache/webpack` can stay on the builder. Transfer the release to a separate directory on the VPS and set runtime environment variables in the service configuration.

Start the new release on a separate port with `npm start -- --port 3002` and check `/en` before switching the reverse proxy to it. Keep the previous release available until the new one passes the check.

## Google Analytics 4 and Microsoft Clarity

Use the [website analytics runbook](docs/website-analytics.md) to open the GA4 reports and Clarity heatmaps, configure a new environment, or verify a release. The [market watchlist tracking guide](docs/ga4-market-watchlist.md) covers detailed market actions, charts and follow-up journeys.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

# agriguruonline-harshit-chavda
