# Task 6 report — cores dos componentes e linguagem

Status: implementation in progress. Inventory recorded before substitutions.

## Pre-change inventory

The pre-change scan covered runtime `app/`, `components/`, and `features/` TypeScript, TSX, CSS, and SVG files, excluding plans/specs and dependencies. Task 5 commit `2df8f67` was reviewed first; the authenticated mobile screens it migrated were not reworked. The following identity-bearing consumers are in scope for semantic theme tokens:

- `components/lumy/logo.tsx` — SVG mark's fixed plum/cream fills; retain SVG geometry and wordmark.
- `features/auth/components/logout-button.tsx` — fixed slate/highlight/primary hover colors.
- `features/auth/components/forgot-password-form.tsx` — success foreground is status meaning; its fixed pink-tinted success background is identity and will become a theme highlight token.
- `features/establishment-theme/components/identity-fields.tsx` — fixed selection/focus colors in the platform-admin form; use global semantic tokens, leaving scoped theme previews intact.
- `components/ui/button.tsx` — shared default button hover is fixed to the salon primary; resolve through the semantic primary-hover token.
- `app/mobile/(app)/comandas/_components/comandas-list.tsx` — fixed warm gradient stop identified in Task 5 review.
- `app/mobile/(app)/comandas/[id]/_components/add-service-panel.tsx` — fixed warm active row identified in Task 5 review.
- `features/booking/components/step-bar.tsx`, `step-customer.tsx`, `step-professional-datetime.tsx`, `step-review.tsx`, `step-service.tsx`, and `step-success.tsx` — hardcoded salon palette in public booking.
- `features/employee-payments/components/receipt-document.tsx`, `features/employee-payments/components/closure-statement-dialog.tsx`, and `app/api/employee-payments/close/route.ts` — branded colors in a tenant-facing PDF; resolve the fixed theme enum in the client and authenticated server path, then read colors from the fixed catalog.
- `features/dashboard/components/comandas-today.tsx` — fixed violet icon tone; inspect whether it denotes identity or a business category before changing.
- `features/comandas/components/kpi-cards.tsx` — fixed violet KPI tone; inspect whether it is semantic chart/metric accent before changing.

Terminology and metadata candidates from the same inventory:

- `app/layout.tsx`, `app/(auth)/layout.tsx`, `app/(auth)/register/page.tsx`, `features/auth/components/register-form.tsx`, and `features/auth/schemas/register.schema.ts` — metadata/copy/schema messages that assume a salon.
- `app/(dashboard)/clientes/page.tsx`, `app/(dashboard)/funcionarios/page.tsx`, `app/(dashboard)/dashboard/page.tsx`, `app/(dashboard)/perfil/_components/salao-card.tsx`, `features/booking/components/step-success.tsx`, and `app/mobile/(app)/ganhos/_components/request-vale-dialog.tsx` — shared profile/operation copy that assumes a salon.

A second case-insensitive scan extended the identity inventory before the remaining edits: the shared button hover, receipt server/client callers, and tenant dashboard summary copy above. `app/globals.css` and `features/establishment-theme/theme.ts` also need a semantic command-surface token so the existing salon comandas gradient remains exactly `#FFF7ED`, while barbershop receives its coordinated pale teal surface.

Reviewed identity-like candidates intentionally excluded pending business meaning: `features/recepcao/components/command-status-dropdown.tsx` purple means “aguardando pagamento”; `features/catalog/categories/components/categories-page.tsx` colors distinguish category data; `features/catalog/services/components/services-page.tsx` rose denotes promotional prices; `features/employee-payments/components/receipt-document.tsx` paid/pending badge colors denote status; amber/green/red colors throughout app and mobile represent warnings, payment/approval states, and errors; WhatsApp green is a service-brand action. Platform-admin pages/layout, global login, static app icon, and import template example colors remain institution/data artifacts outside tenant surfaces.

## Changes

- Replaced public booking's hardcoded palette in all six flow steps with primary, hover, highlight, border, card, foreground, and muted tokens. The previous gradient avatar now blends primary and decorative colors, and selected/unavailable time states keep their existing meaning.
- Made the shared SVG mark read primary/background CSS variables while retaining its geometry and the wordmark. Changed the shared default-button hover and logout/success states to semantic colors; logout now has a 44px target.
- Replaced the two Task 5 comanda literals with tokens. The command card's salon surface is represented by a semantic theme token that retains its existing `#FFF7ED` color; the barbershop counterpart is a pale teal.
- Changed revenue KPI accents from generic violet to primary. Operational statuses, category colors, promotions, errors, and WhatsApp branding remain status/category/service colors.
- Made receipt PDFs use only the fixed `salon|barbershop` theme catalog. The browser download follows the current document theme; the authenticated close route resolves its salon's stored enum and generates the uploaded PDF with that palette. Database lookup errors and a successful lookup with no salon row both skip optional PDF generation rather than emitting a mismatched salon-branded document; the payment close response remains unchanged. Existing paid/pending status colors are unchanged. No database CSS is consumed.
- Updated metadata and shared registration/profile/operation copy to include barbershops and use establishment/team language.

## Verification

- Read `lumy-design-system/project/RESPONSIVIDADE.md` and installed Next docs for CSS and metadata; this task changes static metadata and token consumers, not routing/rendering APIs.
- `npx tsc --noEmit --incremental false`: passed.
- Focused ESLint across changed TS/TSX files: passed with no output/errors.
- `git diff --check`: passed.
- Final static scan of active app/components/features source found no remaining fixed tenant identity palette in booking or authenticated tenant components. Remaining literals are token/catalog definitions and fallbacks, institutional admin/login screens, the global app icon, or fixed import example data; business status, category, promotion and WhatsApp colors were retained.
- Responsive static inspection: booking choices and primary actions retain >=44px target heights; logout target is 44px; the reviewed mobile comanda row remains >=44px through vertical padding. Existing responsive layouts/menu behavior were not changed; no new tables or horizontal layout were introduced. The 320/768/1024 browser gate could not be completed because this worktree lacks `NEXT_PUBLIC_SUPABASE_URL`, so middleware prevents the app from rendering. No new tests were added or run.
- No database mutation, merge, or push was performed.

## Review fix round

- Independent review found that `.maybeSingle()` can return no row without an error; optional chaining would then select the salon default. Added an explicit no-row guard with a safe `salon_not_found` diagnostic and a local exception caught by the existing optional PDF handler. This does not change the completed payment result or API response.
- TypeScript (`npx tsc --noEmit --incremental false`), focused ESLint for the route, and `git diff --check` passed after this fix.
