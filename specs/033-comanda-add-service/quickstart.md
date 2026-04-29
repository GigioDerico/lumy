# Quickstart: Lançar Serviço na Comanda (033)

Cenários de integração para validação manual após implementação.

**Pré-requisitos**: cliente com UUID conhecido; serviço com UUID conhecido; profissional com `public_id` cadastrado no salão.

---

## Cenário 1 — Lançar serviço em comanda aberta existente

```bash
curl -X POST "http://localhost:3000/api/commands/add-service" \
  -H "Content-Type: application/json" \
  -H "Cookie: <session>" \
  -d '{"customer_id":"uuid-cliente","service_id":"uuid-servico","price":150.00}'
```
**Esperado**: 201 com `comanda_updated.items_count` incrementado e `total_amount` atualizado.

---

## Cenário 2 — Primeiro serviço do cliente (sem comanda aberta)

Cliente que não tem nenhuma comanda aberta:

```bash
curl -X POST "http://localhost:3000/api/commands/add-service" \
  -H "Content-Type: application/json" \
  -H "Cookie: <session>" \
  -d '{"customer_id":"uuid-novo-cliente","service_id":"uuid-servico","price":80.00}'
```
**Esperado**: 201 com nova comanda criada, `items_count: 1` e `total_amount: 80.00`.

---

## Cenário 3 — Preço personalizado (diferente do padrão do serviço)

```bash
curl -X POST "http://localhost:3000/api/commands/add-service" \
  -H "Content-Type: application/json" \
  -H "Cookie: <session>" \
  -d '{"customer_id":"uuid-cliente","service_id":"uuid-servico","price":60.00}'
```
**Esperado**: 201 com `price: 60.00` (não o preço padrão cadastrado no serviço).

---

## Cenário 4 — Serviço cortesia (price: 0)

```bash
curl -X POST "http://localhost:3000/api/commands/add-service" \
  -H "Content-Type: application/json" \
  -H "Cookie: <session>" \
  -d '{"customer_id":"uuid-cliente","service_id":"uuid-finalizacao","price":0}'
```
**Esperado**: 201 com `price: 0` e `total_amount` inalterado.

---

## Cenário 5 — Múltiplos lançamentos acumulam total

Lançar dois serviços sequencialmente para o mesmo cliente:

- 1º: `price: 100.00` → `total_amount: 100.00`, `items_count: 1`
- 2º: `price: 80.00` → `total_amount: 180.00`, `items_count: 2`

**Esperado**: Total acumulado corretamente.

---

## Cenário 6 — Sem autenticação

```bash
curl -X POST "http://localhost:3000/api/commands/add-service" \
  -H "Content-Type: application/json" \
  -d '{"customer_id":"uuid","service_id":"uuid","price":100}'
```
**Esperado**: 401 `{"error":"unauthorized"}`.

---

## Cenário 7 — `customer_id` ausente

```bash
curl -X POST "http://localhost:3000/api/commands/add-service" \
  -H "Content-Type: application/json" \
  -H "Cookie: <session>" \
  -d '{"service_id":"uuid-servico","price":100}'
```
**Esperado**: 400 `{"error":"validation_error"}`.

---

## Cenário 8 — `price` negativo

```bash
curl -X POST "http://localhost:3000/api/commands/add-service" \
  -H "Content-Type: application/json" \
  -H "Cookie: <session>" \
  -d '{"customer_id":"uuid","service_id":"uuid","price":-10}'
```
**Esperado**: 400 `{"error":"validation_error"}`.

---

## Cenário 9 — `service_id` de outro salão

```bash
curl -X POST "http://localhost:3000/api/commands/add-service" \
  -H "Content-Type: application/json" \
  -H "Cookie: <session>" \
  -d '{"customer_id":"uuid-cliente","service_id":"uuid-outro-salao","price":100}'
```
**Esperado**: 404 `{"error":"service_not_found"}`.

---

## Cenário 10 — `customer_id` de outro salão

```bash
curl -X POST "http://localhost:3000/api/commands/add-service" \
  -H "Content-Type: application/json" \
  -H "Cookie: <session>" \
  -d '{"customer_id":"uuid-outro-salao","service_id":"uuid-servico","price":100}'
```
**Esperado**: 404 `{"error":"customer_not_found"}`.

---

## Cenário 11 — Role sem permissão (ex.: customer)

```bash
curl -X POST "http://localhost:3000/api/commands/add-service" \
  -H "Content-Type: application/json" \
  -H "Cookie: <session-customer>" \
  -d '{"customer_id":"uuid","service_id":"uuid","price":100}'
```
**Esperado**: 403 `{"error":"forbidden"}`.

---

## Cenário 12 — Verificar auditoria após lançamento

Após um lançamento bem-sucedido (Cenário 1), verificar diretamente no banco:

```sql
SELECT action, entity_type, amount_before, amount_after, created_at
FROM financial_audit_log
WHERE salon_id = '<salon_id>'
ORDER BY created_at DESC
LIMIT 1;
```
**Esperado**: 1 registro com `action = 'add_service'`, `amount_after` correto em centavos.
