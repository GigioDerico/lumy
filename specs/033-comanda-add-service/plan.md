# Implementation Plan: Lançar Serviço na Comanda

**Branch**: `033-comanda-add-service` | **Date**: 2026-04-23 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `specs/033-comanda-add-service/spec.md`

## Summary

Implementar `POST /api/commands/add-service` que localiza ou cria uma comanda aberta para um cliente e insere um item de serviço com o preço informado, atualizando o `total_amount` de forma atômica. Inclui migration para tabela de auditoria financeira exigida pela Constitution. Preço aceito em reais (float) na API, convertido para centavos (integer) no banco — mesmo padrão do endpoint existente `GET /api/commands/open`.

## Technical Context

**Language/Version**: TypeScript 5.x strict, Next.js 16.2.4 App Router  
**Primary Dependencies**: Supabase JS client, Zod, React Query v5  
**Storage**: Supabase PostgreSQL — tabelas `cashier_tickets`, `cashier_ticket_items`, `services`, `customers`, `financial_audit_log` (nova)  
**Target Platform**: Next.js Route Handler em `app/api/commands/add-service/route.ts`  
**Project Type**: Web service — Route Handler REST, POST  
**Performance Goals**: Resposta < 1s (SC-001); operação envolve 3–4 queries sequenciais  
**Constraints**: Isolamento por `salon_id`; JWT obrigatório; preço em centavos; auditoria financeira obrigatória; TypeScript strict

## Constitution Check

- [x] **Arquitetura**: Route Handler justificado (endpoint mobile REST); TypeScript strict; Supabase; Zod para body
- [x] **Multi-Tenancy**: `cashier_tickets` e `cashier_ticket_items` já têm `salon_id NOT NULL` e RLS habilitado; novo `financial_audit_log` terá `salon_id NOT NULL` e RLS
- [x] **Qualidade**: Sem `any` implícito; `price` armazenado como `integer` centavos; datas em UTC
- [x] **Segurança**: `service_role` key server-side; mutation financeira → `financial_audit_log` com `user_id`, `salon_id`, `amount_before`, `amount_after`
- [x] **Segmentação**: Route em `app/api/commands/`; tipos em `features/commands/types.ts`; hook em `features/commands/hooks/`; exports via `features/commands/index.ts`

**Violation justificada**: Route Handler em vez de Server Action — este endpoint é consumido por clientes mobile via REST (cabeçalhos HTTP específicos, sem contexto Next.js).

## Project Structure

### Documentation (this feature)

```text
specs/033-comanda-add-service/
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
└── 032_create_financial_audit_log.sql                    ← NOVO

app/api/commands/add-service/
└── route.ts                                              ← NOVO

features/commands/
├── types.ts                                              ← MODIFICAR (AddServicePayload, AddServiceResponse)
├── hooks/
│   └── use-add-service.ts                                ← NOVO
└── index.ts                                              ← MODIFICAR (novos exports)
```

## Implementation Details

### Migration: `financial_audit_log`

```sql
CREATE TABLE IF NOT EXISTS public.financial_audit_log (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id      uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL,
  action        text NOT NULL,    -- ex.: 'add_service', 'pay_ticket'
  entity_type   text NOT NULL,    -- ex.: 'cashier_ticket_item'
  entity_id     uuid NOT NULL,
  amount_before integer,          -- centavos (null se entidade nova)
  amount_after  integer,          -- centavos
  created_at    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.financial_audit_log ENABLE ROW LEVEL SECURITY;
CREATE INDEX financial_audit_log_salon_idx ON public.financial_audit_log (salon_id, created_at DESC);
```

### Tipos TypeScript (`features/commands/types.ts`)

```typescript
export interface AddServicePayload {
  customer_id: string;  // UUID
  service_id: string;   // UUID
  price: number;        // em reais (ex.: 150.00)
}

export interface ComandaUpdated {
  id: string;
  total_amount: number;  // em reais
  items_count: number;
}

export interface AddServiceResponse {
  id: string;           // UUID do item criado
  comanda_id: string;   // UUID da cashier_ticket
  service_id: string;
  employee_id: string;
  price: number;        // em reais
  created_at: string;   // ISO 8601 UTC
  comanda_updated: ComandaUpdated;
}
```

### Route Handler: `app/api/commands/add-service/route.ts`

**Zod Schema**:
```typescript
const BodySchema = z.object({
  customer_id: z.string().uuid("customer_id inválido"),
  service_id: z.string().uuid("service_id inválido"),
  price: z.number().min(0, "price não pode ser negativo"),
});
```

**Fluxo do handler POST**:

1. **Auth** → `createServerClient().auth.getUser()` → 401 se sem sessão
2. **Parse body** → `BodySchema.safeParse(await request.json())` → 400 se inválido
3. **Profile** → `createServiceRoleClient()` → SELECT `role, salon_id` → 401 sem perfil; 403 se role não permitido
4. **Buscar employee** do profissional autenticado: `SELECT id FROM employees WHERE user_id = user.id AND salon_id = profile.salon_id AND deleted_at IS NULL` → `.maybeSingle()` (employee_id para o item)
5. **Validar customer**: `SELECT id FROM customers WHERE id = customer_id AND salon_id = profile.salon_id AND deleted_at IS NULL` → `.maybeSingle()` → 404 `customer_not_found`
6. **Validar service**: `SELECT id FROM services WHERE id = service_id AND salon_id = profile.salon_id AND deleted_at IS NULL` → `.maybeSingle()` → 404 `service_not_found`
7. **Find-or-create comanda**: `SELECT id FROM cashier_tickets WHERE customer_id = customer_id AND salon_id = profile.salon_id AND is_paid = false AND deleted_at IS NULL ORDER BY open_time DESC LIMIT 1` → se nenhuma, INSERT nova comanda
8. **Converter preço**: `price_centavos = Math.round(params.price * 100)`
9. **INSERT item**: `cashier_ticket_items (cashier_ticket_id, salon_id, service_id, employee_id, price)` → `.select("id, created_at").single()`
10. **UPDATE total**: `UPDATE cashier_tickets SET total_amount = total_amount + price_centavos WHERE id = ticket_id` → `.select("id, total_amount").single()`
11. **COUNT itens**: `SELECT COUNT(*) FROM cashier_ticket_items WHERE cashier_ticket_id = ticket_id AND deleted_at IS NULL`
12. **Audit log**: INSERT em `financial_audit_log (salon_id, user_id, action='add_service', entity_type='cashier_ticket_item', entity_id=item.id, amount_before=total_antes, amount_after=total_depois)`
13. **Retornar 201** com `AddServiceResponse` (preços divididos por 100)

### Hook React Query (`features/commands/hooks/use-add-service.ts`)

```typescript
export function useAddService() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: AddServicePayload): Promise<AddServiceResponse> => {
      const res = await fetch("/api/commands/add-service", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "add_service_error");
      }
      return res.json() as Promise<AddServiceResponse>;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["commands", "open"] });
    },
  });
}
```

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|--------------------------------------|
| Route Handler (não Server Action) | Endpoint consumido por clientes mobile REST | Server Actions requerem contexto Next.js; mobile não tem esse contexto |
| Migration `financial_audit_log` | Constitution exige log de auditoria para mutações financeiras | Sem alternativa — é requisito não-negociável |
