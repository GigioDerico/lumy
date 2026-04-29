# Data Model: Fechar Comanda (037)

## Entidades Existentes (sem mudanças de schema)

### `cashier_tickets` (mig 007/009)
Campos relevantes: `id uuid`, `salon_id`, `customer_id` (nullable), `total_amount integer` (centavos), `payment_method text NOT NULL DEFAULT 'dinheiro'`, `is_paid boolean`, `close_time timestamptz`, `open_time timestamptz`, `deleted_at timestamptz`.

**Transição de estado no fechamento**:
- Pré: `is_paid=false AND deleted_at IS NULL`.
- Pós: `is_paid=true`, `close_time=now()`, `payment_method` = método da maior entrada de `payments[]`.

### `cashier_ticket_items` (mig 010/023)
Campos relevantes: `id uuid`, `cashier_ticket_id`, `salon_id`, `employee_id uuid`, `service_id uuid`, `price integer` (centavos), `deleted_at timestamptz`.

**Uso no fechamento**: fonte de itens para gerar `employee_commissions`. Apenas itens com `deleted_at IS NULL` são contabilizados.

### `services` (mig 005/017)
Campos relevantes: `id uuid`, `commission_rate numeric(5,2) NOT NULL DEFAULT 0 CHECK (0..100)`, `deleted_at timestamptz`.

**Uso**: fornece `commission_rate` para cálculo por item. `services.deleted_at` é **ignorado** (Clarifications Q3).

### `financial_audit_log` (mig 032)
Campos: `id`, `salon_id`, `user_id`, `action text`, `entity_type text`, `entity_id uuid`, `amount_before integer`, `amount_after integer`, `created_at`.

**Uso**: 1 entrada inserida por fechamento. Valores:
- `action = 'cashier_ticket.close'`
- `entity_type = 'cashier_ticket'`
- `entity_id = <ticket id>`
- `amount_before = 0` (comanda aberta não tem valor recebido)
- `amount_after = total_amount` (centavos recebidos no fechamento)

---

## Entidades Novas

### `employee_commissions`

| Coluna | Tipo | Nulo? | Notas |
|--------|------|-------|-------|
| `id` | `uuid` | NOT NULL | PK, default `gen_random_uuid()` |
| `salon_id` | `uuid` | NOT NULL | FK → `salons(id) ON DELETE CASCADE`; isolamento tenant |
| `employee_id` | `uuid` | NOT NULL | FK → `employees(id) ON DELETE RESTRICT` |
| `cashier_ticket_id` | `uuid` | NOT NULL | FK → `cashier_tickets(id) ON DELETE CASCADE` |
| `cashier_ticket_item_id` | `uuid` | NOT NULL | FK → `cashier_ticket_items(id) ON DELETE CASCADE` |
| `amount` | `integer` | NOT NULL | Centavos; `CHECK (amount >= 0)` |
| `commission_rate_snapshot` | `numeric(5,2)` | NOT NULL | Percentual aplicado no momento do fechamento |
| `created_at` | `timestamptz` | NOT NULL | Default `now()` |

**Índices**:
- `(salon_id, created_at DESC)` — relatórios de comissão por período
- `(employee_id, created_at DESC)` — extrato do profissional
- `(cashier_ticket_id)` — lookup por comanda

**RLS**: habilitada; policies SELECT + INSERT por `salon_id` do `profiles` do `auth.uid()`.

**Regras de validação** (FR-007/FR-008):
- `amount = ROUND(item.price * service.commission_rate / 100)` — half-up.
- Item com `deleted_at IS NOT NULL` NÃO gera linha.
- `commission_rate_snapshot = service.commission_rate` no momento do fechamento.

### `payment_records`

| Coluna | Tipo | Nulo? | Notas |
|--------|------|-------|-------|
| `id` | `uuid` | NOT NULL | PK |
| `salon_id` | `uuid` | NOT NULL | FK → `salons(id) ON DELETE CASCADE` |
| `cashier_ticket_id` | `uuid` | NOT NULL | FK → `cashier_tickets(id) ON DELETE CASCADE`; 1:N (split) |
| `payment_method` | `text` | NOT NULL | `CHECK IN ('Dinheiro', 'PIX', 'Cartão')` |
| `amount` | `integer` | NOT NULL | Centavos; `CHECK (amount > 0)` |
| `paid_at` | `timestamptz` | NOT NULL | Default `now()` |
| `recorded_by` | `uuid` | NOT NULL | `auth.users.id` do operador |
| `created_at` | `timestamptz` | NOT NULL | Default `now()` |

