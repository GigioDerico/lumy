# Tasks: Fechar Comanda (037)

**Input**: Design documents from `specs/037-close-command/`
**Prerequisites**: plan.md ✓, spec.md ✓, research.md ✓, data-model.md ✓, contracts/api.md ✓, quickstart.md ✓

**Contexto**: Feature CRÍTICA com 3 user stories (todas P1) implementadas atomicamente via função Postgres. Dois novos artefatos de schema (`employee_commissions` + `payment_records`), uma função PL/pgSQL transacional (`close_cashier_ticket`) e um novo Route Handler com hook React Query. As migrações são bloqueantes — nenhuma implementação JS pode avançar sem elas.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Pode rodar em paralelo (arquivos diferentes, sem dependências)
- **[Story]**: User story correspondente (US1, US2, US3)

---

## Phase 1: Setup (Leitura de Contexto)

**Purpose**: Ler arquivos existentes antes de criar qualquer coisa.

- [X] T001 Ler `app/api/commands/[id]/route.ts` para entender padrão de auth + params UUID + `ALLOWED_ROLES` já usado em feature 036
- [X] T002 Ler `app/api/commands/open/route.ts` para entender padrão `createServiceRoleClient`, estrutura do handler e mapeamento de resposta
- [X] T003 Ler `supabase/migrations/032_create_financial_audit_log.sql` para confirmar schema exato (`action`, `entity_type`, `entity_id uuid`, `amount_before integer`, `amount_after integer`) antes de inserir na função SQL

---

## Phase 2: Foundational — Migrações (bloqueante)

**Purpose**: Criar as duas tabelas novas e a função transacional. Sem estas migrações, nada funciona.

**⚠️ CRÍTICO**: Nenhuma tarefa das phases 3+ pode começar até esta phase estar completa e aplicada.

- [X] T004 Criar `supabase/migrations/033_create_commissions_and_payments.sql` com: (a) `employee_commissions` — colunas `id uuid PK`, `salon_id uuid NOT NULL FK salons`, `employee_id uuid NOT NULL FK employees ON DELETE RESTRICT`, `cashier_ticket_id uuid NOT NULL FK cashier_tickets ON DELETE CASCADE`, `cashier_ticket_item_id uuid NOT NULL FK cashier_ticket_items ON DELETE CASCADE`, `amount integer NOT NULL CHECK(>=0)`, `commission_rate_snapshot numeric(5,2) NOT NULL`, `created_at timestamptz NOT NULL DEFAULT now()`; índices em `(salon_id, created_at DESC)`, `(employee_id, created_at DESC)`, `(cashier_ticket_id)`; RLS habilitada com policies SELECT e INSERT por `salon_id` do `profiles`. (b) `payment_records` — colunas `id uuid PK`, `salon_id uuid NOT NULL FK salons`, `cashier_ticket_id uuid NOT NULL FK cashier_tickets ON DELETE CASCADE`, `payment_method text NOT NULL CHECK IN ('Dinheiro','PIX','Cartão')`, `amount integer NOT NULL CHECK(>0)`, `paid_at timestamptz NOT NULL DEFAULT now()`, `recorded_by uuid NOT NULL`, `created_at timestamptz NOT NULL DEFAULT now()`; índices em `(salon_id, paid_at DESC)`, `(cashier_ticket_id)`; RLS habilitada com policies SELECT e INSERT análogas.

- [X] T005 Criar `supabase/migrations/034_create_close_cashier_ticket_fn.sql` com a função `public.close_cashier_ticket(p_ticket_id uuid, p_salon_id uuid, p_user_id uuid, p_payments jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER`. A função deve: (1) `SELECT … FOR UPDATE` na comanda (`deleted_at IS NULL`, `salon_id=p_salon_id`) — retornar `{status:"not_found"}` se vazia; (2) retornar `{status:"already_closed"}` se `is_paid=true`; (3) retornar `{status:"invalid_amount"}` se `total_amount<=0`; (4) calcular `v_sum = SUM(amount)` de `jsonb_array_elements(p_payments)` e retornar `{status:"amount_mismatch",expected:total_amount,got:v_sum}` se diferente; (5) `UPDATE cashier_tickets SET is_paid=true, close_time=now(), payment_method=<método da maior entrada>` WHERE `id=p_ticket_id`; (6) `INSERT INTO employee_commissions` via `SELECT cti.salon_id, cti.employee_id, p_ticket_id, cti.id, ROUND(cti.price::numeric * s.commission_rate / 100.0)::integer, s.commission_rate FROM cashier_ticket_items cti JOIN services s ON s.id=cti.service_id WHERE cti.cashier_ticket_id=p_ticket_id AND cti.deleted_at IS NULL AND cti.employee_id IS NOT NULL`; (7) `INSERT INTO payment_records SELECT salon_id, p_ticket_id, x.method, (x.amount_reais * 100)::integer, now(), p_user_id FROM jsonb_to_recordset(p_payments) AS x(method text, amount_reais numeric)`; (8) `INSERT INTO financial_audit_log (salon_id, user_id, action, entity_type, entity_id, amount_before, amount_after) VALUES (p_salon_id, p_user_id, 'cashier_ticket.close', 'cashier_ticket', p_ticket_id, 0, total_amount)`; (9) retornar `{status:"ok", data: {id, customer_id, total_amount/100.0, payments:[...], is_paid:true, closed_at, receipt:{number, total, items, timestamp, payments}}}` construído com `jsonb_build_object`.

