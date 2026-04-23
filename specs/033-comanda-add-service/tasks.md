# Tasks: Lançar Serviço na Comanda

**Input**: Design documents from `/specs/033-comanda-add-service/`  
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode executar em paralelo (arquivos diferentes, sem dependências incompletas)
- **[Story]**: User story correspondente (US1, US2)

---

## Phase 1: Setup

**Purpose**: Verificar estado atual dos arquivos antes da implementação

- [X] T001 Ler `app/api/commands/open/route.ts` para confirmar padrão auth → profile → query, e conversão centavos/reais
- [X] T002 [P] Ler `features/commands/types.ts` e `features/commands/index.ts` para confirmar tipos existentes antes de adicionar novos
- [X] T003 [P] Ler migrations `007_create_cashier_tickets.sql`, `009_update_cashier_tickets.sql` e `023_expand_cashier_ticket_items.sql` para confirmar schema exato de `cashier_tickets` e `cashier_ticket_items`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Migration de auditoria financeira — bloqueia a US1 porque o Route Handler deve inserir em `financial_audit_log`

**⚠️ CRÍTICO**: Nenhuma user story pode ser iniciada antes desta migration estar aplicada

- [X] T004 Criar `supabase/migrations/032_create_financial_audit_log.sql` com: `CREATE TABLE IF NOT EXISTS public.financial_audit_log (id uuid PK DEFAULT gen_random_uuid(), salon_id uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE, user_id uuid NOT NULL, action text NOT NULL, entity_type text NOT NULL, entity_id uuid NOT NULL, amount_before integer, amount_after integer, created_at timestamptz NOT NULL DEFAULT now()); ALTER TABLE public.financial_audit_log ENABLE ROW LEVEL SECURITY; CREATE INDEX financial_audit_log_salon_idx ON public.financial_audit_log (salon_id, created_at DESC);`
- [X] T005 Aplicar migration: `npx supabase db push` e confirmar que `financial_audit_log` existe no banco

**Checkpoint**: Migration aplicada — US1 e US2 podem ser implementadas

---

## Phase 3: User Story 1 — Lançar serviço em comanda aberta (P1) 🎯 MVP

**Goal**: POST /api/commands/add-service localiza ou cria comanda aberta, insere item, atualiza total e registra auditoria. Retorna 201.

**Independent Test Criteria**:
- `POST /api/commands/add-service` com cliente com comanda aberta → 201 com `comanda_updated.total_amount` correto
- `POST /api/commands/add-service` com cliente sem comanda → 201 com nova comanda criada, `items_count: 1`
- `POST /api/commands/add-service` sem auth → 401
- `POST /api/commands/add-service` sem `customer_id` → 400 `validation_error`
- `POST /api/commands/add-service` com `service_id` de outro salão → 404 `service_not_found`
- Verificar em `financial_audit_log`: 1 registro por lançamento bem-sucedido

### Tipos

- [X] T006 [P] [US1] Adicionar em `features/commands/types.ts`: `AddServicePayload { customer_id: string; service_id: string; price: number }`, `ComandaUpdated { id: string; total_amount: number; items_count: number }`, `AddServiceResponse { id: string; comanda_id: string; service_id: string; employee_id: string | null; price: number; created_at: string; comanda_updated: ComandaUpdated }`

### Route Handler

