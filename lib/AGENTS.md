# Services, sessions and data

- Start with the domain service in `api/`. Reuse `api/fetcher.ts` and the base URL helpers in `api-utils.ts`. Keep environment-specific API origins in configuration and secrets on the server.
- Follow the existing response normalization and keep caller contracts intact, including supported legacy data shapes. Preserve status handling, timeouts and retry behavior when modifying requests.
- Use `getValidAuthToken()` in `auth-token.ts` for server session resolution. Preserve localized login redirects for protected pages such as profile. Verify authorization at protected actions and Route Handlers, and pass the resolved token through the existing authenticated service. A proxy redirect or the presence of a cookie alone is insufficient for authorization.
- Keep user-specific fetches and mutations out of shared public caches. Trace the current fetch policy, any service-level memoization and the action's invalidation before modifying a cache. Cache Components is disabled in `../next.config.ts`.
- After changing a mutation, check the follow-up read in the affected view. For watchlist changes inspect `revalidate-watchlist.ts`. For site URL or indexing changes inspect `seo-policy.ts`.
