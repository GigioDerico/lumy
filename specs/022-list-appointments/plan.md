# Implementation Plan: Listar Agendamentos

**Branch**: `022-list-appointments` | **Date**: 2026-04-22 | **Spec**: [spec.md](spec.md)  
**Input**: Feature specification from `/specs/022-list-appointments/spec.md`

## Summary

Criar `app/api/appointments/route.ts` com handler `GET` que lista agendamentos paginados com filtros opcionais (date, employee_id, customer_id, status). Requer uma migration para adicionar `notes text` à tabela `appointments`. O papel "professional" tem filtro automático pelo próprio `employee_id`. UI com `appointments-list.tsx` na feature `features/appointments/`, seguindo o Lumy Design System.

## Technical Context

**Language/Version**: TypeScript 5, Next.js 16.2.4 (App Router)  
**Primary Dependencies**: Supabase JS v2, React Query v5, Zod v3, shadcn/ui, date-fns-tz  
**Storage**: PostgreSQL via Supabase — migration 029 necessária  
**Testing**: Testes manuais via quickstart.md  
**Target Platform**: Dashboard desktop  
**Project Type**: Web SaaS multi-tenant  
**Performance Goals**: Listagem em < 1,5 segundos  
**Constraints**: Admin e recepcionista veem tudo; professional vê apenas os próprios; `price` em centavos; `status` = "Finalizado" (não "Concluído")  
**Scale/Scope**: 1 migration, 1 handler GET (novo arquivo), 1 hook, 1 componente UI, atualização de types/index.ts

## Constitution Check

- [X] **Arquitetura**: Next.js App Router, TypeScript strict, shadcn + Tailwind, Supabase, React Query, Zod ✓
- [X] **Multi-Tenancy**: `salon_id` do profile autenticado; professional forçado ao próprio employee_id; `deleted_at IS NULL` em todas as queries ✓
- [X] **Qualidade**: Sem `any` implícito; `price` em centavos (integer); datas em UTC no banco / fuso SP na conversão ✓
- [X] **Segurança**: `createServiceRoleClient` apenas no servidor; chaves não expostas ✓
- [X] **Segmentação**: Handler em `app/api/appointments/route.ts`; UI em `features/appointments/`; exports via `index.ts` ✓

## Project Structure

### Documentation (this feature)

```text
specs/022-list-appointments/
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
└── 029_appointments_add_notes.sql            ← CRIAR

app/api/appointments/route.ts                 ← CRIAR: export async function GET()

features/appointments/
├── types.ts                                  ← MODIFICAR: adicionar AppointmentListItem, AppointmentsListResponse, AppointmentsListFilters
├── index.ts                                  ← MODIFICAR: exportar useAppointments, AppointmentsList
├── hooks/
│   └── use-appointments.ts                   ← CRIAR
└── components/
    └── appointments-list.tsx                 ← CRIAR
```

## Implementation Details

### Migration 029 — `supabase/migrations/029_appointments_add_notes.sql`

```sql
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS notes text;
```

### Handler GET — `app/api/appointments/route.ts`

