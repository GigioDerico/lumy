# SDD ledger — plan: docs/superpowers/plans/2026-10-02-temas-estabelecimento.md

## Preflight scan (2026-10-02)

| Tasks / scope | Shared file or interface | Finding |
|---|---|---|
| 1 ↔ 3, 4, 5, 6 | ThemeBoundary and CSS tokens | Producers in Task 1; components consume semantic tokens in Tasks 3-6. Maintain old token defaults while introducing scopes. |
| 3 ↔ 4 | IdentityFields | Task 3 produces typed shared form fields; Task 4 consumes. Keep props from the plan. |
| 2 ↔ 3 | new registration RPC and salon fields | Task 2 produces RPC and persisted enums; Task 3 sends the exact values. Ensure RPC validates before inserting Auth-owned profile linkage and transaction rollback includes the legacy RPC call. |
| 2 ↔ 5 | public_get_salon / PublicSalonResponse | Task 2 extends `salon`; Task 5 types and resolves these fields. Preserve the currently deployed RPC body and grants. |
| 1 ↔ 5 | document theme synchronization | Task 1 provides isolated boundary and owner-aware sync; Task 5 mounts it only in tenant layouts. Previews do not mount the document sync. |
| 5 ↔ 6 | tenant scopes and colors | Task 5 applies scope; Task 6 migrates hardcoded colors. Never replace semantic status colors. |
| 2, 3, 4 | admin identity authorization | Task 2 protects database writes; Tasks 3 and 4 still enforce server-side platform admin authorization. Keep salon admin update of name working. |

| Task | Self-consistency scan | Finding / ruling |
|---|---|---|
| 1 | Files match its interfaces | Use document sync ownership tokens to avoid stale cleanup; preview uses boundary only. |
| 2 | Migration adds fields and RPC; public RPC is separate | New RPC calls legacy registration inside one transaction; ensure exact current signature and SECURITY DEFINER search_path. |
| 3 | Schema, form and server action agree | Normalize absent FormData fields before Zod; reject empty/unknown enum. |
| 4 | Schema, action, details page agree | `.single()` distinguishes missing row from success; revalidation targets literal details and layout patterns with `type: 'layout'`. |
| 5 | Session/page/API interfaces align | Dashboard already queries salon for status/name; add theme there. Mobile layout owns authenticated mobile theme; root mobile layout remains institutional. |
| 6 | File list is intentionally open | Inventory with `rg`; record touched surfaces. Include root layout Toaster through document sync; do not recolor platform admin. |
| 7 | Validation and delivery match global constraints | Exercise in local/isolated DB and browser, then apply only this migration to Lumy production before code publication. No tests are added per developer rule unless requested. |

Ruling: Implement and verify in an isolated feature worktree because the current checkout is `main`; this follows the user-selected subagent workflow and avoids touching the shared branch. Cost if wrong: worktree cleanup/rebase.

Ruling: No new automated test files; use typecheck, lint, targeted SQL permission probes, and browser verification. Developer instruction prohibits adding/running tests unless requested. Cost if wrong: regression confidence depends on manual probes and review.

Ruling: Production migration is a deployment step after local validation; do not create/update production salons to test permissions. Cost if wrong: theme feature cannot be exercised against production data until migration rollout.

Task 1: complete (commits `64ee841..c186b84`, review clean after one fix round). Catalog, nested CSS scope, owner-aware document sync and semantic tokens are implemented. Fix round addressed semantic accent text and chart-3 contrast; five chart series in each theme meet 3:1 on white.

Task 1: Ruling: Salão muted text `#667085` on old muted surface `#F6F2EF` computes to 4.47:1; preserve exact approved palette, and in Task 6 do not place muted foreground text on that surface. Use foreground/primary token or a light surface there. Cost if wrong: one pair in the migrated UI may miss WCAG 4.5:1 until the consumer audit catches it.

Ruling: Current `profiles: update own` and salon-admin profile policies permit `is_platform_admin` mutation in the authenticated Data API. Task 2 therefore also protects the persisted platform-admin flag with a service_role-only-change trigger; without this, salon/theme guards trusting that profile flag can be bypassed by self-promotion. Cost if wrong: legitimate future platform-admin delegation through authenticated Data API will require a service-only server action.

Ruling: Remote `profiles` column grants confirm authenticated UPDATE includes `is_platform_admin`, `user_id`, and `is_active`; deployed policies are own-profile and same-salon-admin updates. The profile guard therefore also rejects non-service_role changes to `user_id` or `is_active` whenever OLD or NEW is a platform-admin profile. Cost if wrong: changing platform-admin ownership or activation requires the service-role admin path, including legitimate future delegation/recovery.

Task 2: implementer committed `e490f57` plus security fix `49ae4b8` (schema defaults/checks, private triggers, service-only registration RPC, public booking fields; profile owner/active guard). Independent security review accepted. Static SQL review, public RPC parity source comparison, remote policy/grant queries and whitespace checks passed; local database execution unavailable (Docker/Podman missing). Production untouched.

Task 3: implementer committed `783e3bd` (company type/theme selection, palette preview and six-argument registration RPC), `fd15c0a` (safe error logs), and `2845b74` (preserve users on ambiguous registration). Independent review finding fixed: only a received PostgreSQL SQLSTATE error or `PGRST202` (function not invoked) triggers Auth compensation; thrown/network status-zero, other errors without proven rollback, and missing/null/malformed success data preserve Auth and require operator inspection. Typecheck, focused ESLint and diff check passed. Existing module-seed recovery preserved. Static responsive inspection covers 320/768/1024; browser verification unavailable. No tests added/run per instruction.

Task 4: complete; commit `6fbca8f` implements typed salon identity loading, edit form, schema, and platform-admin server action. Independent review accepted. Typecheck, focused ESLint, and diff check passed. Responsive layout is statically inspected at 320/768/1024; no browser/database mutation or tests were run.

Ruling: Task 5 also migrated hardcoded colors in the authenticated mobile UI to semantic theme tokens. The mobile screen components use the shared theme boundary; changing only the background or navigation would leave the barbershop experience partially salon-colored. Cost if wrong: this widened Task 5's UI diff but prevents obvious cross-palette inconsistencies before Task 6's remaining desktop surfaces.

Task 5: complete; commits `2df8f67` and `2af75ee` apply scoped themes to tenant dashboard, authenticated mobile, and public booking, with session refresh and accessible viewport behavior. Independent review accepted. TypeScript, ESLint, diff-check passed (one existing unused `searchParams` warning). Browser rendering remains unverified because `NEXT_PUBLIC_SUPABASE_URL` is unavailable in the worktree. Reviewer found two fixed warm tones for Task 6 inventory: mobile comandas gradient and add-service panel active state.

Task 6: implementation committed as `0377db8`, pending independent review. Migrated public booking, SVG logo, shared button/auth states, tenant PDF, mobile comanda tones, and revenue accents to fixed semantic theme tokens; updated shared registration/profile/operation wording and metadata. Salon comandas gradient is preserved through a semantic `commandSurface` token; barbershop gets a pale teal surface. Business status/category/service colors remain unchanged. Review fix: explicitly fail PDF generation when `.maybeSingle()` returns no salon row, with a safe diagnostic; payment close behavior remains unchanged. TypeScript, focused ESLint, `git diff --check`, and static identity scan passed. Responsive browser verification remains blocked by missing `NEXT_PUBLIC_SUPABASE_URL`; no tests or DB changes.
