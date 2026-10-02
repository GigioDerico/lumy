# Task 5 report — resolução nas três superfícies

Status: implemented; awaiting independent review. No migration was applied to production and no merge/push was performed.

## Changes

- Added a server-only, request-deduplicated `getEstablishmentTheme(salonId)` lookup. The salon ID is an explicit cache key; database errors log only the technical code and are rethrown, while a missing/unknown theme falls back to salon.
- The dashboard reuses its existing salon query for `visual_theme`, then scopes CSS tokens and mounts document sync plus pathname/visibility refresh. Mobile authenticated routes load by the session salon ID and mount the same boundary, document sync and refresh behavior.
- `ThemeRefresh` skips initial mount, coalesces rapid pathname changes, refreshes once for the final path, and refreshes on returning to a visible tab. It uses `router.refresh()` to preserve unaffected client and browser state.
- `PublicSalonResponse.salon` now types `business_type` and `visual_theme`. Public booking renders the server-loaded theme and follows the public-salon query's theme if its refetch returns a newer value. The public API route already returned the extended RPC object and needed no code change.
- The mobile in-app background now sits inside the authenticated server-rendered theme scope. Mobile headers, navigation and tenant UI colors use semantic tokens. Browser `theme-color` follows the tenant; manifest and install icons remain institutional. Mobile viewport zoom is accessible (`maximumScale: 5`, `userScalable: true`). Admin and auth surfaces are explicitly scoped to the salon/institution palette.

## Verification

- Read `lumy-design-system/project/RESPONSIVIDADE.md` and installed Next docs for layouts, viewport, caching, and `router.refresh()`.
- Responsive static inspection: tenant background and contents are scoped at all widths; existing dashboard menu remains unchanged and its controls are at least 44px; mobile bottom-navigation controls remain 56px tall. The mobile surface has no tables, and no new horizontal layout was introduced.
- Attempted browser inspection at 320px, 768px and 1024px. The worktree has no `NEXT_PUBLIC_SUPABASE_URL`, so middleware returned a 500 before the login/app could render. The observed error page had no overflow, but this does not validate the app. Authenticated mobile, dashboard, and booking rendering therefore remain unverified in a browser; database migration/schema availability is also unverified locally.
- `npx tsc --noEmit --incremental false`: passed.
- Focused ESLint: zero errors; one pre-existing warning in `app/mobile/(app)/ganhos/_components/period-filter.tsx` for unused `searchParams`.
- `git diff --check`: passed.
- No tests added or run, as instructed.
