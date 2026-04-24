# Tasks: Visualizar Comanda Detalhes (036)

**Input**: Design documents from `specs/036-view-command-details/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

**Organization**: Tasks agrupadas por user story (US1, US2, US3) para entrega incremental.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências)
- **[Story]**: User story correspondente (US1, US2, US3)

---

## Phase 1: Setup (Leitura de Contexto)

**Purpose**: Confirmar padrões existentes antes de implementar.

- [X] T001 [P] Ler `app/api/commands/open/route.ts` para reutilizar padrão de auth/profile/error handling no módulo commands
- [X] T002 [P] Ler `features/commands/types.ts` para alinhar novos tipos de detalhes da comanda
- [X] T003 [P] Ler `features/commands/hooks/use-open-commands.ts` para manter padrão de hook React Query

---

## Phase 2: Foundational (Pré-requisitos Compartilhados)

**Purpose**: Tipagem compartilhada para backend + frontend.

**⚠️ CRÍTICO**: Concluir esta fase antes das user stories.

- [X] T004 Adicionar em `features/commands/types.ts` as interfaces `CommandDetailsItem` e `CommandDetailsResponse` com `customer` e `employee` nullable e `quantity: number`
- [X] T005 Atualizar `features/commands/index.ts` para exportar os novos tipos de detalhes de comanda

**Checkpoint**: Tipos base prontos para implementação da rota e hook.

---

## Phase 3: User Story 1 — Caixa visualiza detalhes completos de uma comanda (Priority: P1) 🎯 MVP

**Goal**: Entregar `GET /api/commands/:id` retornando cabeçalho da comanda e itens com serviço/profissional/preço.

**Independent Test**: Quickstart cenários 1, 2, 4 e 10.

### Implementation for User Story 1

- [X] T006 [US1] Criar `app/api/commands/[id]/route.ts` com handler `GET`, `ParamsSchema` (UUID), fluxo de autenticação e estrutura base de tratamento de erros
- [X] T007 [US1] Em `app/api/commands/[id]/route.ts`, implementar query da comanda com `id`, `customer_id`, `open_time`, `total_amount`, `is_paid` e JOIN com `customers` (name/phone/email)
- [X] T008 [US1] Em `app/api/commands/[id]/route.ts`, implementar query de itens da comanda (`cashier_ticket_items`) com JOIN de `services` e `employees`, filtrando `deleted_at IS NULL`
- [X] T009 [US1] Em `app/api/commands/[id]/route.ts`, mapear resposta 200 conforme contrato: conversão de centavos para reais, `quantity: 1` por item e array `items`
- [X] T010 [P] [US1] Criar `features/commands/hooks/use-command-details.ts` com `useCommandDetails(commandId: string)` usando React Query e tratamento padrão de erros HTTP
- [X] T011 [US1] Atualizar `features/commands/index.ts` para exportar `useCommandDetails`

**Checkpoint**: Endpoint retorna detalhes completos da comanda existente com payload válido para consumo no frontend.

---

## Phase 4: User Story 2 — Caixa visualiza comanda sem cliente associado (Priority: P2)

**Goal**: Comanda avulsa deve retornar normalmente com `customer: null`.

**Independent Test**: Quickstart cenário 3.

### Implementation for User Story 2

- [X] T012 [US2] Em `app/api/commands/[id]/route.ts`, garantir lookup da comanda com relacionamento opcional de cliente (LEFT JOIN) sem falhar quando `customer_id` for `null`
- [X] T013 [US2] Em `app/api/commands/[id]/route.ts`, ajustar mapeamento para retornar `customer: null` quando não houver cliente vinculado

**Checkpoint**: Comanda sem cliente retorna 200 com `customer: null`.

---

## Phase 5: User Story 3 — Sistema protege comandas contra acesso indevido (Priority: P3)

**Goal**: Bloquear acesso indevido (401/403) e impedir leitura cross-tenant (404).

**Independent Test**: Quickstart cenários 5, 6, 7, 8 e 9.

### Implementation for User Story 3

- [X] T014 [US3] Em `app/api/commands/[id]/route.ts`, restringir acesso por papel para `admin` e `cashier` com retorno `403` para demais
- [X] T015 [US3] Em `app/api/commands/[id]/route.ts`, aplicar filtro obrigatório por `salon_id` na consulta da comanda para isolamento multi-tenant
- [X] T016 [US3] Em `app/api/commands/[id]/route.ts`, padronizar respostas de erro: `400 validation_error`, `401 unauthorized`, `403 forbidden`, `404 not_found`, `500 internal_error`

**Checkpoint**: Endpoint protegido contra acesso sem autenticação, sem permissão e acesso a comanda de outro salão.

---

## Phase 6: Polish & Validação

**Purpose**: Garantir consistência técnica e funcional.

- [X] T017 [P] Executar `npx tsc --noEmit` e corrigir eventuais erros de tipagem
- [ ] T018 Validar manualmente os cenários do `specs/036-view-command-details/quickstart.md` (1 a 10)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: Sem dependências
- **Phase 2 (Foundational)**: Depende de Phase 1 e bloqueia US1/US2/US3
- **Phase 3 (US1)**: Depende de Phase 2
- **Phase 4 (US2)**: Depende de Phase 3
- **Phase 5 (US3)**: Depende de Phase 3
- **Phase 6 (Polish)**: Depende das fases de user story

### Task Dependencies (resumo)

- T004 → T005
- T006 → T007 → T008 → T009
- T010 → T011
- T009 → T012 → T013
- T009 → T014 → T015 → T016
- T011 + T013 + T016 → T017 → T018

### Parallel Opportunities

- T001, T002, T003 em paralelo
- T010 pode rodar em paralelo com T007/T008 após T004
- T012/T013 (US2) e T014/T015/T016 (US3) podem evoluir em paralelo após base da US1
- T017 pode rodar em paralelo com início da validação manual T018

---

## Parallel Example: Após base US1

```bash
# Stream A (US2)
T012 -> T013

# Stream B (US3)
T014 -> T015 -> T016
```

---

## Implementation Strategy

### MVP First (US1)

1. Concluir Setup + Foundational
2. Entregar US1 completa (rota + hook)
3. Validar cenários 1, 2, 4 e 10

### Incremental Delivery

1. Adicionar US2 (`customer: null` para comanda avulsa)
2. Adicionar US3 (segurança e isolamento)
3. Finalizar com typecheck e quickstart completo

---

## Notes

- Não há migration nesta feature
- `cashier_ticket_items` não possui coluna `quantity`; retornar `quantity: 1` por item
- Manter conversão monetária: banco em centavos, API em reais
- Endpoint deve permanecer no padrão de erros já adotado no projeto
