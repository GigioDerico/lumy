# Data Model: Agendamentos do Dia

**Branch**: `005-appointments-today` | **Date**: 2026-04-20

> Este feature é somente-leitura. Documenta o schema esperado das tabelas **owned por outras features** (Funções #1–5, #24–30) e os tipos TypeScript que este feature define.

---

## Tabelas do banco (owned externamente)

### `public.appointments`

| Coluna | Tipo | Notas |
|--------|------|-------|
| `id` | `uuid` PK | |
| `salon_id` | `uuid` NOT NULL | FK → `salons.id` |
| `customer_id` | `uuid` NOT NULL | FK → `customers.id` |
| `service_id` | `uuid` NOT NULL | FK → `services.id` |
| `employee_id` | `uuid` NOT NULL | FK → `employees.id` |
| `status` | `text` NOT NULL | `'Confirmado'` \| `'Pendente'` \| `'Finalizado'` \| `'Cancelado'` |
| `start_time` | `timestamptz` NOT NULL | Armazenado em UTC |
| `end_time` | `timestamptz` NOT NULL | Armazenado em UTC |
| `deleted_at` | `timestamptz` | Soft delete |
| `created_at` | `timestamptz` | |

### `public.customers`

| Coluna | Tipo | Notas |
|--------|------|-------|
| `id` | `uuid` PK | |
| `salon_id` | `uuid` NOT NULL | FK → `salons.id` |
| `name` | `text` NOT NULL | |
| `phone` | `text` | Formato `(DD) 9DDDD-DDDD` |
| `deleted_at` | `timestamptz` | Soft delete |

### `public.services`

| Coluna | Tipo | Notas |
|--------|------|-------|
| `id` | `uuid` PK | |
| `salon_id` | `uuid` NOT NULL | FK → `salons.id` |
| `name` | `text` NOT NULL | |
| `duration_minutes` | `integer` NOT NULL | Duração em minutos |
| `price` | `integer` NOT NULL | Valor em **centavos** |
| `deleted_at` | `timestamptz` | Soft delete |

### `public.employees`

| Coluna | Tipo | Notas |
|--------|------|-------|
| `id` | `uuid` PK | |
| `salon_id` | `uuid` NOT NULL | FK → `salons.id` |
| `name` | `text` NOT NULL | |
| `deleted_at` | `timestamptz` | Soft delete |

---

## Foreign Keys necessárias (para PostgREST nested select)

```sql
-- Estas FKs devem existir para que o Supabase JS resolva os joins automaticamente
ALTER TABLE public.appointments
  ADD CONSTRAINT appointments_customer_id_fkey
    FOREIGN KEY (customer_id) REFERENCES public.customers(id),
  ADD CONSTRAINT appointments_service_id_fkey
    FOREIGN KEY (service_id) REFERENCES public.services(id),
  ADD CONSTRAINT appointments_employee_id_fkey
    FOREIGN KEY (employee_id) REFERENCES public.employees(id);
```

---

## Tipos TypeScript (owned por este feature)

Arquivo: `features/appointments/types.ts`

```typescript
export type AppointmentStatus = 'Confirmado' | 'Pendente' | 'Finalizado' | 'Cancelado'

export interface AppointmentCustomer {
  id: string
  name: string
  phone: string | null
}

export interface AppointmentService {
  id: string
  name: string
  duration_minutes: number
  price: number // em reais
}

export interface AppointmentEmployee {
  id: string
  name: string
}

export interface Appointment {
  id: string
  status: AppointmentStatus
  start_time: string // ISO 8601 UTC
  end_time: string   // ISO 8601 UTC
  customer: AppointmentCustomer
  service: AppointmentService
  employee: AppointmentEmployee
}

export interface TodayAppointmentsResponse {
  count: number
  appointments: Appointment[]
}

export interface TodayAppointmentsFilters {
  employee_id?: string
  status?: AppointmentStatus
}
```

---

## Índices recomendados

```sql
-- Consultas por salon_id + start_time (filtro de "hoje")
CREATE INDEX IF NOT EXISTS appointments_salon_start_idx
  ON public.appointments (salon_id, start_time)
  WHERE deleted_at IS NULL;

-- Filtro adicional por employee_id
CREATE INDEX IF NOT EXISTS appointments_salon_employee_idx
  ON public.appointments (salon_id, employee_id)
  WHERE deleted_at IS NULL;
```

---

## Resposta do PostgREST (raw) vs. tipo TypeScript

O Supabase JS retorna related tables como arrays (mesmo para FK many-to-one):

```typescript
// Raw do PostgREST:
{
  id: "...",
  status: "Confirmado",
  start_time: "...",
  end_time: "...",
  customers: { id: "...", name: "...", phone: "..." },  // objeto (FK to-one)
  services:  { id: "...", name: "...", duration_minutes: 45, price: 15000 }, // centavos
  employees: { id: "...", name: "..." }
}

// Transformado no Route Handler:
{
  id: "...",
  status: "Confirmado",
  start_time: "...",
  end_time: "...",
  customer: { id: "...", name: "...", phone: "..." },
  service:  { id: "...", name: "...", duration_minutes: 45, price: 150.00 }, // reais
  employee: { id: "...", name: "..." }
}
```