- [X] T006 Aplicar as migrations localmente executando `supabase db push` ou `supabase migration up` no terminal e confirmar que as tabelas `employee_commissions` e `payment_records` existem e a função `close_cashier_ticket` está criada no schema `public`

**Checkpoint**: Migrações aplicadas — função `close_cashier_ticket` executável no DB local.

---

## Phase 3: User Story 1 — Operador fecha comanda com pagamento (Priority: P1) 🎯 MVP

**Goal**: Entregar o POST handler completo que valida o payload, chama o RPC e mapeia a resposta, conectado ao hook React Query para uso no dashboard.

**Independent Test**: Chamar `POST /api/commands/<id>/close` com `{"payments":[{"method":"PIX","amount":<total>}]}` e verificar resposta 200 com `is_paid=true`, `closed_at` UTC, `receipt.number=id`, `receipt.total` em reais (quickstart Cenários 1, 5, 6, 7, 9, 10).

### Implementation for User Story 1

- [X] T007 [US1] Adicionar em `features/commands/types.ts`: interface `PaymentEntry { method: "Dinheiro" | "PIX" | "Cartão"; amount: number }`, interface `CloseCommandPayload { payments: PaymentEntry[] }`, interface `CloseCommandResponse { id: string; customer_id: string | null; total_amount: number; payments: PaymentEntry[]; is_paid: true; closed_at: string; receipt: { number: string; total: number; items: number; timestamp: string; payments: PaymentEntry[] } }`

- [X] T008 [US1] Criar `app/api/commands/[id]/close/route.ts` com: `ParamsSchema = z.object({ id: z.string().uuid() })`; `CloseCommandBodySchema = z.object({ payments: z.array(z.object({ method: z.enum(["Dinheiro","PIX","Cartão"]), amount: z.number().positive().finite() })).min(1) })`; `ALLOWED_ROLES = ["admin","receptionist"] as const`; `getAuthenticatedProfile()` igual ao padrão de `commands/open/route.ts`; handler POST que: (1) valida params (400 se UUID inválido), (2) autentica (401/403), (3) valida body Zod (400 invalid_payment), (4) converte `payments[].amount` reais → centavos como `Math.round(amount * 100)`, (5) chama `adminClient.rpc("close_cashier_ticket", { p_ticket_id, p_salon_id, p_user_id, p_payments: JSON.stringify(payments_centavos) })`, (6) mapeia `status` do resultado para 200/404/409/422/500 com os erros do contrato (`api.md`).

- [X] T009 [US1] Criar `features/commands/hooks/use-close-command.ts` com `useCloseCommand()` usando `useMutation` do React Query v5: `mutationFn` faz `fetch("/api/commands/${ticketId}/close", { method: "POST", body: JSON.stringify(payload) })` e lança erro em respostas 4xx/5xx; `onSuccess` invalida `queryClient.invalidateQueries` para as keys `["commands","open"]`, `["commands","detail",ticketId]`, `["dashboard","metrics"]` e `["dashboard","recent-commands"]`.

- [X] T010 [US1] Exportar `useCloseCommand`, `CloseCommandPayload`, `CloseCommandResponse`, `PaymentEntry` em `features/commands/index.ts`

**Checkpoint**: US1 funcional — Cenários 1, 5, 6, 7, 9, 10 do quickstart passam; 401/403 inalterados.

---

## Phase 4: User Story 2 — Comissões automáticas por profissional (Priority: P1)

**Goal**: Validar que a função SQL gera corretamente as comissões (já implementada na Phase 2 — esta phase é de verificação e refinamento).

**Independent Test**: Fechar comanda com itens de profissionais distintos e `commission_rate > 0`; verificar que `employee_commissions` tem 1 linha por item não deletado com `amount = ROUND(price * rate / 100)` e `commission_rate_snapshot` correto (quickstart Cenários 11, 12, 13).

### Implementation for User Story 2

- [X] T011 [US2] Verificar em `supabase/migrations/034_create_close_cashier_ticket_fn.sql` que o INSERT de comissões filtra corretamente `cti.deleted_at IS NULL` e usa `ROUND(cti.price::numeric * s.commission_rate / 100.0)::integer` (half-up) — confirmar que o cálculo bate com quickstart Cenário 11 (`price=12500, rate=35.50 → 4438`); ajustar a migration se necessário e reaplicar

