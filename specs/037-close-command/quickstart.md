# Quickstart: Fechar Comanda (037)

Cenários de integração para validação manual após implementação. Rode com servidor local em `http://localhost:3000` e sessões válidas.

**Pré-requisitos**: admin e receptionist autenticados; salão com ≥ 2 comandas abertas (uma com cliente, uma avulsa); serviços com `commission_rate > 0`; profissionais reais em itens.

---

## Cenário 1 — Fechamento simples (pagamento único)

```bash
curl -X POST "http://localhost:3000/api/commands/<TICKET_ID>/close" \
  -H "Content-Type: application/json" \
  -H "Cookie: <session-admin>" \
  -d '{"payments":[{"method":"PIX","amount":540.00}]}'
```

**Esperado**: 200 com `is_paid=true`, `closed_at` ISO UTC, `payments[0]={method:"PIX", amount:540}` e `receipt` preenchido. Inspecionar banco:
- `cashier_tickets.is_paid=true`, `close_time IS NOT NULL`, `payment_method='PIX'`.
- `payment_records` tem 1 linha com amount=54000 centavos.
- `employee_commissions` tem N linhas (uma por item não deletado).
- `financial_audit_log` tem 1 nova linha com `action='cashier_ticket.close'`.

---

## Cenário 2 — Split payment (PIX + Dinheiro)

```bash
curl -X POST ".../close" -H ... \
  -d '{"payments":[{"method":"PIX","amount":300.00},{"method":"Dinheiro","amount":240.00}]}'
```

**Esperado**: 200; `payment_records` tem 2 linhas; `cashier_tickets.payment_method` = método da maior entrada (`PIX`).

---

## Cenário 3 — Soma de pagamentos não bate (amount_mismatch)

```bash
curl -X POST ".../close" -d '{"payments":[{"method":"PIX","amount":500.00}]}'
```
Com `total_amount=540`:
**Esperado**: 422 `{"error":"amount_mismatch","expected":540,"got":500}`. Nenhum registro criado.

---

## Cenário 4 — Método de pagamento inválido

```bash
curl -X POST ".../close" -d '{"payments":[{"method":"Crypto","amount":540}]}'
```
**Esperado**: 400 `{"error":"invalid_payment",...}`.

---

## Cenário 5 — Array payments vazio

```bash
curl -X POST ".../close" -d '{"payments":[]}'
```
**Esperado**: 400 `{"error":"invalid_payment",...}`.

---

## Cenário 6 — Comanda já fechada

Fechar a mesma comanda 2× em sequência:

**Esperado (2ª chamada)**: 409 `{"error":"already_closed"}`. Nenhum efeito colateral no banco.

---

## Cenário 7 — Comanda inexistente

```bash
curl -X POST "http://localhost:3000/api/commands/00000000-0000-0000-0000-000000000000/close" -d '{"payments":[{"method":"PIX","amount":1}]}'
```
**Esperado**: 404 `{"error":"comanda_not_found"}`.

---

## Cenário 8 — Comanda de outro salão

Admin do salão A tenta fechar comanda do salão B.

**Esperado**: 404 `{"error":"comanda_not_found"}` (não vaza existência).

---

## Cenário 9 — Sem autenticação

```bash
curl -X POST ".../close" -d '...'
```
**Esperado**: 401 `{"error":"unauthorized"}`.

---

## Cenário 10 — Usuário sem permissão (professional)

```bash
curl -H "Cookie: <session-professional>" -X POST ".../close" -d '...'
```
**Esperado**: 403 `{"error":"forbidden"}`.

---

## Cenário 11 — Cálculo de comissão correto

Configurar serviço X com `commission_rate=35.50`; comanda com item de `price=12500` (R$125,00).

**Esperado**: `employee_commissions.amount = ROUND(12500 * 35.50 / 100) = 4438` centavos (R$44,38).

---

## Cenário 12 — Item soft-deletado não gera comissão

Comanda com 3 itens; soft-deletar 1 (`UPDATE cashier_ticket_items SET deleted_at=now() WHERE id=...`); fechar.

**Esperado**: `employee_commissions` tem 2 linhas (não 3).

---

## Cenário 13 — Serviço soft-deletado ainda aplica `commission_rate`

Soft-deletar um serviço referenciado por item da comanda, depois fechar.

**Esperado**: Comissão gerada normalmente usando `commission_rate` atual do serviço (Clarifications Q3).

---

## Cenário 14 — Comanda sem cliente (avulsa)

Criar comanda com `customer_id=NULL` e itens; fechar.

**Esperado**: 200; response tem `customer_id: null`.

---

## Cenário 15 — total_amount = 0 (comanda vazia)

**Esperado**: 422 `{"error":"invalid_amount"}`.

---

## Cenário 16 — Verificação de auditoria

Após 1 fechamento:
```sql
SELECT * FROM financial_audit_log
WHERE action='cashier_ticket.close' AND entity_id='<TICKET_ID>';
```
**Esperado**: exatamente 1 linha com `amount_before=0`, `amount_after=total_amount`, `user_id=<admin_id>`, `salon_id=<salon>`.

---

## Cenário 17 — RLS (Multi-Tenancy)

Como usuário do salão B, tentar `SELECT * FROM employee_commissions WHERE salon_id='<salon_A>'`.

**Esperado**: 0 linhas (RLS filtra).

---

## Cenário 18 — Idempotência / race condition

Chamar `/close` com 2 requests em paralelo para a mesma comanda.

**Esperado**: 1× 200 e 1× 409 `already_closed`; exatamente 1 conjunto de commissions/payments/audit criado (SELECT FOR UPDATE impede duplicação).
