# Data Model: Comandas Abertas

**Branch**: `006-open-commands` | **Date**: 2026-04-20

> Feature somente-leitura. Documenta o schema esperado das tabelas e os tipos TypeScript que esta feature define.

---

## Tabelas do banco

### `public.cashier_tickets` (stub — migration 007 + ALTER migration 009)

| Coluna | Tipo | Notas |
|--------|------|-------|
| `id` | `uuid` PK | |
| `salon_id` | `uuid` NOT NULL | FK → `salons.id` |
| `customer_id` | `uuid` | FK → `customers.id` — **adicionar via migration 009** |
| `open_time` | `timestamptz` NOT NULL DEFAULT now() | Hora de abertura — **adicionar via migration 009** |
| `total_amount` | `integer` NOT NULL DEFAULT 0 | Valor em **centavos** |
| `payment_method` | `text` | Método de pagamento (usado no fechamento) |
| `is_paid` | `boolean` NOT NULL DEFAULT false | `false` = comanda aberta |
| `close_time` | `timestamptz` | Preenchido ao fechar |
| `appointment_id` | `uuid` | FK opcional → `appointments.id` |
| `deleted_at` | `timestamptz` | Soft delete |
| `created_at` | `timestamptz` | |

### `public.cashier_ticket_items` (stub — migration 010)

| Coluna | Tipo | Notas |
|--------|------|-------|
| `id` | `uuid` PK | |
| `cashier_ticket_id` | `uuid` NOT NULL | FK → `cashier_tickets.id` |
| `salon_id` | `uuid` NOT NULL | FK → `salons.id` |
| `deleted_at` | `timestamptz` | Soft delete |
| `created_at` | `timestamptz` | |

### `public.customers` (owned por features #24–30)

| Coluna | Tipo | Notas |
|--------|------|-------|
| `id` | `uuid` PK | |
| `salon_id` | `uuid` NOT NULL | FK → `salons.id` |
| `name` | `text` NOT NULL | |
| `phone` | `text` | |
| `deleted_at` | `timestamptz` | Soft delete |

---

## Foreign Keys necessárias

```sql
-- Para PostgREST resolver o join customers automaticamente:
ALTER TABLE public.cashier_tickets
  ADD CONSTRAINT cashier_tickets_customer_id_fkey
    FOREIGN KEY (customer_id) REFERENCES public.customers(id);

-- Para PostgREST resolver o join cashier_ticket_items automaticamente:
ALTER TABLE public.cashier_ticket_items
  ADD CONSTRAINT cashier_ticket_items_ticket_id_fkey
    FOREIGN KEY (cashier_ticket_id) REFERENCES public.cashier_tickets(id);
```

---

## Tipos TypeScript (owned por este feature)

Arquivo: `features/commands/types.ts`

```typescript
export interface OpenCommandCustomer {
  id: string
  name: string
  phone: string | null
}

export interface OpenCommand {
  id: string
  customer: OpenCommandCustomer
  open_time: string   // ISO 8601 UTC
  total_amount: number // em reais
  items_count: number
}

export interface OpenCommandsResponse {
  count: number
  open_commands: OpenCommand[]
}
```

---

## Resposta do PostgREST (raw) vs. tipo TypeScript

```typescript
// Raw do PostgREST:
{
  id: "...",
  open_time: "...",
  total_amount: 54000, // centavos
  customers: { id: "...", name: "...", phone: "..." },       // objeto FK to-one
  cashier_ticket_items: [ { id: "..." }, { id: "..." } ]    // array FK one-to-many
}

// Transformado no Route Handler:
{
  id: "...",
  open_time: "...",
  total_amount: 540.00,          // reais
  customer: { id: "...", name: "...", phone: "..." },
  items_count: 2
}
```

---

## Índices recomendados

```sql
CREATE INDEX IF NOT EXISTS cashier_tickets_salon_open_idx
  ON public.cashier_tickets (salon_id, open_time DESC)
  WHERE is_paid = false AND deleted_at IS NULL;
```