**Checkpoint**: US2 funcional — Cenários 11, 12, 13 do quickstart passam.

---

## Phase 5: User Story 3 — Registro de pagamento e auditoria (Priority: P1)

**Goal**: Confirmar que `payment_records` e `financial_audit_log` recebem os dados corretos (também implementado atomicamente na Phase 2).

**Independent Test**: Após fechamento, inspecionar `payment_records` (1 linha por entrada de `payments[]`) e `financial_audit_log` (1 linha com `action='cashier_ticket.close'`, `amount_before=0`, `amount_after=total_amount_centavos`) (quickstart Cenários 1, 2, 16).

### Implementation for User Story 3

- [X] T012 [US3] Verificar em `supabase/migrations/034_create_close_cashier_ticket_fn.sql` que o INSERT em `payment_records` converte corretamente de reais para centavos (`(x.amount_reais * 100)::integer`) e que o INSERT em `financial_audit_log` usa os valores `amount_before=0, amount_after=<total_amount em centavos>`, `action='cashier_ticket.close'`, `entity_type='cashier_ticket'`, `entity_id=p_ticket_id`; ajustar e reaplicar migration se necessário

**Checkpoint**: US3 funcional — Cenários 1, 2, 16 do quickstart passam; auditoria conforme Constitution §Segurança.

---

## Phase 6: Polish & Validação

**Purpose**: Garantir qualidade de tipos e validar cenários completos do quickstart.

- [X] T013 [P] Executar `npx tsc --noEmit` na raiz do projeto e corrigir erros de tipo, se houver (especialmente em `route.ts` e `use-close-command.ts`)
- [ ] T014 [P] Validar cenários de segurança e RLS: quickstart Cenários 8, 17, 18 (outro salão = 404; RLS SELECT em `employee_commissions`; race condition com SELECT FOR UPDATE)
- [ ] T015 Validar conjunto completo de cenários do quickstart.md: Cenários 1–18

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Sem dependências — leitura pura
- **Foundational (Phase 2)**: Depende de Phase 1; T004 → T005 → T006 (sequencial — T005 depende de T004; T006 depende de ambos)
- **US1 (Phase 3)**: Depende de Phase 2 (migrations aplicadas); T007 → T008 → T009 → T010 (sequencial no mesmo domínio)
- **US2 (Phase 4)**: Depende de Phase 2 e Phase 3 (validação via endpoint funcional)
- **US3 (Phase 5)**: Depende de Phase 2 e Phase 3; pode rodar em paralelo com Phase 4
- **Polish (Phase 6)**: Depende de Phases 3–5; T013 e T014 podem rodar em paralelo

### Within Phase 2

- T004 → T005 → T006: sequencial (T005 precisa das tabelas de T004; T006 aplica ambas)

### Within Phase 3

- T007 → T008 → T009 → T010: sequencial (types primeiro, depois route, depois hook, depois exports)

### Parallel Opportunities

- T013 [P] e T014 [P] podem rodar em paralelo (Phase 6)
- Phase 4 e Phase 5 podem rodar em paralelo após Phase 3

---

## Parallel Example: Phase 6

```bash
# Rodar em paralelo:
npx tsc --noEmit  # T013
# + validação RLS cenários 8, 17, 18  # T014
```

---

## Implementation Strategy

### MVP (US1 — fechamento básico)

1. Phase 1: Setup (ler contexto)
2. Phase 2: Migrações T004 → T005 → T006
3. Phase 3: T007 → T008 → T009 → T010
4. **STOP e VALIDAR**: Cenários 1, 5, 6, 7, 9, 10 do quickstart
5. Avançar para US2, US3 e Polish

### Entrega Incremental

1. T001 → T002 → T003 (contexto)
2. T004 → T005 → T006 (schema)
3. T007 → T008 → T009 → T010 (app layer)
4. T011 → T012 (verificação função SQL)
5. T013 → T014 → T015 (validação final)

---

## Notes

- As 3 User Stories são todas P1 e **atomicamente acopladas** na função SQL — não é possível implantar US1 sem US2/US3 (são o mesmo bloco transacional)
- Apenas arquivos NOVOS: `033_...sql`, `034_...sql`, `close/route.ts`, `use-close-command.ts`; arquivos MODIFICADOS: `types.ts`, `index.ts`
- O bug em `commands/[id]/route.ts` (`ALLOWED_ROLES = ["admin","cashier"]`) existe mas está fora do escopo — NÃO corrigir aqui
- Migration 033 ANTES da 034: a função referencia as tabelas novas
- `SECURITY DEFINER` na função SQL: a service_role key já bypassa RLS, mas SECURITY DEFINER garante que a função roda com os privilégios do owner mesmo se chamada via anon key em algum path inesperado
