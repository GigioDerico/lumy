# Tasks: Listar Comandas Abertas (035)

**Input**: Design documents from `specs/035-list-open-commands/`
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

**Contexto**: A rota `GET /api/commands/open` já existe e é funcionalmente correta. O único gap é que `items_count` inclui itens soft-deleted. Esta feature é essencialmente uma correção cirúrgica de um único arquivo.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências)
- **[Story]**: User story correspondente (US1, US2)

---

## Phase 1: Setup (Leitura de Contexto)

**Purpose**: Ler o arquivo que será modificado antes de editar.

- [X] T001 Ler `app/api/commands/open/route.ts` para entender o estado atual do GET handler antes de modificar

---

## Phase 2: Foundational

Sem pré-requisitos bloqueantes além da leitura de contexto — a rota já existe.

---

## Phase 3: User Story 1 — Operador visualiza comandas abertas com items_count correto (Priority: P1) 🎯 MVP

**Goal**: Corrigir o GET handler para que `items_count` exclua itens soft-deleted, incluindo `deleted_at` no SELECT de `cashier_ticket_items` e filtrando no mapeamento.

**Independent Test**: Criar comanda com 3 itens; soft-deletar 1; chamar `GET /api/commands/open` e verificar `items_count: 2` (quickstart Cenários 1, 7).

### Implementation for User Story 1

- [X] T002 [US1] Atualizar o tipo `RawRow` em `app/api/commands/open/route.ts`: mudar `cashier_ticket_items: { id: string }[]` para `cashier_ticket_items: { id: string; deleted_at: string | null }[]`
- [X] T003 [US1] Atualizar o SELECT em `app/api/commands/open/route.ts`: mudar `cashier_ticket_items!cashier_ticket_id ( id )` para `cashier_ticket_items!cashier_ticket_id ( id, deleted_at )`
- [X] T004 [US1] Atualizar o mapeamento em `app/api/commands/open/route.ts`: mudar `items_count: row.cashier_ticket_items.length` para `items_count: row.cashier_ticket_items.filter((item) => item.deleted_at === null).length`

**Checkpoint**: US1 funcional — `items_count` exclui itens soft-deleted; 401/403 inalterados.

---

## Phase 4: User Story 2 — Comanda sem cliente aparece com customer: null (Priority: P2)

**Goal**: Garantir que comandas avulsas (sem `customer_id`) retornam `customer: null` na lista.

**Independent Test**: Criar comanda sem `customer_id` e verificar que aparece na lista com `"customer": null` (quickstart Cenário 6).

### Implementation for User Story 2

- [X] T005 [US2] Verificar em `app/api/commands/open/route.ts` que o mapeamento `customer: row.customers ?? null` já trata corretamente comandas sem cliente (implementado — esta task é de revisão e validação explícita)

**Checkpoint**: US1 + US2 cobertos — comanda avulsa aparece com `customer: null`.

---

## Phase 5: Polish & Validação

**Purpose**: Garantir qualidade e conformidade.

- [X] T006 [P] Executar `npx tsc --noEmit` na raiz do projeto e corrigir erros de tipo, se houver
- [ ] T007 Validar manualmente os cenários do quickstart.md: Cenários 1, 2, 3, 4, 5, 6, 7, 8, 9, 10

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sem dependências
- **US1 (Phase 3)**: Depende de Phase 1; T002 → T003 → T004 (sequencial no mesmo arquivo)
- **US2 (Phase 4)**: Depende de Phase 3
- **Polish (Phase 5)**: Depende de todas as fases anteriores

### Within Phase 3

- T002 → T003 → T004: sequencial (mesmo arquivo, dependências lógicas)

### Parallel Opportunities

- T006 e T007 podem rodar em paralelo (Phase 5)

---

## Parallel Example: Phase 5

```bash
# Rodar em paralelo:
npx tsc --noEmit
# + validação manual quickstart
```

---

## Implementation Strategy

### MVP (US1 — items_count correto)

1. Phase 1: Setup (ler route.ts)
2. Phase 3: Aplicar T002 → T003 → T004 (3 edições no mesmo arquivo)
3. **STOP e VALIDAR**: Cenários 1 e 7 do quickstart.md
4. Avançar para US2 e Polish

### Entrega Incremental

1. T001 → T002 → T003 → T004 → T006 → T007
2. Apenas 1 arquivo modificado (`route.ts`) — mudança mínima e cirúrgica

---

## Notes

- Apenas `app/api/commands/open/route.ts` precisa ser modificado
- Sem migrations, sem novos tipos, sem novos hooks
- A correção é cirúrgica: adicionar `deleted_at` ao SELECT e filtrar no `.filter()`
- POST handler na mesma rota não deve ser alterado
