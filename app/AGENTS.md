# App Router

- User-facing pages live under `[lang]/`. The homepage is `[lang]/(home)/page.tsx`. Route groups such as `(home)`, `(listing)` and `(main)` are omitted from the URL. Start at the route and check the closest layout, loading state and metadata.
- Preserve locale prefixes on links and redirects. Use `[lang]/dictionaries.ts` and update the matching keys in `../locales/` for English, Arabic, Chinese and French when adding translated copy. Check Arabic direction and layout.
- Keep server data reads and metadata in Server Components. Use Client Components for interactivity and pass only the serializable props the UI needs. Read [the component instructions](../components/AGENTS.md) when editing page UI.
- Give new async pages a `loading.tsx` matching the content width, spacing and grid. For a standard catalog layout, compare `[lang]/category/[slug]/(main)/page.tsx` and its sibling skeleton.
- Put a browser-triggered mutation in the existing feature action under `actions/` or its existing Route Handler. Reuse the service layer and follow [the API and session rules](../lib/AGENTS.md) at each protected server entry point.
- For public URL changes, check canonical URLs, language alternates, JSON-LD, sitemap and redirect behavior as applicable. For private pages and handlers, preserve indexing and access restrictions.
