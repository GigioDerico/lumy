# Implementation Plan: Atualizar Agendamento

**Branch**: `023-update-appointment` | **Date**: 2026-04-22 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/023-update-appointment/spec.md`

## Summary

Implementar `PUT /api/appointments/:id` que permite admin/recepcionista atualizar `start_time`, `employee_id`, `status` e `notes` de um agendamento, com recálculo automático de `end_time`, detecção de conflito de horário e restrição de acesso para profissionais. Inclui migration 030 para adicionar `updated_at` à tabela `appointments`.

## Technical Context

**Language/Version**: TypeScript 5.x (strict mode), Next.js 16.2.4 App Router  
**Primary Dependencies**: Supabase JS client, Zod, React Query v5  
**Storage**: Supabase PostgreSQL — tabela `appointments` + migration 030  
**Target Platform**: Next.js Route Handler em `app/api/appointments/[id]/route.ts`  
**Project Type**: Web service — Route Handler REST  
**Performance Goals**: Resposta < 2s (SC-001)  
**Constraints**: Isolamento por `salon_id`; RLS habilitado; TypeScript strict sem `any` implícito

## Constitution Check

- [x] **Arquitetura**: Route Handler Next.js App Router; TypeScript strict; Supabase; Zod validação de body e params
- [x] **Multi-Tenancy**: `appointments.salon_id` em todos os filtros; RLS habilitado na tabela; isolamento verificado antes de qualquer update
- [x] **Qualidade**: Sem `any` implícito; sem formulários (API pura); datas em UTC; preço não envolvido nesta rota
- [x] **Segurança**: `service_role` key apenas no Route Handler (server-side); nenhuma mutação financeira
- [x] **Segmentação**: Handler em `app/api/`; tipos em `features/appointments/types.ts`; hook em `features/appointments/hooks/`; exports via `features/appointments/index.ts`

## Project Structure

### Documentation (this feature)

```text
specs/023-update-appointment/
├── plan.md              ← este arquivo
├── research.md          ✓
├── data-model.md        ✓
├── quickstart.md        ✓
├── contracts/api.md     ✓
└── tasks.md             (gerado por /speckit-tasks)
```

### Source Code

```text
supabase/migrations/
└── 030_appointments_add_updated_at.sql   ← NOVA (migration bloqueante)

app/api/appointments/[id]/
└── route.ts                              ← NOVA (GET detalhe + PUT update)

features/appointments/
├── types.ts                              ← MODIFICAR (adicionar UpdatedAppointment)
├── hooks/
│   └── use-update-appointment.ts         ← NOVO
└── index.ts                              ← MODIFICAR (exportar novos tipos/hook)
```

## Implementation Details

### Migration 030

```sql
-- supabase/migrations/030_appointments_add_updated_at.sql
ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DROP TRIGGER IF EXISTS set_updated_at ON public.appointments;
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
```

> **CRÍTICO**: A migration DEVE ser aplicada antes de qualquer teste do handler PUT.

### Tipos TypeScript (`features/appointments/types.ts`)

```typescript
export interface UpdateAppointmentPayload {
  start_time?: string;
  employee_id?: string;  // UUID interno de employees.id
  status?: AppointmentStatus;
  notes?: string | null;
}

export interface UpdatedAppointment {
  id: string;
  start_time: string;
  end_time: string;
  employee_id: string;
  status: AppointmentStatus;
  notes: string | null;
  updated_at: string;
}
```

### Route Handler: `app/api/appointments/[id]/route.ts`

```typescript
const ParamsSchema = z.object({
  id: z.string().uuid("id de agendamento inválido"),
});

const UpdateAppointmentSchema = z
  .object({
    start_time: z.string().datetime({ offset: true }).optional(),
    employee_id: z.string().uuid("employee_id inválido").optional(),
    status: z.enum(["Confirmado", "Pendente", "Finalizado", "Cancelado"]).optional(),
    notes: z.string().nullable().optional(),
  })
  .refine(
    (d) =>
      d.start_time !== undefined ||
      d.employee_id !== undefined ||
      d.status !== undefined ||
      d.notes !== undefined,
    { message: "informe ao menos um campo para atualizar" }
  );
