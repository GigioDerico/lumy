# Tasks: Operação de Recepção

**Input**: Design documents from `specs/044-operacao-recepcao/`
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: Tests are NOT explicitly requested in this feature specification. No test tasks are included.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Install shared dependencies and configure cross-cutting concerns needed by all user stories.

- [x] T001 Install `sonner` toast library: `pnpm add sonner`
- [x] T002 Add `<Toaster />` component to `app/layout.tsx` inside the providers tree

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [x] T003 Create Supabase migration `supabase/migrations/{next}_add_arrived_at_to_appointments.sql` adding `arrived_at timestamptz NULL` to `public.appointments`
- [ ] T004 Apply migration locally with `supabase db reset` and verify column exists
- [x] T005 [P] Create feature directory structure: `features/recepcao/{components,hooks,lib}/`, `features/recepcao/types.ts`, `features/recepcao/index.ts`
- [x] T006 [P] Define reception types in `features/recepcao/types.ts` (`RecepcaoAppointment`, `OperationalStatus`, `RecepcaoSummary`, `RegistrarChegadaPayload`, `RegistrarChegadaResponse`)

**Checkpoint**: Foundation ready — database schema updated, feature skeleton created, types defined.

---

## Phase 3: User Story 1 — Visualizar Tela Operacional de Recepção (Priority: P1) 🎯 MVP

**Goal**: Expose `GET /api/operacao/recepcao` and render the operational reception view with today's appointments, customer info, service, professional, time, and operational status.

**Independent Test**: Authenticate as `admin` or `receptionist`, open `/recepcao`, and verify the GET endpoint returns 200 with `appointments` array and `summary` object scoped to the current salon.

### Implementation for User Story 1

- [x] T007 [P] [US1] Implement `GET /api/operacao/recepcao` route handler in `app/api/operacao/recepcao/route.ts` (auth, role check 403, salon scoping, day bounds SP, join customers/services/employees, compute summary; include ALL statuses — Finalizado/Cancelado with visual distinction handled by UI; order by `start_time` ASC)
- [x] T008 [P] [US1] Create `use-recepcao.ts` TanStack Query hook in `features/recepcao/hooks/use-recepcao.ts` (calls GET endpoint, query key `["recepcao", "today"]`)
- [x] T009 [US1] Create `recepcao-page.tsx` page component in `features/recepcao/components/recepcao-page.tsx` (imports hook, renders KPI summary cards + appointment list; apply reduced opacity/disabled badge style for `Finalizado` and `Cancelado` items)
- [x] T010 [US1] Wire `app/(dashboard)/recepcao/page.tsx` to render `<RecepcaoPage />` (replace existing mock content)

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently. The `/recepcao` page loads today's appointments.

---

## Phase 4: User Story 2 — Registrar Chegada de Cliente (Priority: P1)

**Goal**: Expose `POST /api/operacao/recepcao/chegada` to mark a client as arrived, with idempotent behavior, and update the UI immediately with toast confirmation.

**Independent Test**: Authenticate as `receptionist`, call `POST /api/operacao/recepcao/chegada` with a valid `appointment_id`, verify `arrived_at` is set and the response shape matches the contract. Retry the same call and verify idempotency (200 with existing timestamp, no duplicate).

### Implementation for User Story 2

- [x] T011 [P] [US2] Implement `POST /api/operacao/recepcao/chegada` route handler in `app/api/operacao/recepcao/chegada/route.ts` (Zod validation, auth, role check, existence/salon/soft-delete validation; accept `Confirmado` and `Pendente`; block `Cancelado`; idempotent UPDATE `arrived_at = now() WHERE arrived_at IS NULL`, return updated appointment)
- [x] T012 [P] [US2] Create `use-registrar-chegada.ts` mutation hook in `features/recepcao/hooks/use-registrar-chegada.ts` (TanStack `useMutation`, invalidates `["recepcao", "today"]` on success, surfaces errors)
- [x] T013 [US2] Create `registrar-chegada-button.tsx` component in `features/recepcao/components/registrar-chegada-button.tsx` (accepts `appointment_id`, uses mutation, shows loading/disabled states, minimum 44x44px touch target)
- [x] T014 [US2] Integrate arrival button and toast feedback into `features/recepcao/components/recepcao-page.tsx` (inline button per appointment card, `sonner` toast on success/error, optimistic UI update without full page reload)
- [x] T014a [P] [US2] Implement `DELETE /api/operacao/recepcao/chegada` route handler in `app/api/operacao/recepcao/chegada/route.ts` (auth, role check, validate appointment exists/salon/soft-delete; block if `Finalizado` or `Cancelado`; idempotent UPDATE `arrived_at = NULL WHERE arrived_at IS NOT NULL`, return updated appointment)
- [x] T014b [P] [US2] Create `use-desfazer-chegada.ts` mutation hook in `features/recepcao/hooks/use-desfazer-chegada.ts` (TanStack `useMutation`, invalidates `["recepcao", "today"]`, surfaces errors)
- [x] T014c [P] [US2] Create `desfazer-chegada-button.tsx` component in `features/recepcao/components/desfazer-chegada-button.tsx` (accepts `appointment_id`, uses mutation, shows loading/disabled states, touch target >= 44x44px)
- [x] T014d [US2] Integrate desfazer button into `features/recepcao/components/recepcao-page.tsx` (show only when `arrived_at` is set and appointment is not `Finalizado`/`Cancelado`)

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently. Chegada registration and undo update the card immediately.