**Índices**:
- `(salon_id, paid_at DESC)` — fechamento de caixa por dia
- `(cashier_ticket_id)` — lookup por comanda

**RLS**: habilitada; policies SELECT + INSERT análogas.

**Regras de validação** (FR-002/FR-002a/FR-002b):
- 1 ≤ `|payments[]|`.
- `SUM(payments[i].amount)` (centavos) == `cashier_tickets.total_amount`.

---

## Função Postgres `close_cashier_ticket`

**Assinatura**:
```sql
CREATE OR REPLACE FUNCTION public.close_cashier_ticket(
  p_ticket_id uuid,
  p_salon_id  uuid,
  p_user_id   uuid,
  p_payments  jsonb   -- [{method, amount}] em CENTAVOS
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$ ... $$;
```

**Retorno discriminado** por `status`:
- `{ "status": "not_found" }` — 404
- `{ "status": "already_closed" }` — 409
- `{ "status": "invalid_amount" }` — 422 (total da comanda ≤ 0)
- `{ "status": "amount_mismatch", "expected": <centavos>, "got": <centavos> }` — 422
- `{ "status": "ok", "data": { id, customer_id, total_amount, payments[], is_paid, closed_at, receipt{...} } }` — 200

**Validação de forma/valor de pagamentos** ocorre no Route Handler via Zod antes da chamada RPC (métodos permitidos, amount > 0, array não vazio) — a função assume payloads já sanitizados. O SUM mismatch é validado no SQL para evitar race condition entre leitura do `total_amount` no JS e atualização.

**Transação**: toda a função roda em uma única transação implícita do PG; qualquer `RAISE EXCEPTION` causa rollback total.

**Passos da função** (pseudocódigo):
1. `SELECT id, is_paid, total_amount FROM cashier_tickets WHERE id=p_ticket_id AND salon_id=p_salon_id AND deleted_at IS NULL FOR UPDATE;` → se vazio, retornar `not_found`.
2. Se `is_paid=true`, retornar `already_closed`.
3. Se `total_amount <= 0`, retornar `invalid_amount`.
4. Calcular `v_sum` das `amount` em `p_payments`; se ≠ `total_amount`, retornar `amount_mismatch`.
5. `UPDATE cashier_tickets SET is_paid=true, close_time=now(), payment_method=<maior> WHERE id=p_ticket_id;`
6. `INSERT INTO employee_commissions` via `SELECT ... FROM cashier_ticket_items cti JOIN services s ON ... WHERE cti.cashier_ticket_id=p_ticket_id AND cti.deleted_at IS NULL;`
7. `INSERT INTO payment_records` com `jsonb_array_elements(p_payments)`.
8. `INSERT INTO financial_audit_log (action='cashier_ticket.close', entity_type='cashier_ticket', entity_id=p_ticket_id, amount_before=0, amount_after=total_amount, salon_id, user_id) VALUES (...);`
9. Construir o JSON de resposta com valores em reais (`/100.0`) e `payments` retornados por `jsonb_agg`.
10. `RETURN jsonb_build_object('status','ok','data', v_response);`

**Determinação do `payment_method` legado** (passo 5): `SELECT method FROM jsonb_to_recordset(p_payments) x(method text, amount integer) ORDER BY amount DESC, ordinality LIMIT 1` (precisa preservar ordem).

---

## Relações

```text
cashier_tickets 1 ─── 1..N ──► payment_records
cashier_tickets 1 ─── 0..N ──► cashier_ticket_items ─── 0..1 ──► employee_commissions
cashier_tickets 1 ─── 1 ──► financial_audit_log (entrada por fechamento)
services ◄── commission_rate ── cashier_ticket_items (apenas leitura; pode estar soft-deletado)
```

---

## Validações por camada

| Validação | Zod (Route) | SQL (Função) |
|-----------|-------------|--------------|
| `payments` é array não vazio | ✅ | — |
| `method ∈ {Dinheiro, PIX, Cartão}` | ✅ | ✅ (CHECK em `payment_records`) |
| `amount > 0` por entrada | ✅ | ✅ (CHECK) |
| Soma bate com `total_amount` | — | ✅ (retorna `amount_mismatch`) |
| Comanda existe e do salão | — | ✅ (SELECT FOR UPDATE) |
| Comanda não fechada | — | ✅ (bloqueia racecondition) |
| `total_amount > 0` | — | ✅ |

Defesa em profundidade: Zod bloqueia inputs malformados antes do DB; SQL valida invariantes de negócio e concorrência.
