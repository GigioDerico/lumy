# Research: Comandas Abertas

**Branch**: `006-open-commands` | **Date**: 2026-04-20

## 1. Role `cashier` não existe — mapeamento para `receptionist`

**Decision**: Permitir acesso para `role` em `['admin', 'receptionist']`. O papel `cashier` do spec mapeia para `receptionist` no sistema atual.

**Rationale**: O sistema tem apenas `admin`, `professional` e `receptionist`. A recepcionista é quem opera o caixa no salão brasileiro típico. Não há `cashier` definido nas features #1–5. Adicionar um novo role exigiria mudança no schema de `profiles` e no fluxo de auth — fora do escopo desta feature.

**Alternatives considered**: Criar role `cashier` separado — descartado; exigiria migration + mudança no onboarding, excede escopo de uma feature de listagem read-only.

---

## 2. Estratégia de query: PostgREST nested select + contagem em JS

**Decision**: Usar `.from('cashier_tickets').select('..., cashier_ticket_items!cashier_ticket_id(id)')` e calcular `items_count = row.cashier_ticket_items.length` no Route Handler.

**Rationale**: A query envolve JOIN simples + COUNT. PostgREST retorna itens relacionados como array — o comprimento do array é o count. Volume máximo: 50 tickets × 20 itens = 1.000 linhas — totalmente aceitável sem RPC. Mantém o padrão já estabelecido pelo feature de agendamentos (PostgREST nested select para JOINs sem agregação complexa).

**Alternatives considered**: RPC stored procedure — descartado pois a única "agregação" é um count trivial resolvível em JS sem custo; evita migration de função.

---

## 3. Migration: ALTER cashier_tickets + criar cashier_ticket_items

**Decision**: Criar migration `009_update_cashier_tickets.sql` para adicionar `customer_id` e `open_time` à tabela stub existente. Criar migration `010_create_cashier_ticket_items.sql` com tabela stub de itens.

**Rationale**: A migration 007 criou `cashier_tickets` sem `customer_id` nem `open_time` (colunas essenciais para esta feature). Um ALTER é mais seguro que recriar — preserva dados existentes e é idempotente com `IF NOT EXISTS` / `IF NOT EXISTS` check.

**Colunas a adicionar em cashier_tickets**:
- `customer_id uuid REFERENCES public.customers(id)` — FK para o cliente
- `open_time timestamptz NOT NULL DEFAULT now()` — hora de abertura da comanda

**cashier_ticket_items** (stub):
- `id uuid PK`
- `cashier_ticket_id uuid NOT NULL FK → cashier_tickets.id`
- `salon_id uuid NOT NULL FK → salons.id`
- `deleted_at timestamptz`
- `created_at timestamptz`

---

## 4. Isolamento multi-tenant

**Decision**: Query inclui `.eq('salon_id', salonId)` — `salon_id` obtido sempre do perfil autenticado, nunca de parâmetro externo.

**Rationale**: Mesmo que um atacante tente consultar comandas de outro salão, a cláusula `salon_id` garante que nada vaza. Padrão idêntico ao feature de agendamentos (FR-009).

---

## 5. UI: Integrar lista de comandas na página Recepção

**Decision**: Criar `features/commands/` com hook `useOpenCommands()` e componente `OpenCommandsList`. Atualizar `app/(dashboard)/recepcao/page.tsx` para usar o componente abaixo dos KPI cards existentes.

**Rationale**: A página `recepcao/page.tsx` já tem 3 KPI cards mockados (Aberta, Em atendimento, Total estimado). Esta feature integra a lista detalhada de comandas abertas — complementar aos KPIs. Os KPIs mock permanecem por enquanto (outros features futuros os conectarão a dados reais).

---

## 6. Tokens de design Lumy para a lista de comandas

| Elemento | Token |
|----------|-------|
| Card da lista | `rounded-2xl border border-border/60 bg-card shadow-sm` |
| Header do card | `flex items-center justify-between border-b border-border/60 px-6 py-5` |
| Linha de comanda | `flex flex-wrap items-center gap-4 px-6 py-4 hover:bg-muted/50` |
| Horário de abertura | `text-sm font-semibold text-primary`, ícone `Clock` |
| Nome do cliente | `text-sm font-semibold` |
| Telefone | `text-xs text-muted-foreground` |
| Total da comanda | `text-sm font-semibold tabular-nums`, ícone `CircleDollarSign text-muted-foreground size-4` |
| Itens | `text-xs text-muted-foreground`, ícone `ShoppingBag text-muted-foreground size-4` |
| Badge "Em aberto" | `bg-amber-500/10 text-amber-600 rounded-full px-2 py-0.5 text-xs font-semibold` |
| Empty state | `border-2 border-dashed border-border/50 bg-muted/20`, ícone `ClipboardList` em círculo `bg-muted rounded-full size-10` |
| Skeleton loading | `Skeleton h-16 rounded-xl` × 3 |