```typescript
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const LIMIT = 20;

const QuerySchema = z.object({
  page:        z.coerce.number().int().min(1).default(1),
  date:        z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date deve estar no formato YYYY-MM-DD").optional(),
  employee_id: z.string().uuid("employee_id inválido").optional(),
  customer_id: z.string().uuid("customer_id inválido").optional(),
  status:      z.enum(["Confirmado", "Pendente", "Finalizado", "Cancelado"]).optional(),
});

function getDateBoundsUTC(date: string): { gte: string; lt: string } {
  const todayStart = new Date(`${date}T00:00:00-03:00`);
  const todayEnd   = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
  return { gte: todayStart.toISOString(), lt: todayEnd.toISOString() };
}

type ProfileRow = { role: string; salon_id: string; user_id: string };

export async function GET(request: NextRequest) {
  // 1. Auth
  const supabase = await createServerClient();
  const { data: { user }, error: sessionError } = await supabase.auth.getUser();
  if (sessionError || !user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  // 2. Query params
  const searchParams = request.nextUrl.searchParams;
  const parsed = QuerySchema.safeParse({
    page:        searchParams.get("page")        ?? undefined,
    date:        searchParams.get("date")        ?? undefined,
    employee_id: searchParams.get("employee_id") ?? undefined,
    customer_id: searchParams.get("customer_id") ?? undefined,
    status:      searchParams.get("status")      ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }
  const { page, date, employee_id, customer_id, status } = parsed.data;

  // 3. Profile
  const adminClient = createServiceRoleClient();
  const { data: profile } = await adminClient
    .from("profiles")
    .select("role, salon_id, user_id")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();
  if (!profile) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!["admin", "receptionist", "professional"].includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  // 4. Professional role: force own employee_id
  let effectiveEmployeeId: string | undefined = employee_id;
  if (profile.role === "professional") {
    const { data: emp } = await adminClient
      .from("employees")
      .select("id")
      .eq("user_id", user.id)
      .eq("salon_id", profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<{ id: string }>();
    effectiveEmployeeId = emp?.id ?? undefined;
  }

  try {
    // 5. Build base filter
    const applyFilters = <T>(q: T & object): T => {
      let query = q as unknown as ReturnType<typeof adminClient.from>;
      query = query.eq("salon_id", profile.salon_id).is("deleted_at", null);
      if (date) {
        const { gte, lt } = getDateBoundsUTC(date);
        query = query.gte("start_time", gte).lt("start_time", lt);
      }
      if (effectiveEmployeeId) query = query.eq("employee_id", effectiveEmployeeId);
      if (customer_id)         query = query.eq("customer_id", customer_id);
      if (status)              query = query.eq("status", status);
      return query as unknown as T;
    };

    // 6. Count query
    const countQuery = applyFilters(
      adminClient.from("appointments").select("id", { count: "exact", head: true })
    );
    const { count: total, error: countError } = await countQuery;
    if (countError) throw countError;

    // 7. Data query
    const offset = (page - 1) * LIMIT;
    const dataQuery = applyFilters(
      adminClient.from("appointments").select(
        "id, status, start_time, end_time, notes, created_at, customers(id, name, phone), services(id, name, duration_minutes, price), employees(public_id, name)"
      )
    ).order("start_time", { ascending: false }).range(offset, offset + LIMIT - 1);

    const { data, error: queryError } = await dataQuery;
    if (queryError) throw queryError;

    const appointments = ((data ?? []) as unknown as Array<{
      id: string; status: string; start_time: string; end_time: string;
      notes: string | null; created_at: string;
      customers: { id: string; name: string; phone: string | null };
      services: { id: string; name: string; duration_minutes: number; price: number };
      employees: { public_id: number; name: string };
    }>).map(row => ({
      id: row.id,
      status: row.status,
      start_time: row.start_time,
      end_time: row.end_time,
      notes: row.notes,
      created_at: row.created_at,
      customer: row.customers,
      service: row.services,
      employee: { id: row.employees.public_id, name: row.employees.name },
    }));

    return NextResponse.json({ page, limit: LIMIT, total: total ?? 0, appointments });
  } catch {
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
```

### Hook — `features/appointments/hooks/use-appointments.ts`

Padrão de `useEmployees` / `useCustomers`:
- `useQuery` com `queryKey: ["appointments", "list", filters]` e `staleTime: 30_000`
- `queryFn` chama `fetch("/api/appointments?" + new URLSearchParams(filtrosDefinidos))`
- Retorna `AppointmentsListResponse`

### Tipos adicionais em `features/appointments/types.ts`

```typescript
export interface AppointmentListItem {
  id:         string;
  customer:   { id: string; name: string; phone: string | null };
  service:    { id: string; name: string; price: number; duration_minutes: number };
  employee:   { id: number; name: string };
  start_time: string;
  end_time:   string;
  status:     AppointmentStatus;
  notes:      string | null;
  created_at: string;
}

export interface AppointmentsListResponse {
  page:         number;
  limit:        number;
  total:        number;
  appointments: AppointmentListItem[];
}

export interface AppointmentsListFilters {
  page?:        number;
  date?:        string;
  employee_id?: string;
  customer_id?: string;
  status?:      AppointmentStatus;
}
```

### Componente — `features/appointments/components/appointments-list.tsx`

Espelha `employees-list.tsx` com:
- Filtro de data (input `type="date"` ou DatePicker shadcn) e filtro de status (Select shadcn)
- Tabela com colunas: Cliente, Serviço, Funcionário, Horário início, Duração, Status, Observações
- Paginação com botões Anterior/Próximo
- Estado vazio: "Nenhum agendamento encontrado"
- Lumy Design System: `bg-primary` (Plum-600) para ações, `bg-muted` (Cream) para fundo, `text-muted-foreground` (Slate), `border-border` (Warm Border), font Inter via `font-sans`
- Status com badges coloridos: Confirmado (verde), Pendente (amarelo), Finalizado (cinza), Cancelado (vermelho)

### Correção de spec: `status` = "Finalizado" (não "Concluído")

O valor canônico no banco é `"Finalizado"` (CHECK constraint migration 006). A spec assumiu "Concluído" — corrigido na implementação.

## Migrations

1 migration necessária:
- `029_appointments_add_notes.sql` — adiciona `notes text NULL` à tabela `appointments`

Aplicar via `supabase db push` antes de testar o handler.

## Complexity Tracking

Sem violações da constituição.