- [X] T007 [US1] Criar `app/api/commands/add-service/route.ts` com `export async function POST(request: NextRequest)`: (1) auth via `createServerClient` → 401; (2) parse body `BodySchema = z.object({ customer_id: z.string().uuid(), service_id: z.string().uuid(), price: z.number().min(0) })` → 400; (3) profile via `createServiceRoleClient` → 401/403; (4) buscar employee autenticado `SELECT id FROM employees WHERE user_id = user.id AND salon_id = profile.salon_id AND deleted_at IS NULL` → `.maybeSingle()` (null aceito — receptionist/admin pode não ter registro); (5) validar customer `SELECT id FROM customers WHERE id = customer_id AND salon_id = profile.salon_id AND deleted_at IS NULL` → `.maybeSingle()` → 404 `customer_not_found`; (6) validar service `SELECT id FROM services WHERE id = service_id AND salon_id = profile.salon_id AND deleted_at IS NULL` → `.maybeSingle()` → 404 `service_not_found`; (7) find-or-create comanda: `SELECT id, total_amount FROM cashier_tickets WHERE customer_id = params.customer_id AND salon_id = profile.salon_id AND is_paid = false AND deleted_at IS NULL ORDER BY open_time DESC LIMIT 1` → se null, INSERT `(salon_id, customer_id, is_paid=false, open_time=now(), total_amount=0, payment_method='dinheiro')`; (8) `price_centavos = Math.round(params.price * 100)`; (9) INSERT item `cashier_ticket_items (cashier_ticket_id, salon_id, service_id, employee_id, price)` → `.select("id, created_at").single()`; (10) UPDATE comanda `SET total_amount = total_amount + price_centavos WHERE id = ticket_id` → `.select("id, total_amount").single()`; (11) COUNT itens `SELECT COUNT(*) FROM cashier_ticket_items WHERE cashier_ticket_id = ticket_id AND deleted_at IS NULL`; (12) INSERT auditoria `financial_audit_log (salon_id, user_id=user.id, action='add_service', entity_type='cashier_ticket_item', entity_id=item.id, amount_before=total_antes, amount_after=new_total)`; (13) retornar 201 `AddServiceResponse` (price / 100, total_amount / 100)

### Hook React Query

- [X] T008 [P] [US1] Criar `features/commands/hooks/use-add-service.ts` com `useAddService()` usando `useMutation` do React Query v5: `mutationFn` chama `fetch("/api/commands/add-service", { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify(payload) })` e retorna `AddServiceResponse`; trata `!res.ok` com throw; `onSuccess` invalida `queryKey: ["commands", "open"]`

### Index e Integração

- [X] T009 [P] [US1] Adicionar em `features/commands/index.ts`: `export { useAddService } from "./hooks/use-add-service"` e nos tipos: `AddServicePayload`, `AddServiceResponse`, `ComandaUpdated`

**Checkpoint**: US1 completa — POST funciona para comanda existente e nova, auditoria registrada, hook disponível

---

## Phase 4: User Story 2 — Lançar serviço com preço personalizado (P2)

**Goal**: Validar que `price` no request (não o preço padrão do serviço) é sempre o valor armazenado e retornado.

**Independent Test Criteria**:
- `price: 60.00` com serviço de preço padrão R$ 100,00 → item criado com `price: 60.00`
- `price: 0` → 201 aceito, `total_amount` inalterado
- `price: -10` → 400 `validation_error`
- `price` omitido → 400 `validation_error`

### Validação

- [X] T010 [US2] Verificar em `app/api/commands/add-service/route.ts` que: (a) `BodySchema` usa `.number().min(0)` para price (aceita zero, rejeita negativo); (b) o INSERT em `cashier_ticket_items` usa `price_centavos` (derivado do `params.price`, não do serviço); (c) o response retorna `price: price_centavos / 100`; ajustar se necessário

---

## Phase 5: Polish & Cross-Cutting Concerns

- [X] T011 Verificar tipagem TypeScript: `npx tsc --noEmit` sem erros; confirmar sem `any` implícito em `route.ts`, `use-add-service.ts` e `types.ts`
- [X] T012 Testar manualmente os 12 cenários do `quickstart.md` incluindo verificação de `financial_audit_log` no banco

---

## Dependencies

```
T001 ──┐
T002 ──┼──▶ T004 ──▶ T005 (migration) ──▶ T007 ──▶ T010
T003 ──┘                                   T006 [P] ──┘
                                           T008 [P] ──┘
                                           T009 [P] ──┘
                                                    ↓
                                             T011 ──▶ T012
```

## Parallel Execution

```
[T001] open/route.ts   [T002] types.ts+index.ts   [T003] migrations schema
              ↓
    [T004] migration SQL ──▶ [T005] db push
                                    ↓
    [T006] types [P]   [T007] route handler   [T008] hook [P]   [T009] index [P]
                                    ↓
                             [T010] validar US2
                                    ↓
                      [T011] type check ──▶ [T012] testes manuais
```

## Implementation Strategy

**MVP**: T001–T009 entrega o endpoint completo + hook — US1 funcionando (find-or-create, item, auditoria).  
**Validação US2**: T010 — verificação rápida da lógica de preço personalizado.  
**Validação final**: T011–T012 — type check e 12 cenários manuais.

**Estimativa total**: ~2h (inclui migration nova + Route Handler com auditoria financeira).
