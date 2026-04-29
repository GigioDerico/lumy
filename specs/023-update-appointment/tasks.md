# Tasks: Atualizar Agendamento

**Input**: Design documents from `/specs/023-update-appointment/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode executar em paralelo (arquivos diferentes, sem dependências incompletas)
- **[Story]**: User story correspondente (US1, US2, US3)

> **Nota importante**: `employee_id` no body é **UUID interno** (`employees.id`), não `public_id`. A FK `appointments.employee_id` armazena UUID.

---

## Phase 1: Setup

**Purpose**: Verificar estado atual dos arquivos antes da implementação

- [x] T001 Ler `app/api/appointments/route.ts` para confirmar padrão de auth → profile → query builder a ser replicado no handler PUT
- [x] T002 [P] Ler `features/appointments/types.ts` para confirmar tipos existentes (`AppointmentStatus`, `AppointmentListItem`) antes de adicionar `UpdateAppointmentPayload` e `UpdatedAppointment`
- [x] T003 [P] Ler `app/api/employees/[id]/route.ts` para confirmar padrão PUT com Zod `.refine()`, spread condicional e `.maybeSingle()` a ser espelhado

---

## Phase 2: Foundational (Migration — Bloqueante)

**Purpose**: A migration DEVE ser aplicada antes de qualquer teste do handler PUT que retorna `updated_at`

**⚠️ CRÍTICO**: O handler seleciona `updated_at` — sem a coluna a query retorna erro.

- [x] T004 Criar `supabase/migrations/030_appointments_add_updated_at.sql`: `ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();` + trigger `set_updated_at` (mesmo padrão da migration 027 de employees)
- [x] T005 Aplicar a migration via `supabase db push` e confirmar que a coluna `updated_at` aparece em `appointments`

---

## Phase 3: User Story 1 — Atualizar Campos de um Agendamento (P1)

**Goal**: Admin/recepcionista autenticado atualiza `status`, `notes`, `start_time` ou `employee_id` de um agendamento e recebe 200 com os dados atualizados.

**Independent Test Criteria**:
- `PUT /api/appointments/{id}` com `{"status": "Confirmado"}` → 200 com campos atualizados e `updated_at`
- `PUT /api/appointments/{id}` com `{}` → 400 `validation_error`
- `PUT /api/appointments/{id}` sem auth → 401
- `PUT /api/appointments/{id-outro-salao}` → 404
- `PUT /api/appointments/{id}` com `{"start_time": "..."}` → 200 com `end_time` recalculado

### Tipos

- [x] T006 [P] [US1] Adicionar em `features/appointments/types.ts`: `UpdateAppointmentPayload { start_time?: string; employee_id?: string; status?: AppointmentStatus; notes?: string | null }` e `UpdatedAppointment { id: string; start_time: string; end_time: string; employee_id: string; status: AppointmentStatus; notes: string | null; updated_at: string }`

### Route Handler

- [x] T007 [US1] Criar `app/api/appointments/[id]/route.ts` com `export async function PUT(request, { params })`: (1) parse `ParamsSchema = z.object({ id: z.string().uuid() })` → 400; (2) auth via `createServerClient` → 401; (3) parse body `UpdateAppointmentSchema` com `.refine()` ao menos um campo → 400; (4) profile via `createServiceRoleClient` → 401/403 (aceita: admin, receptionist, professional); (5) buscar agendamento atual com nested select `services(duration_minutes)` WHERE `id = appointmentId AND salon_id = profile.salon_id AND deleted_at IS NULL` → 404 se não encontrado; (6) montar `updateData` com spread condicional dos campos presentes; se `start_time` ou `employee_id` presentes → calcular `end_time = new Date(effectiveStartTime).getTime() + duration_minutes * 60_000`; (7) UPDATE com `.select("id, start_time, end_time, employee_id, status, notes, updated_at").maybeSingle()` → 404 se não encontrado; (8) retornar 200 com `UpdatedAppointment`

### Hook React Query

- [x] T008 [P] [US1] Criar `features/appointments/hooks/use-update-appointment.ts` com `useUpdateAppointment(appointmentId: string)` usando `useMutation` do React Query v5: `mutationFn` chama `fetch("/api/appointments/" + appointmentId, { method: "PUT", body: JSON.stringify(payload) })`; trata !ok com throw; `onSuccess` invalida queries `["appointments"]`

### Index e Integração

- [x] T009 [P] [US1] Adicionar em `features/appointments/index.ts`: `export { useUpdateAppointment } from "./hooks/use-update-appointment"` e nos tipos: `UpdateAppointmentPayload`, `UpdatedAppointment`

---

## Phase 4: User Story 2 — Detectar e Rejeitar Conflito de Horário (P2)

**Goal**: Ao alterar `start_time` ou `employee_id`, o sistema verifica sobreposição com outros agendamentos ativos do mesmo funcionário e rejeita com 409 se houver conflito.

**Independent Test Criteria**:
- `PUT` com `start_time` sobreposto ao de outro agendamento do mesmo funcionário → 409 `appointment_conflict`
- `PUT` com `start_time` sem sobreposição → 200
- `PUT` apenas com `status` (sem mudança de horário) → 200 sem verificação de conflito
- Conflito com o próprio agendamento (mesmo id) → não conta → 200

### Handler — lógica de conflito

- [x] T010 [US2] Adicionar em `app/api/appointments/[id]/route.ts` a verificação de conflito ANTES do UPDATE: se body tem `start_time` ou `employee_id` → (1) `effectiveStartTime = body.start_time ?? appointment.start_time`; `effectiveEmployeeId = body.employee_id ?? appointment.employee_id`; (2) query `appointments` WHERE `employee_id = effectiveEmployeeId AND deleted_at IS NULL AND status != 'Cancelado' AND id != appointmentId AND start_time < newEndTime AND end_time > effectiveStartTime` LIMIT 1; (3) se resultado → retornar 409 `{ error: "appointment_conflict", details: "funcionário já possui agendamento neste horário" }`

---

## Phase 5: User Story 3 — Restrição de Acesso para Profissional (P3)

**Goal**: Profissional autenticado só pode atualizar `status` e `notes` dos seus próprios agendamentos; `start_time` e `employee_id` resultam em 403; agendamento de outro funcionário resulta em 403.

**Independent Test Criteria**:
- Profissional com `{"status": "Finalizado"}` no próprio agendamento → 200
- Profissional com `{"start_time": "..."}` → 403 `forbidden_field`
- Profissional tentando editar agendamento de outro → 403

### Handler — restrição de profissional

- [x] T011 [US3] Adicionar em `app/api/appointments/[id]/route.ts` dois blocos de validação de role: (A) logo após o parse do body: se `profile.role === "professional"` E body tem `start_time` ou `employee_id` → retornar 403 `{ error: "forbidden_field", details: "profissional não pode alterar start_time ou employee_id" }`; (B) após buscar o agendamento: se `profile.role === "professional"` → buscar `employees.id` WHERE `user_id = user.id AND salon_id = profile.salon_id AND deleted_at IS NULL` → se `appointment.employee_id !== ownEmp.id` → retornar 403 `{ error: "forbidden" }`

---

## Phase 6: Polish & Cross-Cutting Concerns

- [x] T012 [P] Adicionar em `app/api/appointments/[id]/route.ts` a validação de `appointment_not_editable`: após buscar o agendamento, se body tem `start_time` ou `employee_id` E `appointment.status` é `"Cancelado"` ou `"Finalizado"` → retornar 422 `{ error: "appointment_not_editable", details: "agendamentos Cancelados ou Finalizados não podem ter horário ou funcionário alterados" }`
- [x] T013 [P] Adicionar em `app/api/appointments/[id]/route.ts` a validação de `employee_not_found`: se body tem `employee_id` → SELECT `id` de `employees` WHERE `id = body.employee_id AND salon_id = profile.salon_id AND deleted_at IS NULL` → se não encontrado → retornar 422 `{ error: "employee_not_found" }`
- [x] T014 Verificar tipagem TypeScript: `npx tsc --noEmit` sem erros; confirmar sem `any` implícito em `route.ts`, `use-update-appointment.ts` e `types.ts`
- [ ] T015 Testar manualmente os 14 cenários do `quickstart.md`

---

## Dependencies

```
T001 ──┐
T002 ──┼──▶ T004 ──▶ T005 (migration aplicada)
T003 ──┘                 │
                         ▼
         T006 [P] ──▶ T007 ──▶ T010 (conflito) ──▶ T011 (professional)
         T008 [P] ──┘                                      │
         T009 [P] ──┘                                      ▼
                                              T012 [P] ─┐
                                              T013 [P] ─┤
                                                        ▼
                                              T014 ──▶ T015
```

## Parallel Execution

```
[T001] Ler appointments/route.ts   [T002] Ler types.ts   [T003] Ler employees/[id]/route.ts
              ↓                           ↓                         ↓
         [T004] Migration 030
                    ↓
              [T005] supabase db push
                    ↓
    [T006] types.ts [P]    [T007] handler PUT    [T008] hook [P]    [T009] index.ts [P]
                                   ↓
                            [T010] conflito de horário
                                   ↓
                            [T011] restrição profissional
                                   ↓
                    [T012] not_editable [P]    [T013] employee_not_found [P]
                                   ↓
                    [T014] type check  →  [T015] testes manuais
```

## Implementation Strategy

**Bloqueante**: T004–T005 (migration 030) devem ser concluídas antes de qualquer teste do PUT.  
**MVP**: T001–T009 entrega handler funcional para US1 (atualização básica) sem conflito e sem restrição de profissional.  
**US2 (conflito)**: T010 — adiciona verificação de sobreposição de horário.  
**US3 (profissional)**: T011 — adiciona restrição de role.  
**Validação**: T012–T015 antes do PR (edge cases + type check + testes manuais).

**Estimativa total**: ~2h (conforme spec original).
