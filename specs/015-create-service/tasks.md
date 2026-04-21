# Tasks: Criar Serviço

**Input**: Design documents from `specs/015-create-service/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/ ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências pendentes)
- **[Story]**: User story correspondente (US1)

---

## Phase 1: Setup

**Purpose**: validar baseline técnico antes de implementar a criação

- [X] T001 Confirmar baseline da feature verificando `app/api/services/route.ts` (GET existente) e que a próxima migration disponível após `supabase/migrations/018_create_get_services_list.sql` será `019_services_active_name_unique_per_salon.sql`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: garantir integridade de dados para regra de duplicidade por salão

**⚠️ CRITICAL**: esta fase deve estar concluída antes da implementação do `POST /api/services`

- [X] T002 Criar `supabase/migrations/019_services_active_name_unique_per_salon.sql` com índice único parcial `ON public.services (salon_id, LOWER(name)) WHERE deleted_at IS NULL AND active = true`
- [X] T003 Aplicar migrations com `supabase db push` e validar presença da `019_services_active_name_unique_per_salon.sql` em `supabase migration list`

**Checkpoint**: base pronta para bloquear duplicidade concorrente de nome por salão

---

## Phase 3: User Story 1 — Cadastrar Serviço no Catálogo (Priority: P1) 🎯 MVP

**Goal**: disponibilizar `POST /api/services` admin-only com validações de payload, validação de categoria global, persistência correta e resposta 201/409/400/401/403

**Independent Test**: chamada autenticada com JWT de admin para `POST /api/services` cria serviço e retorna 201 com `id` inteiro; requisições inválidas retornam erros esperados (401/403/400/409)

### Implementation for User Story 1

- [X] T004 [P] [US1] Atualizar `features/services/types.ts` adicionando `CreateServicePayload` e `CreatedService` para o contrato de criação (price decimal de entrada/saída, `category_id` opcional, `active` opcional)
- [X] T005 [US1] Atualizar `app/api/services/route.ts` com `CreateServiceSchema` (Zod) validando `name` (trim, 1–255), `price` (>0 e até 2 casas), `duration_minutes` (>0), `commission_rate` (0–100), `category_id` opcional e `active` opcional boolean
- [X] T006 [US1] Implementar `export async function POST(request: NextRequest)` em `app/api/services/route.ts`: exigir JWT, validar perfil admin em `profiles`, validar categoria global ativa quando `category_id` for informado, converter `price` para centavos no INSERT em `services` com `salon_id` do usuário e mapear conflito de unicidade (`23505`) para `409 { error: "duplicate_name" }`
- [X] T007 [US1] Atualizar `features/services/index.ts` exportando `CreateServicePayload` e `CreatedService` sem remover exports existentes

**Checkpoint**: `POST /api/services` funcional, tipado e aderente ao contrato da spec

---

## Phase 4: Polish & Cross-Cutting Concerns

- [ ] T008 Validar cenários de `specs/015-create-service/quickstart.md`: criação admin (201), sem auth (401), não admin (403), duplicado (409), categoria inválida (400), preço com >2 casas (400), `active=false` (201)
- [X] T009 Rodar `npm run build` para validar tipagem/integração do novo `POST /api/services`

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
- T006 depende de T003 e T005
- T007 depende de T004
- T008 e T009 dependem de T006 e T007

### Parallel Opportunities

- T004 pode rodar em paralelo com T002 (arquivos independentes: `features/services/types.ts` e `supabase/migrations/019_services_active_name_unique_per_salon.sql`)

---

## Parallel Example: User Story 1

```bash
# Após setup, sem conflito de arquivos:
Task: "Criar migration 019_services_active_name_unique_per_salon.sql"
Task: "Atualizar features/services/types.ts com CreateServicePayload e CreatedService"
```

---

## Implementation Strategy

### MVP First (US1 Only)

1. Completar Phase 1 (baseline)
2. Completar Phase 2 (migration + apply)
3. Completar Phase 3 (tipos + POST + exports)
4. Validar quickstart e build

### Incremental Delivery

1. Integridade no banco (T002–T003)
2. Endpoint POST funcional (T004–T006)
3. Exports e validação final (T007–T009)

---

## Notes

- Não foram incluídas tasks de testes automatizados porque a spec/plan atual define validação manual por quickstart
- A regra de duplicidade é garantida em banco e refletida em API com retorno `409 duplicate_name`
