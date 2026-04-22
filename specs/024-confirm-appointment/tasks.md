# Tasks: Confirmar Agendamento

**Input**: Design documents from `/specs/024-confirm-appointment/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode executar em paralelo (arquivos diferentes, sem dependências incompletas)
- **[Story]**: User story correspondente (US1)

---

## Phase 1: Setup

**Purpose**: Validar contexto atual do módulo de agendamentos antes da implementação

- [ ] T001 Ler `app/api/appointments/route.ts` e `app/api/appointments/[id]/route.ts` para confirmar padrões de autenticação, autorização por role e isolamento por `salon_id`
- [ ] T002 [P] Ler `features/appointments/types.ts` e `features/appointments/index.ts` para confirmar onde adicionar e exportar `ConfirmAppointmentResponse`
- [ ] T003 [P] Revisar `supabase/migrations/006_create_appointments_tables.sql`, `supabase/migrations/029_appointments_add_notes.sql` e `supabase/migrations/030_appointments_add_updated_at.sql` para garantir compatibilidade da migration de `public_id`

---

## Phase 2: Foundational (Blocking)

**Purpose**: Entregar estrutura de banco necessária para `:id` público

**⚠️ CRÍTICO**: A implementação da US1 depende da migration de `public_id` em `appointments`

- [ ] T004 Criar `supabase/migrations/031_appointments_add_public_id.sql` adicionando `public_id integer GENERATED ALWAYS AS IDENTITY` e índice único `appointments_public_id_idx`
- [ ] T005 Aplicar migrations pendentes com `supabase db push` garantindo que `supabase/migrations/031_appointments_add_public_id.sql` foi executada

**Checkpoint**: `appointments.public_id` disponível e único

---

## Phase 3: User Story 1 - Confirmar Agendamento Pendente (Priority: P1) 🎯 MVP

**Goal**: Permitir confirmação de agendamento via `PATCH /api/appointments/:id/confirm` com regras de estado e permissão.

**Independent Test**: Com usuário autorizado e agendamento elegível, `PATCH /api/appointments/:id/confirm` retorna `200` com `id,status,updated_at`; casos inválidos retornam `400/401/403/404/422` conforme contrato.

### Implementation for User Story 1

- [ ] T006 [P] [US1] Adicionar `ConfirmAppointmentResponse` em `features/appointments/types.ts` com campos `id`, `status`, `updated_at`
- [ ] T007 [P] [US1] Exportar `ConfirmAppointmentResponse` em `features/appointments/index.ts`
- [ ] T008 [US1] Criar `app/api/appointments/[id]/confirm/route.ts` com `PATCH` validando `params.id` por `z.coerce.number().int().min(1)` e retornando `400 validation_error` para id inválido
- [ ] T009 [US1] Implementar em `app/api/appointments/[id]/confirm/route.ts` autenticação via `createServerClient`, carga de profile com `createServiceRoleClient` e autorização de roles (`admin`, `receptionist`, `professional`) com retornos `401/403`
- [ ] T010 [US1] Implementar em `app/api/appointments/[id]/confirm/route.ts` busca do agendamento por `public_id + salon_id + deleted_at IS NULL` e regra do `professional` confirmar apenas agendamentos próprios (`appointments.employee_id` vinculado ao usuário)
- [ ] T011 [US1] Implementar em `app/api/appointments/[id]/confirm/route.ts` regra de transição: status atual `Confirmado`/`Finalizado` retorna `422 { error: "invalid_status_transition" }`; status `Cancelado` permanece elegível
- [ ] T012 [US1] Implementar em `app/api/appointments/[id]/confirm/route.ts` o update para `status = 'Confirmado'` e retorno `200` com `{ id: public_id, status, updated_at }`, mantendo `500 internal_error` para falhas inesperadas

**Checkpoint**: Endpoint de confirmação funcional e aderente ao contrato

---

## Phase 4: Polish & Cross-Cutting Concerns

**Purpose**: Garantir estabilidade técnica e aderência ao contrato funcional

- [ ] T013 Executar `npm run build` e corrigir eventuais erros de tipagem relacionados a `app/api/appointments/[id]/confirm/route.ts` e `features/appointments/types.ts`
- [ ] T014 Validar manualmente os cenários de `specs/024-confirm-appointment/quickstart.md` (sucesso por role, 400, 401, 403, 404, 422 e confirmação de `Cancelado`)
- [ ] T015 Revisar consistência final de `specs/024-confirm-appointment/contracts/api.md` com a implementação do endpoint

---

## Dependencies

```text
T001 ──┐
T002 ──┼──▶ T004 ──▶ T005 (migration aplicada)
T003 ──┘                 │
                         ▼
             T006 [P] ──┐
             T007 [P] ──┤
                         ▼
                      T008 ─▶ T009 ─▶ T010 ─▶ T011 ─▶ T012 ─▶ T013 ─▶ T014
                                                                └────▶ T015
```

## Parallel Opportunities

- `T002` e `T003` podem rodar em paralelo na fase de setup.
- `T006` e `T007` podem rodar em paralelo após a base da migration.
- `T015` pode rodar em paralelo ao fechamento de `T014` após build verde.

---

## Parallel Example: User Story 1

```bash
# Após migration aplicada:
Task: "T006 [P] [US1] Adicionar ConfirmAppointmentResponse em features/appointments/types.ts"
Task: "T007 [P] [US1] Exportar ConfirmAppointmentResponse em features/appointments/index.ts"
```

---

## Implementation Strategy

### MVP First (US1 only)

1. Concluir Setup (`T001`–`T003`)
2. Concluir blocantes de schema (`T004`–`T005`)
3. Entregar endpoint completo (`T006`–`T012`)
4. Validar build e cenários manuais (`T013`–`T014`)

### Incremental Delivery

1. Primeiro entregar validação + auth/role + lookup (`T008`–`T010`)
2. Depois fechar regra de estado e update final (`T011`–`T012`)
3. Finalizar com qualidade e contrato (`T013`–`T015`)

### Notes

- `:id` da rota é `appointments.public_id` (integer), não UUID interno.
- `Confirmado` e `Finalizado` bloqueiam confirmação com `422 invalid_status_transition`.
- `Cancelado` pode voltar para `Confirmado`.
