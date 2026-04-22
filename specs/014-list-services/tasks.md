# Tasks: Listar Serviços

**Input**: Design documents from `specs/014-list-services/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/ ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências pendentes)
- **[Story]**: User story correspondente (US1)

---

## Phase 1: Setup

**Purpose**: alinhar artefatos da feature às decisões do clarify antes da implementação

- [X] T001 Atualizar `specs/014-list-services/plan.md` para refletir `JWT obrigatório`, isolamento por `salon_id`, listagem apenas de serviços ativos e `limit` máximo 100
- [X] T002 [P] Atualizar `specs/014-list-services/research.md`, `specs/014-list-services/data-model.md`, `specs/014-list-services/contracts/api.md` e `specs/014-list-services/quickstart.md` para remover o estado antigo de autenticação opcional e manter consistência com `spec.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: preparar schema e RPC base que bloqueiam o endpoint

**⚠️ CRITICAL**: esta fase deve estar concluída antes de implementar `GET /api/services`

- [X] T003 Criar `supabase/migrations/017_update_services_catalog_fields.sql` adicionando em `public.services` os campos ausentes do contrato (`description`, `commission_rate`, `active`) com defaults seguros para dados legados e índices de suporte à consulta por `salon_id` + `created_at`
- [X] T004 Criar `supabase/migrations/018_create_get_services_list.sql` com RPC `public.get_services_list(p_salon_id uuid, p_category_id integer, p_search text, p_limit integer, p_offset integer)` retornando `jsonb` com `services` e `total_count`, aplicando filtros `deleted_at IS NULL`, `active = true`, `salon_id` do usuário, categoria opcional e busca em `name/description`
- [X] T005 Aplicar migrations com `supabase db push` e validar que a RPC `get_services_list` está disponível para consumo no Route Handler

**Checkpoint**: banco pronto para listar serviços com paginação e filtros no escopo do salão autenticado

---

## Phase 3: User Story 1 — Consultar Catálogo de Serviços com Paginação (Priority: P1) 🎯 MVP

**Goal**: disponibilizar `GET /api/services` autenticado, com paginação, filtros e retorno tipado para consumo frontend

**Independent Test**: requisição autenticada para `/api/services` retorna 200 com `{ page, limit, total, pages, services }`, aplica filtros de `category_id`/`search`, não retorna inativos/excluídos e bloqueia requisições sem JWT com 401

### Implementation for User Story 1

- [X] T006 [P] [US1] Atualizar `features/services/types.ts` com `ServiceItem`, `ServicesResponse` e `ServicesFilters` (incluindo `id: number`, `category_id?: number`, `page`, `limit`, `search`) mantendo compatibilidade com os tipos de categorias já existentes
- [X] T007 [US1] Criar `app/api/services/route.ts` com `GET`: validar query params via Zod (`page >= 1`, `limit <= 100`), autenticar via `createServerClient().auth.getUser()`, resolver `salon_id` do usuário em `profiles`, calcular `offset`, chamar RPC `get_services_list` e retornar `validation_error` (400), `unauthorized` (401) ou `internal_error` (500) quando aplicável
- [X] T008 [P] [US1] Criar `features/services/hooks/use-services.ts` com `useQuery` para `/api/services` aceitando filtros opcionais (`category_id`, `search`, `page`, `limit`) e propagando erro `unauthorized` para sessão expirada
- [X] T009 [US1] Atualizar `features/services/index.ts` para exportar `useServices`, `ServiceItem`, `ServicesResponse` e `ServicesFilters` sem remover exports já existentes de categorias

**Checkpoint**: endpoint e hook funcionam de forma independente para listagem paginada no salão autenticado

---

## Phase 4: Polish & Cross-Cutting Concerns

- [ ] T010 Validar cenários de `specs/014-list-services/quickstart.md` (sem JWT = 401, sem filtros, filtro por categoria, busca textual, paginação customizada, `limit > 100` = 400 e serviços inativos fora da resposta)
- [X] T011 Rodar `npm run build` para validar tipagem/integração da nova rota e dos novos tipos/hooks de `features/services`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências, inicia imediatamente
- **Foundational (Phase 2)**: depende do Setup e **bloqueia** a US1
- **US1 (Phase 3)**: depende das migrations aplicadas na Phase 2
- **Polish (Phase 4)**: depende da US1 concluída

### Task Dependencies

- T004 depende de T003
- T005 depende de T003 e T004
- T007 depende de T005
- T009 depende de T006 e T008
- T010 e T011 dependem de T006, T007, T008 e T009

### Parallel Opportunities

- T001 e T002 podem rodar em paralelo (arquivos de documentação distintos)
- T006 e T008 podem rodar em paralelo (tipos e hook em arquivos distintos)

---

## Parallel Example: User Story 1

```bash
# Desenvolvimento em paralelo após foundation:
Task: "Atualizar features/services/types.ts com ServiceItem/ServicesResponse/ServicesFilters"
Task: "Criar features/services/hooks/use-services.ts com React Query para /api/services"
```

---

## Implementation Strategy

### MVP First (US1 Only)

1. Concluir Phase 1 (alinhar docs da feature com clarify)
2. Concluir Phase 2 (migrations + RPC + apply)
3. Concluir Phase 3 (route + types + hook + exports)
4. Validar quickstart (T010)

### Incremental Delivery

1. Banco pronto (T003-T005)
2. API pronta (T007)
3. Consumo frontend pronto (T006, T008, T009)
4. Validação final e build (T010, T011)

---

## Notes

- Não foram criadas tasks de teste automatizado porque a spec define validação manual via `quickstart.md`
- Endpoint segue isolamento multi-tenant por `salon_id` com JWT obrigatório, conforme `spec.md` clarificado
