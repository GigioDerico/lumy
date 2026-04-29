# Tasks: Deletar Agendamento

**Input**: Design documents from `/specs/030-delete-appointment/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode executar em paralelo (arquivos diferentes, sem dependências incompletas)
- **[Story]**: User story correspondente (US1)

---

## Phase 1: Setup

**Purpose**: Confirmar padrões existentes do módulo de agendamentos antes da implementação

- [x] T001 Ler `app/api/appointments/[id]/route.ts` para confirmar padrões de autenticação, autorização por role e respostas de erro
- [x] T002 [P] Ler `app/api/appointments/[id]/confirm/route.ts` e `app/api/appointments/[id]/cancel/route.ts` para alinhar estilo de handlers por ação no módulo
- [x] T003 [P] Revisar `specs/030-delete-appointment/contracts/api.md` e `specs/030-delete-appointment/quickstart.md` para mapear respostas esperadas `200/400/401/403/404/500`

---

## Phase 2: Foundational (Blocking)

**Purpose**: Garantir pré-condições técnicas compartilhadas antes da US1

**⚠️ CRÍTICO**: A US1 depende da confirmação de schema e da base do handler no endpoint por ID

- [x] T004 Validar `supabase/migrations/006_create_appointments_tables.sql` e migrations complementares para confirmar `appointments.deleted_at` disponível para soft delete
- [x] T005 Preparar em `app/api/appointments/[id]/route.ts` estrutura base do `DELETE` (parse de params, criação de clients Supabase e bloco de tratamento de erro)

**Checkpoint**: Base técnica pronta para implementação da US1

---

## Phase 3: User Story 1 - Excluir Agendamento com Soft Delete (Priority: P1) 🎯 MVP

**Goal**: Permitir `DELETE /api/appointments/:id` para admin autenticado com soft delete multi-tenant por `salon_id`.

**Independent Test**: Com admin autenticado e `id` existente, `DELETE /api/appointments/:id` retorna `200` com mensagem de sucesso; casos inválidos retornam `400/401/403/404`.

### Implementation for User Story 1

- [x] T006 [P] [US1] Adicionar `DeleteAppointmentResponse` em `features/appointments/types.ts` com `{ message: "Agendamento deletado com sucesso" }`
- [x] T007 [P] [US1] Exportar `DeleteAppointmentResponse` em `features/appointments/index.ts`
- [x] T008 [US1] Implementar em `app/api/appointments/[id]/route.ts` validação de `params.id` via `ParamsSchema` e autenticação JWT (`401 unauthorized`) para o método `DELETE`
- [x] T009 [US1] Implementar em `app/api/appointments/[id]/route.ts` carregamento de profile ativo e autorização admin-only (`403 forbidden`) com escopo por `salon_id`
- [x] T010 [US1] Implementar em `app/api/appointments/[id]/route.ts` soft delete (`deleted_at = NOW/ISO atual`) filtrando por `id + salon_id + deleted_at IS NULL`, retornando `404 not_found` quando não houver registro elegível
- [x] T011 [US1] Implementar em `app/api/appointments/[id]/route.ts` resposta `200` com `{ message: "Agendamento deletado com sucesso" }` e fallback `500 internal_error` para falhas inesperadas

**Checkpoint**: Endpoint de deleção funcional e aderente ao contrato da US1

---

## Phase 4: Polish & Cross-Cutting Concerns

**Purpose**: Fechamento de qualidade e validação do contrato funcional

- [x] T012 Executar `npm run build` e corrigir erros de tipagem em `app/api/appointments/[id]/route.ts` e `features/appointments/types.ts`
- [ ] T013 Validar manualmente os cenários de `specs/030-delete-appointment/quickstart.md` (sucesso, sem auth, sem role admin, id inválido, inexistente/já deletado)
- [x] T014 Revisar consistência final entre implementação e `specs/030-delete-appointment/contracts/api.md`

---

## Dependencies

```text
T001 ──┐
T002 ──┼──▶ T004 ─▶ T005
T003 ──┘               │
                       ▼
            T006 [P] ──┐
            T007 [P] ──┤
                       ▼
           T008 ─▶ T009 ─▶ T010 ─▶ T011 ─▶ T012 ─▶ T013
                                                └────▶ T014
```

## Parallel Opportunities

- `T002` e `T003` podem rodar em paralelo no setup.
- `T006` e `T007` podem rodar em paralelo após a base do endpoint (`T005`).
- `T014` pode rodar em paralelo ao fechamento de `T013` após build verde.

---

## Parallel Example: User Story 1

```bash
# Após T005:
Task: "T006 [P] [US1] Adicionar DeleteAppointmentResponse em features/appointments/types.ts"
Task: "T007 [P] [US1] Exportar DeleteAppointmentResponse em features/appointments/index.ts"
```

---

## Implementation Strategy

### MVP First (US1 only)

1. Concluir Setup (`T001`–`T003`)
2. Concluir Foundational (`T004`–`T005`)
3. Entregar endpoint completo (`T006`–`T011`)
4. Validar build e cenários manuais (`T012`–`T013`)

### Incremental Delivery

1. Primeiro entregar base do endpoint (`T005`) e tipos (`T006`–`T007`)
2. Depois fechar auth + autorização + escopo (`T008`–`T010`)
3. Finalizar resposta e hardening de erro (`T011`)
4. Encerrar com validação técnica e contrato (`T012`–`T014`)

### Notes

- `:id` da rota permanece o identificador interno UUID em `appointments.id`.
- A operação é soft delete apenas (`deleted_at`), sem deleção física.
- O isolamento por `salon_id` é obrigatório na atualização.
