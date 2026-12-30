# AgriGuru Online

Localized agriculture trading and market intelligence frontend. The site serves a public catalog, news, reports and events alongside member tools for market tracking, inquiries and trade documents.

## Run locally

Use Node.js 20.9 or later. Run `npm ci`, configure `.env.local` using [`.env.example`](.env.example), then run `npm run dev`. Open [localhost:3000/en](http://localhost:3000/en). The localized homepage is `app/[lang]/(home)/page.tsx`.

See the [architecture map](docs/architecture.md) for feature entry points, the [development guide](DEVELOPMENT.md) for verification, and [AGENTS.md](AGENTS.md) for coding-agent instructions.

## Production build and VPS release

Run `npm ci` and `npm run build` on macOS or Linux. The build defaults to two native worker threads per pool and a single Next.js page worker to reduce CPU and memory pressure. `npm start` serves the completed build on port 3001.

CMS and catalog detail pages render on request. Their slugs are resolved from the configured APIs at request time, so publishing a new article or category requires no frontend rebuild.

For the VPS, build from a clean checkout in CI or on a separate Linux builder with the same CPU architecture and Node.js version as the VPS. Set the production `NEXT_PUBLIC_*` values before building. Assemble the release on the builder with the source, production dependencies (`npm ci --omit=dev`), the `.next` build output, and `public`, including the checked-in `public/sw.js`. The Webpack cache at `.next/cache/webpack` can stay on the builder. Transfer the release to a separate directory on the VPS and set runtime environment variables in the service configuration.

Start the new release on a separate port with `npm start -- --port 3002` and check `/en` before switching the reverse proxy to it. Keep the previous release available until the new one passes the check.

### Search favicon and company logo

The homepage declares `/logo-128.png` as its favicon and `/logo.png` as the organization logo. If Cloudflare serves a stale `X-Robots-Tag: noindex` on either asset, use [Custom Purge by URL](https://developers.cloudflare.com/cache/how-to/purge-cache/purge-by-single-file/) for the affected URLs on the canonical host. Include `/favicon.ico` and `/social-preview/homepage.jpeg` if they have the stale header too. Check the exact URLs without query parameters after purging. They should return HTTP 200 with an image content type and no `noindex` directive.

Once the public responses are clean, request a homepage recrawl in [Google Search Console](https://developers.google.com/search/docs/appearance/favicon-in-search). Keep the favicon URL stable between releases.

### IndexNow

Set `INDEXNOW_KEY` on the production web service and in the publishing job. Generate the key with `node -e "console.log(require('node:crypto').randomBytes(16).toString('hex'))"`. With indexing enabled, the canonical host serves the key at `/indexnow-key.txt`.

After publishing, use the command below with the exact canonical paths for pages that were added, updated, or removed. The release or CMS publishing job can run the same command with its changed paths. Set `INDEXNOW_SITE_URL` only when submitting for a different indexable canonical host.

```sh
npm run indexnow -- /en/path-to-updated-page /fr/chemin-de-la-page-mise-a-jour
```

For an existing Bing Webmaster Tools recommendation, open its details to get the affected URLs. Check the IndexNow submission history after the release. A summary CSV with issue counts does not identify which URLs to submit.

## Integration runbooks

- [Website analytics and Clarity](docs/website-analytics.md)
- [Market watchlist tracking](docs/ga4-market-watchlist.md)
- [Founder media coverage](docs/media-coverage.md)
