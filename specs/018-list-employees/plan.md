# Implementation Plan: Listar Funcionários

**Branch**: `018-list-employees` | **Date**: 2026-04-22 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `/specs/018-list-employees/spec.md`

## Summary

Implementar `GET /api/employees` com paginação, busca por nome/e-mail e métricas agregadas (total de serviços e comissões) por funcionário. Requer três migrations: expandir `employees` (email, phone, user_id, public_id), expandir o stub `cashier_ticket_items` (employee_id, service_id, price) e criar a RPC `get_employees_list`. UI em `features/employees/` com página em `app/(dashboard)/funcionarios/`, seguindo o Lumy Design System (tokens Plum/Rose/Cream/Inter).

## Technical Context

**Language/Version**: TypeScript 5, Next.js 16.2.4 (App Router)  
**Primary Dependencies**: Supabase JS v2, React Query v5, Zod v3, Next.js Route Handlers  
**Storage**: PostgreSQL via Supabase — migrations 022, 023, 024 necessárias  
**Testing**: Testes manuais via quickstart.md  
**Target Platform**: Dashboard desktop (Next.js server + client)  
**Project Type**: Web SaaS multi-tenant  
**Performance Goals**: Listagem em < 2 segundos  
**Constraints**: Admin-only; isolamento por `salon_id`  
**Scale/Scope**: Novo módulo completo — 3 migrations, 1 RPC, 1 route handler, 1 feature module, 1 page

## Constitution Check

- [X] **Arquitetura**: Next.js App Router, TypeScript strict, Tailwind + shadcn, Supabase, React Query, Zod ✓
- [X] **Multi-Tenancy**: Filtro obrigatório por `salon_id` na RPC; `employees` tem `salon_id NOT NULL`; RLS habilitado ✓
- [X] **Qualidade**: Sem `any` implícito; Zod valida query params; dinheiro em centavos no banco (÷100 no handler); datas em UTC ✓
- [X] **Segurança**: `createServiceRoleClient` só no servidor; chaves não expostas ✓
- [X] **Segmentação**: Feature em `features/employees/`; exports via `index.ts`; UI usa tokens Lumy Design System ✓

## Project Structure

### Documentation (this feature)

```text
specs/018-list-employees/
├── plan.md           ← este arquivo
├── research.md       ← decisões técnicas (Phase 0)
├── data-model.md     ← modelo de dados (Phase 1)
├── quickstart.md     ← cenários de integração (Phase 1)
├── contracts/
│   └── api.md        ← contrato REST (Phase 1)
└── tasks.md          ← gerado por /speckit-tasks
```

### Source Code

```text
supabase/migrations/
├── 022_expand_employees_columns.sql       ← CRIAR
├── 023_expand_cashier_ticket_items.sql    ← CRIAR
└── 024_create_get_employees_list.sql      ← CRIAR (RPC PL/pgSQL)

app/api/employees/
└── route.ts                               ← CRIAR: GET handler

features/employees/
├── types.ts                               ← CRIAR
├── index.ts                               ← CRIAR
├── hooks/
│   └── use-employees.ts                   ← CRIAR
└── components/
    └── employees-list.tsx                 ← CRIAR

app/(dashboard)/funcionarios/
└── page.tsx                               ← CRIAR
```

## Implementation Details

### Migration 022 — `supabase/migrations/022_expand_employees_columns.sql`

```sql
ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS email     text,
  ADD COLUMN IF NOT EXISTS phone     text,
  ADD COLUMN IF NOT EXISTS user_id   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS public_id integer GENERATED ALWAYS AS IDENTITY;

CREATE UNIQUE INDEX IF NOT EXISTS employees_public_id_idx
  ON public.employees (public_id);
```

### Migration 023 — `supabase/migrations/023_expand_cashier_ticket_items.sql`

```sql
ALTER TABLE public.cashier_ticket_items
  ADD COLUMN IF NOT EXISTS employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS service_id  uuid REFERENCES public.services(id)  ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS price       integer; -- centavos

CREATE INDEX IF NOT EXISTS cti_employee_idx
  ON public.cashier_ticket_items (employee_id)
  WHERE deleted_at IS NULL;
```

### Migration 024 — `supabase/migrations/024_create_get_employees_list.sql`

Função PL/pgSQL com padrão idêntico a `get_customers_list` (migration 012):
- `SECURITY DEFINER`, `search_path = public`
- COUNT total para paginação (query separada)
- LEFT JOIN com `cashier_ticket_items` e `services` para métricas
- Busca ILIKE em `name` e `email`
- Retorna `jsonb` com `{ employees, total_count }`

### Route Handler — `app/api/employees/route.ts`

Padrão idêntico ao GET de `app/api/customers/route.ts`:
- `QuerySchema` com `page`, `limit`, `search` (mesmas validações)
- Auth: `createServerClient` + `createServiceRoleClient`
- Role check: somente `admin` (sem receptionist)
- RPC: `adminClient.rpc("get_employees_list", { p_salon_id, p_search, p_limit, p_offset })`
- Mapeia `total_commissions` ÷ 100 para reais
- Retorna `EmployeesResponse`

### Hook — `features/employees/hooks/use-employees.ts`

```typescript
"use client";
import { useQuery } from "@tanstack/react-query";
import type { EmployeesFilters, EmployeesResponse } from "../types";

export function useEmployees(filters: EmployeesFilters = {}) {
  const { page = 1, limit = 20, search = "" } = filters;
  return useQuery({
    queryKey: ["employees", { page, limit, search }],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: String(limit), search });
      const res = await fetch(`/api/employees?${params}`);
      if (!res.ok) throw new Error("fetch_employees_error");
      return res.json() as Promise<EmployeesResponse>;
    },
    staleTime: 30_000,
  });
}
```

### UI — `features/employees/components/employees-list.tsx`

Espelha `customers-list.tsx` com adaptações:
- Avatar com iniciais (`bg-muted`, `text-muted-foreground`)
- Métricas por funcionário: `total_services` + `total_commissions` (formatado em BRL)
- Busca com `useDebounce` de 400ms
- Paginação com ChevronLeft/ChevronRight
- Skeleton durante loading
- **Lumy Design System**: `bg-primary` (Plum-600), `bg-muted` (Cream), `text-muted-foreground` (Slate), `border` (Warm Border), fonte Inter via `--font-sans`

### Página — `app/(dashboard)/funcionarios/page.tsx`

Server Component simples que renderiza `<EmployeesList />` dentro do layout do dashboard.

## Migrations

3 migrations sequenciais obrigatórias:
1. `022_expand_employees_columns.sql`
2. `023_expand_cashier_ticket_items.sql`
3. `024_create_get_employees_list.sql`

Aplicar via `supabase db push` após criação dos arquivos SQL.

## Complexity Tracking

Sem violações da constituição.