---

## Phase 5: User Story 3 — Experiência Responsiva da Recepção (Priority: P2)

**Goal**: Ensure the reception page adapts to all breakpoints: stacked cards on mobile (320px), 2-column layout on tablet (768px), and grid on desktop (1024px+), with the arrival action always accessible.

**Independent Test**: Open `/recepcao` in browser DevTools at 320px, 768px, and 1024px+; verify no horizontal overflow, arrival button visible and clickable with touch target >= 44px, and information hierarchy preserved.

### Implementation for User Story 3

- [x] T015 [P] [US3] Create `recepcao-card.tsx` in `features/recepcao/components/recepcao-card.tsx` (mobile-first single-column card: customer, phone, service, professional, time, status badge, arrival button; text >= 14px)
- [x] T016 [P] [US3] Create `recepcao-list.tsx` in `features/recepcao/components/recepcao-list.tsx` (tablet layout: 2-column grid `md:grid-cols-2`, same card content, no information loss)
- [x] T017 [P] [US3] Create `recepcao-grid.tsx` in `features/recepcao/components/recepcao-grid.tsx` (desktop layout: 3-column grid `lg:grid-cols-3`, improved spacing, full info visible)
- [x] T018 [US3] Compose responsive layout switch in `features/recepcao/components/recepcao-page.tsx` (render card/list/grid based on breakpoint using Tailwind responsive classes, NOT conditional rendering)
- [x] T019 [P] [US3] Create `recepcao-skeleton.tsx` in `features/recepcao/components/recepcao-skeleton.tsx` (responsive skeleton mirroring the card layout for loading states)
- [x] T019a [US3] Apply differentiated visual treatment for `Finalizado` and `Cancelado` appointments across all responsive components (reduced opacity, muted badge colors, disabled arrival/undo actions)

**Checkpoint**: All user stories should now be independently functional and the UI is fully responsive.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories and final validation gates.

- [ ] T020 [P] Validate responsive breakpoints manually at 320px, 768px, and 1024px+; confirm no horizontal overflow on `lumy-design-system/project/RESPONSIVIDADE.md` checklist
- [ ] T021 [P] Verify arrival button touch target >= 44x44px on mobile (inspect element / DevTools)
- [ ] T022 [P] Verify RLS isolation: ensure `GET` and `POST` endpoints return 404 (not 403) for cross-salon `appointment_id` attempts to prevent enumeration
- [ ] T023 [P] Verify error handling consistency: malformed UUID, cancelled appointment, soft-deleted appointment, and unauthenticated requests all return the expected status codes and error payloads per contracts
- [ ] T024 Run `quickstart.md` validation checklist (load page as admin, receptionist, unauthenticated; test empty day; test successful arrival; test idempotency)
- [x] T025 Update `features/recepcao/index.ts` barrel export to expose all public components and hooks

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories
- **User Stories (Phase 3–5)**: All depend on Foundational phase completion
  - US1 and US2 are both P1 and can be worked on in parallel after foundation
  - US3 (P2) can also start in parallel with US1/US2 once the base page component exists, or sequentially after
- **Polish (Phase 6)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2). No dependencies on other stories. Delivers MVP.
- **User Story 2 (P1)**: Can start after Foundational (Phase 2). Integrates with US1 via the shared `recepcao-page.tsx` but the endpoint and hook are independently testable. Includes both registrar and desfazer chegada.
- **User Story 3 (P2)**: Can start after US1 core page component exists (T009). Builds responsive shells around the data already fetched.

### Within Each User Story

- Endpoint/handler before hook
- Hook before component integration
- Core layout before responsive variants
- Story complete before moving to next priority

### Parallel Opportunities

- All Setup tasks (T001, T002) can run in parallel
- All Foundational tasks (T003–T006) can run in parallel after T001/T002
- Once Foundational is done:
  - T007, T011, T014a (endpoints) can be implemented in parallel
  - T008, T012, T014b (hooks) can be implemented in parallel after their respective endpoints
  - T013, T014c (buttons) can be built in parallel
  - T015, T016, T017, T019 (responsive shell components) can be built in parallel
- All Polish tasks (T020–T025) can run in parallel after implementation is complete

---

## Parallel Example: User Story 1

```bash
# Launch endpoint and hook together (hook depends on endpoint contract, not file):
Task: "Implement GET /api/operacao/recepcao in app/api/operacao/recepcao/route.ts"
Task: "Create use-recepcao.ts hook in features/recepcao/hooks/use-recepcao.ts"

# Then wire page:
Task: "Create recepcao-page.tsx in features/recepcao/components/recepcao-page.tsx"
Task: "Wire app/(dashboard)/recepcao/page.tsx to render RecepcaoPage"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1 (GET endpoint + basic page rendering)
4. **STOP and VALIDATE**: Test User Story 1 independently — load `/recepcao` and verify appointments list
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 → Test independently (POST chegada + toast + UI update) → Deploy/Demo
4. Add User Story 3 → Test independently (responsive breakpoints) → Deploy/Demo
5. Run Polish phase → Final validation → Deploy/Demo
6. Each story adds value without breaking previous stories

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: US1 (GET endpoint + page shell)
   - Developer B: US2 (POST endpoint + mutation + button)
   - Developer C: US3 (responsive card/list/grid components + skeleton)
3. Integrate all pieces in `recepcao-page.tsx`
4. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
