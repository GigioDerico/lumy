# Tasks: Comandas Abertas

**Input**: Design documents from `specs/006-open-commands/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/ ✓, quickstart.md ✓

**Organization**: Tarefas agrupadas por user story para implementação e teste independentes.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências)
- **[Story]**: User story a que a tarefa pertence (US1)

---

## Phase 1: Setup (Banco de dados + estrutura)

**Purpose**: Aplicar migrations e criar diretórios da feature

- [x] T001 Criar migrations `supabase/migrations/009_update_cashier_tickets.sql` (ALTER: adicionar `customer_id uuid REFERENCES customers(id)` e `open_time timestamptz NOT NULL DEFAULT now()` à tabela `cashier_tickets`) e `supabase/migrations/010_create_cashier_ticket_items.sql` (tabela stub com `id`, `cashier_ticket_id uuid NOT NULL REFERENCES cashier_tickets(id)`, `salon_id uuid NOT NULL REFERENCES salons(id)`, `deleted_at`, `created_at`; adicionar índice `cashier_tickets_salon_open_idx ON cashier_tickets(salon_id, open_time DESC) WHERE is_paid = false AND deleted_at IS NULL`)
- [x] T002 Aplicar migrations ao banco remoto via `supabase db push --linked`
- [x] T003 Criar diretórios `features/commands/hooks/`, `features/commands/components/`, e `app/api/commands/open/`

---

## Phase 2: Foundational (Tipos TypeScript compartilhados)

**Purpose**: Definir tipos TypeScript que a user story depende

**⚠️ CRÍTICO**: Implementação não pode começar sem este phase

- [x] T004 Criar `features/commands/types.ts` com `OpenCommandCustomer` (`id`, `name`, `phone | null`), `OpenCommand` (`id`, `customer`, `open_time`, `total_amount` em reais, `items_count`), `OpenCommandsResponse` (`count`, `open_commands`)

**Checkpoint**: Tipos prontos — implementação da user story pode começar

---

## Phase 3: User Story 1 — Visualizar Comandas Abertas (Priority: P1) 🎯 MVP

**Goal**: Endpoint autenticado retorna todas as comandas abertas do salão, com cliente, horário, total e contagem de itens; UI integrada na página Recepção

**Independent Test**: `curl http://localhost:3001/api/commands/open -H "Cookie: <session>"` → `{ "count": N, "open_commands": [...] }` com customer, open_time, total_amount em reais, items_count

### Implementação US1

- [x] T005 [US1] Criar `app/api/commands/open/route.ts` — GET handler: verifica sessão (401), verifica role `admin` ou `receptionist` (403), busca `salon_id` do perfil via `adminClient.from('profiles')`, consulta Supabase com `.from('cashier_tickets').select('id, open_time, total_amount, customers!customer_id(id,name,phone), cashier_ticket_items!cashier_ticket_id(id)')`, filtra `eq('salon_id', salonId)`, `eq('is_paid', false)`, `is('deleted_at', null)`, ordena por `open_time` descendente, mapeia `total_amount / 100` e `items_count = cashier_ticket_items.length`, retorna `{ count, open_commands }`; envolve query em try/catch → 500
- [x] T006 [P] [US1] Criar `features/commands/hooks/use-open-commands.ts` — `useOpenCommands()` com `useQuery({ queryKey: ['commands', 'open'], staleTime: 30_000 })`, fetch para `/api/commands/open`, throws nomeados para 401/403/outros
- [x] T007 [P] [US1] Criar `features/commands/components/open-commands-list.tsx` — Client Component com: loading (3x `Skeleton h-16 rounded-xl`); error (banner "Erro ao carregar comandas" + botão "Tentar novamente"); empty (`border-2 border-dashed border-border/50 bg-muted/20`, ícone `ClipboardList` em círculo `bg-muted rounded-full size-10`, texto "Nenhuma comanda aberta"); lista (`rounded-2xl border border-border/60 bg-card shadow-sm`); cada linha com: Clock (`text-sm font-semibold text-primary`) horário SP, nome cliente (`text-sm font-semibold`), telefone (`text-xs text-muted-foreground`), CircleDollarSign + total em reais (`text-sm font-semibold tabular-nums`), ShoppingBag + `N itens` (`text-xs text-muted-foreground`), badge "Em aberto" (`bg-amber-500/10 text-amber-600 rounded-full px-2 py-0.5 text-xs font-semibold`); tokens Lumy do quickstart.md
- [x] T008 [US1] Atualizar `app/(dashboard)/recepcao/page.tsx` — importar `OpenCommandsList` de `@/features/commands`; adicionar `<OpenCommandsList />` abaixo do grid de 3 KPI cards existente; page permanece Server Component

**Checkpoint**: US1 completa — lista real de comandas abertas visível na página Recepção

---

## Phase 4: Polish & Exports

**Purpose**: Exportações públicas e validação final

- [x] T009 Criar `features/commands/index.ts` — exportar `OpenCommandsList`, `useOpenCommands`, e todos os tipos de `types.ts`
- [x] T010 [P] Verificar `curl -s http://localhost:3001/api/commands/open | jq .` retorna 401 (sem auth)
- [x] T011 [P] Executar `tsc --noEmit` no projeto para confirmar zero erros TypeScript

---

## Dependencies & Execution Order

### Dependências de Phase

- **Setup (Phase 1)**: Sem dependências — começa imediatamente; T002 depende de T001
- **Foundational (Phase 2)**: Depende do Phase 1 completo
- **US1 (Phase 3)**: Depende do Phase 2; T005 deve ser criado antes de T006 e T007 (que fazem fetch para ele); T006 [P] e T007 [P] podem rodar em paralelo; T008 depende de T007
- **Polish (Phase 4)**: Depende de US1 completo

### Oportunidades de Paralelismo

- T001: criar os dois arquivos SQL pode ser feito em paralelo
- T006 e T007 em US1 podem rodar em paralelo (arquivos diferentes)
- T010 e T011 no Polish podem rodar em paralelo

---

## Parallel Example: User Story 1

```bash
# Após T005 (route.ts) estar criado, lançar em paralelo:
Task: "T006 — Criar features/commands/hooks/use-open-commands.ts"
Task: "T007 — Criar features/commands/components/open-commands-list.tsx"

# Após T006 e T007:
Task: "T008 — Atualizar app/(dashboard)/recepcao/page.tsx"
```

---

## Implementation Strategy

### MVP (User Story 1 — única)

1. Phase 1: Migrations + diretórios (T001 → T002 → T003)
2. Phase 2: Tipos TypeScript (T004)
3. Phase 3: Route Handler (T005) → Hook + Component em paralelo (T006+T007) → Page (T008)
4. **PARAR E VALIDAR**: Testar lista de comandas abertas na página Recepção
5. Phase 4: Polish (T009, T010+T011 em paralelo)

---

## Notes

- [P] = arquivos diferentes, sem dependências entre si
- T002 (migrations) deve ser aplicado antes de qualquer implementação que use as tabelas
- Route Handler usa `createServerClient()` para auth e `createServiceRoleClient()` para queries — padrão de `features/appointments/`
- `customer_id` pode ser null em cashier_tickets (comanda sem cliente vinculado) — tratar com `row.customers ?? null` no mapeamento
- Horário `open_time` deve ser exibido no fuso `America/Sao_Paulo` no componente (`.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo' })`)
- Verificar `node_modules/next/dist/docs/` antes de escrever o Route Handler (AGENTS.md)
