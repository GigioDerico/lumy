# Data Model: Dashboard Metrics

**Branch**: `004-dashboard-metrics` | **Date**: 2026-04-20

> Este feature é somente-leitura — não cria nem altera tabelas. Documenta o schema esperado das tabelas **owned por outras features** (Funções #1–5, #9–19) e os tipos TypeScript que este feature define.

---

## Tabelas do banco (owned externamente)

### `public.appointments`

| Coluna | Tipo | Notas |
|--------|------|-------|
| `id` | `uuid` PK | |
| `salon_id` | `uuid` NOT NULL | FK → `salons.id` |
| `service_id` | `uuid` NOT NULL | FK → `services.id` |
| `customer_id` | `uuid` | FK → `customers.id` |
| `status` | `text` NOT NULL | `'Finalizado'` \| `'Confirmado'` \| `'Pendente'` |
| `scheduled_date` | `timestamptz` NOT NULL | Armazenado em UTC |
| `deleted_at` | `timestamptz` | Soft delete |
| `created_at` | `timestamptz` | |

### `public.cashier_tickets`

| Coluna | Tipo | Notas |
|--------|------|-------|
| `id` | `uuid` PK | |
| `salon_id` | `uuid` NOT NULL | FK → `salons.id` |
| `appointment_id` | `uuid` | FK → `appointments.id` (nullable para vendas diretas) |
| `total_amount` | `integer` NOT NULL | Valor em **centavos** |
| `is_paid` | `boolean` NOT NULL | |
| `payment_method` | `text` | `'dinheiro'` \| `'pix'` \| `'cartao'` |
| `close_time` | `timestamptz` | Data/hora do fechamento (UTC) |
| `deleted_at` | `timestamptz` | Soft delete |

### `public.services`

| Coluna | Tipo | Notas |
|--------|------|-------|
| `id` | `uuid` PK | |
| `salon_id` | `uuid` NOT NULL | FK → `salons.id` |
| `name` | `text` NOT NULL | |
| `deleted_at` | `timestamptz` | Soft delete |

### `public.customers`

| Coluna | Tipo | Notas |
|--------|------|-------|
| `id` | `uuid` PK | |
| `salon_id` | `uuid` NOT NULL | FK → `salons.id` |
| `deleted_at` | `timestamptz` | Soft delete |

---

## Tipos TypeScript (owned por este feature)

Arquivo: `features/dashboard/types.ts`

```typescript
export interface TopService {
  id: string;
  name: string;
  count: number;
  revenue: number; // em reais (cents / 100)
}

export interface TodayAppointments {
  total: number;
  confirmed: number;
  pending: number;
  completed: number;
}

export interface RevenueByPaymentMethod {
  dinheiro: number;
  pix: number;
  cartao: number;
  [key: string]: number; // outros métodos eventuais
}

export interface DashboardMetrics {
  total_sales: number;
  total_revenue: number;
  total_services: number;
  total_customers: number;
  revenue_by_payment_method: RevenueByPaymentMethod;
  today_appointments: TodayAppointments;
  top_services: TopService[];
  revenue_this_month: number;
  revenue_this_week: number;
  revenue_today: number;
  generated_at: string; // ISO 8601
}
```

---

## Índices recomendados (para as tabelas externas)

Estes índices devem ser criados pelas features que ownam as tabelas. Documentados aqui para referência durante code review:

```sql
-- appointments: queries por salon_id + status + scheduled_date
CREATE INDEX IF NOT EXISTS appointments_salon_status_date_idx
  ON public.appointments (salon_id, status, scheduled_date)
  WHERE deleted_at IS NULL;

-- cashier_tickets: queries por salon_id + is_paid + close_time
CREATE INDEX IF NOT EXISTS cashier_tickets_salon_paid_time_idx
  ON public.cashier_tickets (salon_id, is_paid, close_time)
  WHERE deleted_at IS NULL;

-- services: queries por salon_id
CREATE INDEX IF NOT EXISTS services_salon_idx
  ON public.services (salon_id)
  WHERE deleted_at IS NULL;

-- customers: queries por salon_id
CREATE INDEX IF NOT EXISTS customers_salon_idx
  ON public.customers (salon_id)
  WHERE deleted_at IS NULL;
```
