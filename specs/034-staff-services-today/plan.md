# Implementation Plan: Listar Serviços do Dia

**Branch**: `034-staff-services-today` | **Date**: 2026-04-23 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/034-staff-services-today/spec.md`

## Summary

Implementar `GET /api/staff/[id]/services-today` que retorna todos os serviços lançados por um funcionário no dia corrente (fuso America/Sao_Paulo). Funcionários só consultam os próprios serviços; admin/receptionist consultam qualquer funcionário do salão. Feature somente leitura — sem migrations. Preço armazenado em centavos, retornado em reais.

## Technical Context

**Language/Version**: TypeScript 5.x strict, Next.js 16.2.4 App Router  
**Primary Dependencies**: Supabase JS client, Zod, React Query v5  
**Storage**: Supabase PostgreSQL — tabelas `cashier_ticket_items`, `services`, `cashier_tickets`, `customers`, `employees` (somente leitura)  
**Target Platform**: Next.js Route Handler dinâmico em `app/api/staff/[id]/services-today/route.ts`  
**Project Type**: Web service — Route Handler REST, GET  
**Performance Goals**: Resposta < 1s (SC-001); query com 4 JOINs, tipicamente < 50 itens/dia por funcionário  
**Constraints**: Isolamento por `salon_id`; JWT obrigatório; profissional vê apenas os próprios serviços; TypeScript strict; sem migrations

## Constitution Check

- [x] **Arquitetura**: Route Handler GET justificado (REST mobile); TypeScript strict; Supabase; Zod para params
- [x] **Multi-Tenancy**: Lookup de employee por `public_id + salon_id`; dados de `cashier_ticket_items` isolados por `salon_id` do employee validado
- [x] **Qualidade**: Sem `any` implícito; `price` em centavos no DB → reais na resposta (`/ 100`); datas em UTC
- [x] **Segurança**: Chaves server-side apenas; sem mutações financeiras; controle de acesso por role
- [x] **Segmentação**: Route em `app/api/staff/`; tipos e hook em `features/commands/` (módulo Mobile/Commands)

**Violation justificada**: Route Handler em vez de Server Action — endpoint REST consumido por clientes mobile.

## Project Structure

### Documentation (this feature)

```text
specs/034-staff-services-today/
├── plan.md              ← este arquivo
├── research.md          ✓
├── data-model.md        ✓
├── quickstart.md        ✓
├── contracts/api.md     ✓
└── tasks.md             (gerado por /speckit-tasks)
```

### Source Code

```text
app/api/staff/[id]/services-today/
└── route.ts                                              ← NOVO

features/commands/
├── types.ts                                              ← MODIFICAR (StaffServiceItem, StaffServicesTodayResponse)
├── hooks/
│   └── use-staff-services-today.ts                       ← NOVO
└── index.ts                                              ← MODIFICAR (novos exports)
```

## Implementation Details

### Tipos TypeScript (`features/commands/types.ts`)

```typescript
export interface StaffServiceItem {
  id: string;         // UUID do cashier_ticket_item
  comanda_id: string; // UUID do cashier_ticket
  service_name: string;
  customer_name: string;
  price: number;      // em reais
  created_at: string; // ISO 8601 UTC
}

export interface StaffServicesTodayResponse {
  employee_id: number;   // public_id
  employee_name: string;
  date: string;          // YYYY-MM-DD (data consultada no fuso SP)
  services: StaffServiceItem[];
  total_services: number;
  total_value: number;   // em reais
}
```

### Route Handler: `app/api/staff/[id]/services-today/route.ts`

**Parâmetros dinâmicos**: `{ params: Promise<{ id: string }> }` (Next.js 16 App Router)

**Zod Schema**:
```typescript
const ParamsSchema = z.object({
  id: z.coerce.number().int().min(1, "id de funcionário inválido"),
});
```

**Fluxo do handler GET**:

1. **Auth** → `createServerClient().auth.getUser()` → 401
2. **Parse params** → `ParamsSchema.safeParse({ id: (await params).id })` → 400
3. **Profile** → `createServiceRoleClient()` → SELECT `role, salon_id` → 401/403
4. **Buscar employee** por `public_id`: `SELECT id, name FROM employees WHERE public_id = params.id AND salon_id = profile.salon_id AND deleted_at IS NULL` → `.maybeSingle()` → 404 `not_found`
5. **Controle de acesso**: se `role === 'professional'` → verificar `employees.user_id = user.id`; se diferente → 403 `forbidden`
6. **Definir janela do dia SP**: `dayStart = new Date("${date}T00:00:00-03:00")`, `dayEnd = new Date("${date}T00:00:00-03:00" + 24h)` onde `date` = hoje em SP
7. **Query itens**: `SELECT cti.id, cti.cashier_ticket_id, cti.price, cti.created_at, s.name AS service_name, c.name AS customer_name FROM cashier_ticket_items cti JOIN services s ON cti.service_id = s.id JOIN cashier_tickets ct ON cti.cashier_ticket_id = ct.id JOIN customers c ON ct.customer_id = c.id WHERE cti.employee_id = employee.id AND cti.created_at >= dayStart AND cti.created_at < dayEnd AND cti.deleted_at IS NULL ORDER BY cti.created_at ASC`
8. **Calcular totais**: `total_services = items.length`, `total_value = sum(price) / 100` (null → 0)
9. **Retornar 200** com `StaffServicesTodayResponse`

**Determinar "hoje" em SP**:
```typescript
function getSpToday(): { date: string; dayStart: Date; dayEnd: Date } {
  const now = new Date();
  // SP = UTC-3; formata YYYY-MM-DD no fuso SP
  const spDate = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  const date = spDate.toISOString().slice(0, 10);
  const dayStart = new Date(`${date}T00:00:00-03:00`);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  return { date, dayStart, dayEnd };
}
```

### Hook React Query (`features/commands/hooks/use-staff-services-today.ts`)

```typescript
export function useStaffServicesToday(employeeId: number) {
  return useQuery({
    queryKey: ["staff", "services-today", employeeId],
    staleTime: 30_000,
    enabled: Boolean(employeeId),
    queryFn: async () => {
      const res = await fetch(`/api/staff/${employeeId}/services-today`);
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "staff_services_today_error");
      }
      return res.json() as Promise<StaffServicesTodayResponse>;
    },
  });
}
```

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|--------------------------------------|
| Route Handler (não Server Action) | Endpoint REST mobile | Server Actions não acessíveis por clientes mobile |
| Rota dinâmica `[id]` | Padrão RESTful para recurso por ID | Query param seria inconsistente com o padrão do projeto |
