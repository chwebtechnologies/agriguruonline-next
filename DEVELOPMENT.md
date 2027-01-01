# Development

## Local setup

1. Use Node.js 20.9 or later and run `npm ci`. Check the installed Next.js package's Node requirement when upgrading.
2. Use [`.env.example`](.env.example) to configure `.env.local` with the development API origins and any integration settings for the feature. Keep credentials in local or deployment secrets. Values prefixed with `NEXT_PUBLIC_` may be included in browser bundles.
3. Run `npm run dev` and open [localhost:3000/en](http://localhost:3000/en). The dev script uses Webpack and binds to all interfaces.

Start with the [architecture map](docs/architecture.md) for a route or service. For current framework conventions, search the relevant guide under `node_modules/next/dist/docs/01-app/`. The project uses App Router and Webpack. Cache Components is disabled in `next.config.ts`.

## Sign in with Apple

In Apple Developer, open the web Services ID and configure Sign in with Apple under the primary App ID. For production, register `www.agriguruonline.com` under Domains and Subdomains and `https://www.agriguruonline.com` under Return URLs. Set `NEXT_PUBLIC_APPLE_CLIENT_ID` to that Services ID and `NEXT_PUBLIC_APPLE_REDIRECT_URI` to the exact registered Return URL on the build host. If the user API exchanges the authorization code with Apple, use the same Services ID and Return URL there. [Apple Developer setup](https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web/)

Rebuild after changing either public variable. Exercise Apple login and registration from the deployed HTTPS host, or use an HTTPS staging host with its own registered domain and Return URL.

## Membership payments

Membership checkout uses Razorpay in INR for India and offers PayPal in USD for international customers. The PayPal SDK client ID and environment must match the membership API's PayPal app. Rebuild the frontend after changing `NEXT_PUBLIC_PAYPAL_CLIENT_ID` or `NEXT_PUBLIC_PAYPAL_ENV`.

If PayPal shows a generic checkout error, check the provider error code. `PAYEE_ACCOUNT_LOCKED_OR_CLOSED` means PayPal is rejecting the receiving merchant account. Check the linked live business account in the PayPal Resolution Centre and verify that it can receive payments before retesting live checkout. [PayPal account limitations](https://www.paypal.com/in/cshelp/article/how-do-i-remove-a-limitation-from-my-account-help535)

## Verification

| Change | Check |
| --- | --- |
| Markdown only | Resolve changed local links and run `git diff --check`. |
| TypeScript or UI | Run `npm run lint -- <changed source files>` and `npx --no-install tsc --noEmit --incremental false`. For repository-wide lint, run `npm run lint`. |
| Localized UI | Open the affected route in English and Arabic when changing layout or translated copy. Check narrow and wide layouts, theme variants and loading/error states for the changed surface. |
| Auth, access or mutations | Exercise the affected guest and signed-in paths as applicable with a development account. Verify the follow-up read after a mutation and check denied direct requests to private handlers. |
| Routing, rendering, caching or build config | Run `npm run build` and exercise the affected route with `npm start`. Check public metadata and redirects if URLs changed. |

Use the npm commands from the repository root and quote paths containing brackets or parentheses. If generated Next.js route types are missing or stale, run `npx --no-install next typegen --webpack` before the type check. The build sets `typescript.ignoreBuildErrors`, so run the type check separately. The repository has no test script in `package.json`.

See the [README](README.md) for VPS releases, the [analytics runbook](docs/website-analytics.md) for telemetry, and the [media coverage runbook](docs/media-coverage.md) for the private Sheet integration.
