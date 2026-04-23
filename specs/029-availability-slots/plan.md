# Implementation Plan: Buscar Disponibilidade

**Branch**: `029-availability-slots` | **Date**: 2026-04-22 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/029-availability-slots/spec.md`

## Summary

Implementar `GET /api/availability` que calcula e retorna slots de horário disponíveis para um funcionário em uma data, respeitando o horário comercial (09h–18h SP) e os agendamentos ativos existentes. Algoritmo: gerar candidatos a cada 15min, descartar os que sobreponham agendamentos ou ultrapassem 18h. Duração do slot determinada por `service_id`, `duration_minutes` ou padrão 45min.

## Technical Context

**Language/Version**: TypeScript 5.x strict, Next.js 16.2.4 App Router  
**Primary Dependencies**: Supabase JS client, Zod, React Query v5  
**Storage**: Supabase PostgreSQL — tabelas `employees`, `services`, `appointments` (somente leitura)  
**Target Platform**: Next.js Route Handler em `app/api/availability/route.ts`  
**Project Type**: Web service — Route Handler REST, GET only  
**Performance Goals**: Resposta < 1s (SC-001); algoritmo O(n×m) onde n = slots candidatos (~36 para 45min) e m = agendamentos do dia (tipicamente < 20)  
**Constraints**: Isolamento por `salon_id`; JWT obrigatório; TypeScript strict

## Constitution Check

- [x] **Arquitetura**: Route Handler Next.js App Router; TypeScript strict; Supabase; Zod para query params
- [x] **Multi-Tenancy**: `salon_id` via perfil autenticado; `employee_id` validado contra `salon_id`; `service_id` validado contra `salon_id`
- [x] **Qualidade**: Sem `any` implícito; sem formulários (GET puro); sem valores monetários; datas em UTC
- [x] **Segurança**: Sem chaves de API no bundle; sem mutações financeiras; `service_role` key server-side
- [x] **Segmentação**: Handler em `app/api/`; tipos em `features/appointments/types.ts`; hook em `features/appointments/hooks/`; exports via `features/appointments/index.ts`

## Project Structure

### Documentation (this feature)

```text
specs/029-availability-slots/
├── plan.md              ← este arquivo
├── research.md          ✓
├── data-model.md        ✓
├── quickstart.md        ✓
├── contracts/api.md     ✓
└── tasks.md             (gerado por /speckit-tasks)
```

### Source Code

```text
app/api/availability/
└── route.ts                                         ← NOVO

features/appointments/
├── types.ts                                         ← MODIFICAR (AvailabilitySlot, AvailabilityResponse, AvailabilityFilters)
├── hooks/
│   └── use-availability.ts                          ← NOVO
└── index.ts                                         ← MODIFICAR (novos exports)
```

## Implementation Details

### Tipos TypeScript (`features/appointments/types.ts`)

```typescript
export interface AvailabilitySlot {
  start_time: string;
  end_time: string;
  duration_minutes: number;
}

export interface AvailabilityResponse {
  employee_id: number;
  employee_name: string;
  date: string;
  available_slots: AvailabilitySlot[];
  total_available: number;
}

export interface AvailabilityFilters {
  employee_id: number;
  date: string;
  service_id?: string;
  duration_minutes?: number;
}
```

### Route Handler: `app/api/availability/route.ts`

```typescript
const ALLOWED_ROLES = ["admin", "receptionist", "professional"] as const;

