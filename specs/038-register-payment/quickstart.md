# Quickstart: Registrar Pagamento (038)

Validação manual do endpoint `POST /api/payments`.

## Pré-requisitos

- App rodando (`npm run dev`).
- Sessão autenticada de usuário `admin` ou `receptionist`.
- Comanda aberta existente com `public_id` conhecido.

---

## Cenário 1: Registrar pagamento válido

```bash
curl -X POST "http://localhost:3000/api/payments" \
  -H "Content-Type: application/json" \
  -H "Cookie: <session-cookie>" \
  -d '{
    "comanda_id": 28191,
    "payment_method": "PIX",
    "amount": 120.00,
    "reference": "PIX-123"
  }'
```

**Esperado**:
- HTTP `201`.
- Corpo com `id` numérico, `comanda_id=28191`, `paid_at` UTC e `recorded_by` preenchido.

---

## Cenário 2: `reference` opcional sem persistência

Enviar request com `reference` e confirmar que:
- resposta permanece `201`;
- valor de `reference` não cria coluna/valor novo em `payment_records`.

---

## Cenário 3: Fechamento automático ao atingir total

1. Identificar comanda com `total_amount` pendente de R$ 240,00.
2. Registrar pagamento de `240.00`.

**Esperado**:
- `201` no endpoint de pagamento.
- `cashier_tickets.is_paid = true` e `close_time` preenchido.
- Comissões e auditoria criadas na mesma transação.

---

## Cenário 4: Sobrepagamento permitido com fechamento

Registrar pagamento que faça acumulado exceder o total.

**Esperado**:
- pagamento criado (`201`);
- comanda fechada (`is_paid=true`);
- sem estado parcial.

---

## Cenário 5: Comanda já paga

Repetir pagamento para comanda fechada.

**Esperado**: HTTP `409` com `{ "error": "already_paid" }`.

---

## Cenário 6: Falhas de autorização

- Sem sessão: `401`.
- Usuário `professional`: `403`.

---

## Cenário 7: Validações de payload

- `comanda_id` inválido (`0`, decimal, string) → `400`.
- `payment_method` fora do enum → `400`.
- `amount <= 0` → `400`/`422` (dependendo do ponto de validação).

---

## Checklist de banco (pós-sucesso)

```sql
-- Pagamento criado
select public_id, cashier_ticket_id, payment_method, amount, paid_at
from public.payment_records
where public_id = <payment_public_id>;

-- Comanda
select public_id, is_paid, close_time, payment_method
from public.cashier_tickets
where public_id = <comanda_id>;

-- Auditoria do fechamento (quando aplicável)
select action, entity_type, amount_before, amount_after, created_at
from public.financial_audit_log
where entity_type = 'cashier_ticket'
order by created_at desc
limit 5;
```
