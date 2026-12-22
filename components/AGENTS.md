# Components and styling

- Start in the feature folder. Reuse established elements from `ui/` or `shared/` when they fit. Use `layout/` and `providers/` for app shell and context changes.
- Use `bg-background` and `text-foreground` or the corresponding CSS variables for structural surfaces. Follow tokens in `../app/globals.css`. Match nearby wrappers and spacing, and use Font Awesome classes for standard icons.
- Keep the client boundary around components that need state, event handlers or browser APIs. Keep secrets and server-only modules behind the server boundary. Pass minimal serializable data.
- Keep skeleton and final content aligned in width, spacing and grid. Check affected UI at narrow and wide widths, in light and dark themes, and in Arabic where layout or translated copy changes.
- Follow the containing feature's existing pending, error and success states. For an existing optimistic mutation, preserve its error recovery and server revalidation.
