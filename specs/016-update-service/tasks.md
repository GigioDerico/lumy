# Tasks: Atualizar Serviço

**Input**: Design documents from `specs/016-update-service/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/ ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências pendentes)
- **[Story]**: User story correspondente (US1)

---

## Phase 1: Setup

**Purpose**: validar baseline técnico antes de implementar o update de serviço

- [X] T001 Confirmar baseline da feature verificando ausência de `app/api/services/[id]/route.ts` e que a próxima migration após `supabase/migrations/019_services_active_name_unique_per_salon.sql` será `020_update_services_add_updated_at.sql`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: garantir suporte de banco para resposta com `updated_at`

**⚠️ CRITICAL**: esta fase deve estar concluída antes da implementação do `PUT /api/services/:id`

- [X] T002 Criar `supabase/migrations/020_update_services_add_updated_at.sql` adicionando `updated_at` em `public.services` com default UTC, função `public.set_updated_at()` e trigger `set_services_updated_at`
- [X] T003 Aplicar migrations com `supabase db push` e validar presença da `020_update_services_add_updated_at.sql` em `supabase migration list`

**Checkpoint**: base pronta para atualizar serviços retornando `updated_at` corretamente

---

## Phase 3: User Story 1 — Atualizar Dados de Serviço Existente (Priority: P1) 🎯 MVP

**Goal**: disponibilizar `PUT /api/services/:id` admin-only com validação de path/body, escopo por salão, update parcial (`price`, `commission_rate`, `active`) e resposta 200 com `updated_at`

**Independent Test**: chamada autenticada com JWT de admin para `PUT /api/services/:id` atualiza serviço do próprio salão e retorna payload esperado; cenários inválidos retornam 400/401/403/404/409

### Implementation for User Story 1

- [X] T004 [P] [US1] Atualizar `features/services/types.ts` adicionando `UpdateServicePayload` e `UpdatedService` conforme contrato da função #18
- [X] T005 [US1] Atualizar `features/services/index.ts` exportando `UpdateServicePayload` e `UpdatedService` sem remover exports existentes
- [X] T006 [US1] Criar `app/api/services/[id]/route.ts` com `ParamsSchema` (id inteiro positivo via `public_id`) e `UpdateServiceSchema` parcial com regra de pelo menos um campo (`price`, `commission_rate`, `active`)
- [X] T007 [US1] Implementar autenticação/autorização no `PUT` em `app/api/services/[id]/route.ts`: exigir JWT, validar perfil ativo e `role = admin` em `profiles`
- [X] T008 [US1] Implementar lookup do serviço por `public_id` + `salon_id` + `deleted_at IS NULL` em `app/api/services/[id]/route.ts`, retornando `404 not_found` quando não existir no escopo
- [X] T009 [US1] Implementar update parcial em `app/api/services/[id]/route.ts` convertendo `price` para centavos quando informado, mapeando erro `23505` para `409 duplicate_name` e retornando `UpdatedService` com `updated_at`

**Checkpoint**: `PUT /api/services/:id` funcional, tipado e aderente ao contrato da spec

---

## Phase 4: Polish & Cross-Cutting Concerns

- [ ] T010 Validar cenários de `specs/016-update-service/quickstart.md`: sucesso (200), parcial (200), sem auth (401), não admin (403), id inválido (400), body vazio (400), fora do salão/inexistente (404), conflito ao reativar (409)
- [X] T011 Rodar `npm run build` para validar tipagem/integração do novo `PUT /api/services/:id`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências, inicia imediatamente
- **Foundational (Phase 2)**: depende de Setup e **bloqueia** a US1
- **US1 (Phase 3)**: depende da migration aplicada na Phase 2
- **Polish (Phase 4)**: depende da US1 concluída

### Task Dependencies

- T003 depende de T002
- T005 depende de T004
- T006 depende de T003
- T007 depende de T006
- T008 depende de T007
- T009 depende de T008
- T010 e T011 dependem de T009

### Parallel Opportunities

- T004 pode rodar em paralelo com T002 (arquivos independentes: `features/services/types.ts` e `supabase/migrations/020_update_services_add_updated_at.sql`)

---

## Parallel Example: User Story 1

```bash
# Após setup, sem conflito de arquivos:
Task: "Criar migration 020_update_services_add_updated_at.sql"
Task: "Atualizar features/services/types.ts com UpdateServicePayload e UpdatedService"
```

---

## Implementation Strategy

### MVP First (US1 Only)

1. Completar Phase 1 (baseline)
2. Completar Phase 2 (migration + apply)
3. Completar Phase 3 (tipos + endpoint PUT)
4. Validar quickstart e build

### Incremental Delivery

1. Base de banco pronta para `updated_at` (T002–T003)
2. Endpoint PUT funcional e protegido (T004–T009)
3. Validação final e integração (T010–T011)

---

## Notes

- Não foram incluídas tasks de testes automatizados porque a spec/plan atual define validação manual por quickstart
- O `id` do path usa `public_id` inteiro para manter consistência com listagem/criação de serviços
- O conflito `duplicate_name` é relevante principalmente quando `active` é atualizado para `true`
