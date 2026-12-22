<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# AgriGuru Online

Localized agriculture trading and editorial frontend built with the Next.js App Router, React, TypeScript, Tailwind CSS and npm.

## Start with the feature

1. Check `git status --short`. Use `rg` to locate the route, component, endpoint or translation key named in the request.
2. Trace the affected entry point to its component, action, service or dictionary. Read the nearest working sibling when establishing a pattern. Search generated output or dependencies only for a specific reason.
3. Use the [architecture map](docs/architecture.md) when ownership is unclear and the [development guide](DEVELOPMENT.md) for setup or verification. Read the installed Next.js guide for the API or convention you are changing.
4. Make a focused change using existing helpers and callers. Preserve URL, payload, session and locale behavior unless the task changes that contract. Update the relevant doc if the contract or workflow changes.

## Where to start

- Pages, route handlers and Server Actions → [app/AGENTS.md](app/AGENTS.md)
- Shared and feature UI → [components/AGENTS.md](components/AGENTS.md)
- API clients, session and caching → [lib/AGENTS.md](lib/AGENTS.md)

For changes across those boundaries, read the matching instructions for each area. Use `.env.example` and named config references to find environment settings. Keep real credentials and tokens out of diffs and logs.

## Verify the change

- Run `npm run lint -- <changed source files>` and, for TypeScript changes, `npx --no-install tsc --noEmit --incremental false`. The production build skips TypeScript checking.
- Check the affected route or action through its normal entry point. Use a production build when changing routing, rendering, build config or caching behavior that depends on production mode.
- Review the diff and run `git diff --check`. Report actual checks, failures and flows that could not be exercised.