```

**Fluxo do handler PUT**:

1. **Parse params** → `ParamsSchema.safeParse(await params)` → 400 se inválido
2. **Auth** → `createServerClient().auth.getUser()` → 401 se sem sessão
3. **Parse body** → `UpdateAppointmentSchema.safeParse(body)` → 400 se inválido
4. **Profile** → `createServiceRoleClient()` → SELECT `role, salon_id` WHERE `user_id = user.id` → 401 se não encontrado; 403 se role não permitido
5. **Restrição de profissional** → se `role === "professional"` E body tem `start_time` ou `employee_id` → 403 `forbidden_field`
6. **Buscar agendamento atual** → SELECT `id, status, start_time, end_time, employee_id, service_id, services(duration_minutes)` WHERE `id = appointmentId AND salon_id = profile.salon_id AND deleted_at IS NULL` → 404 se não encontrado
7. **Restrição de profissional (próprio)** → se `role === "professional"` → verificar que `appointment.employee_id === ownEmployeeId` → 403 se não for
8. **Verificar estado editável** → se body tem `start_time` ou `employee_id` E status atual é `Cancelado` ou `Finalizado` → 422 `appointment_not_editable`
9. **Validar employee_id** → se body tem `employee_id` → SELECT `id` WHERE `id = employee_id AND salon_id = profile.salon_id AND deleted_at IS NULL` → 422 `employee_not_found` se não encontrado
10. **Recalcular end_time** → se `start_time` ou `employee_id` no body:
    - `effectiveStartTime = body.start_time ?? currentAppointment.start_time`
    - `durationMs = services.duration_minutes * 60 * 1000`
    - `newEndTime = new Date(effectiveStartTime).getTime() + durationMs → ISO string`
11. **Verificar conflito** → se `start_time` ou `employee_id` no body:
    - `effectiveEmployeeId = body.employee_id ?? currentAppointment.employee_id`
    - Query: `appointments` WHERE `employee_id = effectiveEmployeeId AND deleted_at IS NULL AND status != 'Cancelado' AND id != appointmentId AND start_time < newEndTime AND end_time > effectiveStartTime`
    - Se resultado → 409 `appointment_conflict`
12. **Montar updateData** → spread condicional dos campos presentes; incluir `end_time` se recalculado
13. **UPDATE** → `.update(updateData).eq("id", appointmentId).eq("salon_id", profile.salon_id).is("deleted_at", null).select("id, start_time, end_time, employee_id, status, notes, updated_at").maybeSingle()`
14. **Retornar 200** com `UpdatedAppointment`

**Resolução de employee próprio (profissional)**:
```typescript
// Passo 7: buscar id UUID do próprio employee
const { data: ownEmp } = await adminClient
  .from("employees")
  .select("id")
  .eq("user_id", user.id)
  .eq("salon_id", profile.salon_id)
  .is("deleted_at", null)
  .maybeSingle<{ id: string }>();
if (!ownEmp || appointment.employee_id !== ownEmp.id) {
  return NextResponse.json({ error: "forbidden" }, { status: 403 });
}
```

**Query de busca do agendamento com serviço** (passo 6):
```typescript
type AppointmentWithService = {
  id: string;
  status: string;
  start_time: string;
  end_time: string;
  employee_id: string;
  services: { duration_minutes: number };
};

const { data: appointment } = await adminClient
  .from("appointments")
  .select("id, status, start_time, end_time, employee_id, services(duration_minutes)")
  .eq("id", appointmentId)
  .eq("salon_id", profile.salon_id)
  .is("deleted_at", null)
  .maybeSingle<AppointmentWithService>();
```

**Query de conflito** (passo 11):
```typescript
const { data: conflicts } = await adminClient
  .from("appointments")
  .select("id")
  .eq("employee_id", effectiveEmployeeId)
  .is("deleted_at", null)
  .neq("status", "Cancelado")
  .neq("id", appointmentId)
  .lt("start_time", newEndTime)
  .gt("end_time", effectiveStartTime)
  .limit(1);

if (conflicts && conflicts.length > 0) {
  return NextResponse.json({ error: "appointment_conflict", ... }, { status: 409 });
}
```

### Hook React Query (`features/appointments/hooks/use-update-appointment.ts`)

```typescript
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { UpdateAppointmentPayload, UpdatedAppointment } from "../types";

export function useUpdateAppointment(appointmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdateAppointmentPayload): Promise<UpdatedAppointment> => {
      const res = await fetch(`/api/appointments/${appointmentId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "update_appointment_error");
      }
      return res.json() as Promise<UpdatedAppointment>;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["appointments"] });
    },
  });
}
```

## Complexity Tracking

Nenhuma violação da Constitution. Fluxo direto: migration → handler → tipos → hook.
