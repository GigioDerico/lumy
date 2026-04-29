# Quickstart: Comandas Abertas

**Branch**: `006-open-commands`

## Pré-requisitos no banco

Confirmar que existem (ou aplicar migrations 009 e 010):
- `cashier_tickets` com colunas: `customer_id`, `open_time`, `total_amount`, `is_paid`, `deleted_at`
- `cashier_ticket_items` com colunas: `id`, `cashier_ticket_id`, `deleted_at`
- FK: `cashier_tickets.customer_id → customers.id`
- FK: `cashier_ticket_items.cashier_ticket_id → cashier_tickets.id`

## Migrations necessárias

```
supabase/migrations/009_update_cashier_tickets.sql
supabase/migrations/010_create_cashier_ticket_items.sql
```

Aplicar com: `supabase db push --linked`

## Arquivos a criar

```
app/api/commands/open/route.ts
features/commands/types.ts
features/commands/hooks/use-open-commands.ts
features/commands/components/open-commands-list.tsx
features/commands/index.ts
```

## Arquivo a atualizar

```
app/(dashboard)/recepcao/page.tsx  ← Adicionar <OpenCommandsList /> abaixo dos KPI cards
```

## Ordem de implementação

1. Migrations 009 e 010 (banco)
2. `features/commands/types.ts`
3. `app/api/commands/open/route.ts`
4. `features/commands/hooks/use-open-commands.ts`
5. `features/commands/components/open-commands-list.tsx`
6. `features/commands/index.ts`
7. `app/(dashboard)/recepcao/page.tsx` — integrar

## Verificação rápida

```bash
# 401 — sem auth
curl -s http://localhost:3001/api/commands/open | jq .

# 200 — com admin (substituir cookie real)
curl -s "http://localhost:3001/api/commands/open" \
  -H "Cookie: <session>" | jq .
```

## Design tokens (Lumy Design System)

| Elemento | Token |
|----------|-------|
| Card da lista | `rounded-2xl border border-border/60 bg-card shadow-sm` |
| Header do card | `flex items-center justify-between border-b border-border/60 px-6 py-5` |
| Linha de comanda | `flex flex-wrap items-center gap-4 px-6 py-4 hover:bg-muted/50` |
| Horário | `text-sm font-semibold text-primary`, ícone `Clock` |
| Nome do cliente | `text-sm font-semibold` |
| Telefone | `text-xs text-muted-foreground` |
| Total | `text-sm font-semibold tabular-nums`, ícone `CircleDollarSign size-4 text-muted-foreground` |
| Itens | `text-xs text-muted-foreground`, ícone `ShoppingBag size-4 text-muted-foreground` |
| Badge "Em aberto" | `bg-amber-500/10 text-amber-600 rounded-full px-2 py-0.5 text-xs font-semibold` |
| Empty state | `border-2 border-dashed border-border/50 bg-muted/20`, ícone `ClipboardList` em círculo `bg-muted rounded-full size-10` |
| Skeleton loading | `Skeleton h-16 rounded-xl` × 3 |