const QuerySchema = z.object({
  employee_id: z.coerce.number().int().min(1, "employee_id é obrigatório"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date deve estar no formato YYYY-MM-DD"),
  service_id: z.string().uuid("service_id inválido").optional(),
  duration_minutes: z.coerce.number().int().min(1, "duration_minutes deve ser maior que zero").default(45),
});
```

**Fluxo do handler GET**:

1. **Auth** → `createServerClient().auth.getUser()` → 401 se sem sessão
2. **Parse query params** → `QuerySchema.safeParse(searchParams)` → 400 se inválido
3. **Profile** → `createServiceRoleClient()` → SELECT `role, salon_id` → 401/403
4. **Buscar employee** → SELECT `id, name` FROM `employees` WHERE `public_id = employee_id AND salon_id = profile.salon_id AND deleted_at IS NULL` → `.maybeSingle()` → 404 se não encontrado
5. **Determinar duração** → se `service_id` → SELECT `duration_minutes` FROM `services` WHERE `id = service_id AND salon_id = profile.salon_id AND deleted_at IS NULL` → `.maybeSingle()` → 404 `service_not_found` se não encontrado; usar `service.duration_minutes`; senão usar `params.duration_minutes` (default 45)
6. **Definir janela do dia** → `dayStart = new Date("YYYY-MMT09:00:00-03:00")` e `dayEnd = new Date("YYYY-MMT18:00:00-03:00")`
7. **Buscar agendamentos bloqueantes** → SELECT `start_time, end_time` FROM `appointments` WHERE `employee_id = employee.id AND salon_id = profile.salon_id AND deleted_at IS NULL AND status != 'Cancelado' AND start_time >= dayStart.toISOString() AND start_time < dayEnd.toISOString()` ORDER BY `start_time ASC`
8. **Gerar slots** → loop com `current = dayStart`, incremento de 15min, `slotEnd = current + durationMs`, descarta se `slotEnd > dayEnd` ou se overlap com qualquer agendamento bloqueante
9. **Retornar 200** com `AvailabilityResponse`

**Funções auxiliares**:

```typescript
function buildDayBounds(date: string): { dayStart: Date; dayEnd: Date } {
  const dayStart = new Date(`${date}T09:00:00-03:00`);
  const dayEnd = new Date(`${date}T18:00:00-03:00`);
  return { dayStart, dayEnd };
}

function hasOverlap(
  slotStart: Date,
  slotEnd: Date,
  busy: Array<{ start_time: string; end_time: string }>
): boolean {
  return busy.some(
    (b) =>
      slotStart < new Date(b.end_time) && slotEnd > new Date(b.start_time)
  );
}

function generateSlots(
  dayStart: Date,
  dayEnd: Date,
  durationMs: number,
  busy: Array<{ start_time: string; end_time: string }>
): AvailabilitySlot[] {
  const STEP_MS = 15 * 60 * 1000;
  const slots: AvailabilitySlot[] = [];
  let current = dayStart.getTime();

  while (current < dayEnd.getTime()) {
    const slotStart = new Date(current);
    const slotEnd = new Date(current + durationMs);
    if (slotEnd <= dayEnd && !hasOverlap(slotStart, slotEnd, busy)) {
      slots.push({
        start_time: slotStart.toISOString(),
        end_time: slotEnd.toISOString(),
        duration_minutes: durationMs / 60_000,
      });
    }
    current += STEP_MS;
  }
  return slots;
}
```

### Hook React Query (`features/appointments/hooks/use-availability.ts`)

```typescript
import { useQuery } from "@tanstack/react-query";
import type { AvailabilityFilters, AvailabilityResponse } from "../types";

export function useAvailability(filters: AvailabilityFilters) {
  return useQuery({
    queryKey: ["availability", filters],
    staleTime: 0, // disponibilidade sempre fresca
    enabled: Boolean(filters.employee_id && filters.date),
    queryFn: async () => {
      const params = new URLSearchParams({
        employee_id: String(filters.employee_id),
        date: filters.date,
        ...(filters.service_id && { service_id: filters.service_id }),
        ...(filters.duration_minutes && { duration_minutes: String(filters.duration_minutes) }),
      });
      const res = await fetch(`/api/availability?${params.toString()}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "availability_error");
      }
      return res.json() as Promise<AvailabilityResponse>;
    },
  });
}
```

## Complexity Tracking

Nenhuma violação da Constitution. Algoritmo O(n×m) é adequado — n ≤ 37 slots candidatos (09h–18h em passos de 15min), m ≤ agendamentos do dia (tipicamente < 20). Sem necessidade de otimização para este volume.
