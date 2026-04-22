# Tasks: Cancelar Agendamento

**Input**: Design documents from `/specs/028-cancel-appointment/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode executar em paralelo (arquivos diferentes, sem dependências incompletas)
- **[Story]**: User story correspondente (US1)

---

## Phase 1: Setup

**Purpose**: Validar padrões atuais do módulo de agendamentos antes da implementação

- [ ] T001 Ler `app/api/appointments/[id]/route.ts` e `app/api/appointments/[id]/confirm/route.ts` para alinhar padrões de autenticação/autorização e formato de erros
- [ ] T002 [P] Ler `features/appointments/types.ts` e `features/appointments/index.ts` para confirmar onde adicionar/exportar `CancelAppointmentResponse`
- [ ] T003 [P] Revisar `specs/028-cancel-appointment/contracts/api.md` e `specs/028-cancel-appointment/quickstart.md` para garantir aderência do endpoint ao contrato funcional

---

## Phase 2: Foundational (Blocking)

**Purpose**: Garantir pré-condições técnicas compartilhadas antes da US1

**⚠️ CRÍTICO**: A US1 só começa após confirmação de pré-requisitos de schema e criação do endpoint base

- [ ] T004 Validar dependência de schema em `supabase/migrations/031_appointments_add_public_id.sql` (campo `appointments.public_id` disponível e consistente com `:id` público)
- [ ] T005 Criar `app/api/appointments/[id]/cancel/route.ts` com estrutura base do handler `PATCH` (imports, schema de params, tipos auxiliares e constante de roles)

**Checkpoint**: Base técnica pronta para implementar a US1

---

## Phase 3: User Story 1 - Cancelar Agendamento Existente (Priority: P1) 🎯 MVP

**Goal**: Permitir cancelamento via `PATCH /api/appointments/:id/cancel` com segurança multi-tenant e idempotência.

**Independent Test**: Com usuário autorizado e agendamento existente, `PATCH /api/appointments/:id/cancel` retorna `200` com `{ id, status: "Cancelado", updated_at }`; cenários inválidos retornam `400/401/403/404`.

### Implementation for User Story 1

- [ ] T006 [P] [US1] Adicionar `CancelAppointmentResponse` em `features/appointments/types.ts` com campos `id`, `status` e `updated_at`
- [ ] T007 [P] [US1] Exportar `CancelAppointmentResponse` em `features/appointments/index.ts`
- [ ] T008 [US1] Implementar validação de `params.id` e autenticação JWT em `app/api/appointments/[id]/cancel/route.ts` com retornos `400 validation_error` e `401 unauthorized`
- [ ] T009 [US1] Implementar carregamento de perfil ativo + autorização por role (`admin`, `receptionist`, `professional`) em `app/api/appointments/[id]/cancel/route.ts` com retorno `403 forbidden`
- [ ] T010 [US1] Implementar busca do agendamento por `public_id + salon_id + deleted_at IS NULL` em `app/api/appointments/[id]/cancel/route.ts` com retorno `404 not_found`
- [ ] T011 [US1] Implementar regra de escopo do `professional` (somente agendamentos próprios via `employees.id`) em `app/api/appointments/[id]/cancel/route.ts`
- [ ] T012 [US1] Implementar update idempotente para `status = "Cancelado"` e resposta `200` com `{ id, status, updated_at }` em `app/api/appointments/[id]/cancel/route.ts`
- [ ] T013 [US1] Implementar tratamento final de erro inesperado (`500 internal_error`) em `app/api/appointments/[id]/cancel/route.ts`

**Checkpoint**: Endpoint de cancelamento funcional e aderente ao contrato da US1

---

## Phase 4: Polish & Cross-Cutting Concerns

**Purpose**: Fechamento de qualidade e validação funcional end-to-end

- [ ] T014 Executar `npm run build` e corrigir erros de tipagem relacionados a `app/api/appointments/[id]/cancel/route.ts` e `features/appointments/types.ts`
- [ ] T015 Validar manualmente cenários de `specs/028-cancel-appointment/quickstart.md` (sucesso por perfil, id inválido, sem auth, fora de escopo, idempotência)
- [ ] T016 Revisar consistência final entre implementação e `specs/028-cancel-appointment/contracts/api.md`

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
           T008 ─▶ T009 ─▶ T010 ─▶ T011 ─▶ T012 ─▶ T013 ─▶ T014 ─▶ T015
                                                               └────▶ T016
```

## Parallel Opportunities

- `T002` e `T003` podem rodar em paralelo durante setup.
- `T006` e `T007` podem rodar em paralelo após endpoint base (`T005`).
- `T016` pode rodar em paralelo ao fechamento de `T015` após build verde.

---

## Parallel Example: User Story 1

```bash
# Após T005:
Task: "T006 [P] [US1] Adicionar CancelAppointmentResponse em features/appointments/types.ts"
Task: "T007 [P] [US1] Exportar CancelAppointmentResponse em features/appointments/index.ts"
```

---

## Implementation Strategy

### MVP First (US1 only)

1. Concluir Setup (`T001`–`T003`)
2. Concluir Foundational (`T004`–`T005`)
3. Entregar endpoint completo (`T006`–`T013`)
4. Validar qualidade e contrato (`T014`–`T016`)

### Incremental Delivery

1. Entregar primeiro validação + auth + autorização (`T008`–`T009`)
2. Depois fechar lookup e escopo de acesso (`T010`–`T011`)
3. Finalizar com update idempotente e retorno (`T012`–`T013`)
4. Encerrar com build e validação manual (`T014`–`T016`)

### Notes

- `:id` da rota é `appointments.public_id` (integer), não UUID interno.
- Cancelamento é idempotente: estado já `Cancelado` também retorna `200`.
- O isolamento por `salon_id` é obrigatório em leitura e escrita.
