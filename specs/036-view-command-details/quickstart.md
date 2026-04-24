# Quickstart: Visualizar Comanda Detalhes (036)

Cenários de integração para validação manual após implementação.

**Pré-requisitos**: comanda aberta existente no salão; usuário admin e cashier; usuário sem permissão.

---

## Cenário 1 — Admin consulta comanda existente

```bash
curl "http://localhost:3000/api/commands/<command_uuid>" \
  -H "Cookie: <session-admin>"
```
**Esperado**: 200 com dados da comanda, cliente e itens.

---

## Cenário 2 — Cashier consulta comanda existente

```bash
curl "http://localhost:3000/api/commands/<command_uuid>" \
  -H "Cookie: <session-cashier>"
```
**Esperado**: 200 com o mesmo payload da comanda do salão.

---

## Cenário 3 — Comanda sem cliente vinculado

```bash
curl "http://localhost:3000/api/commands/<command_without_customer_uuid>" \
  -H "Cookie: <session-admin>"
```
**Esperado**: 200 com `customer: null`.

---

## Cenário 4 — Comanda sem itens

```bash
curl "http://localhost:3000/api/commands/<command_without_items_uuid>" \
  -H "Cookie: <session-admin>"
```
**Esperado**: 200 com `items: []`.

---

## Cenário 5 — Usuário sem permissão

```bash
curl "http://localhost:3000/api/commands/<command_uuid>" \
  -H "Cookie: <session-professional>"
```
**Esperado**: 403 `{"error":"forbidden"}`.

---

## Cenário 6 — Sem autenticação

```bash
curl "http://localhost:3000/api/commands/<command_uuid>"
```
**Esperado**: 401 `{"error":"unauthorized"}`.

---

## Cenário 7 — Comanda inexistente

```bash
curl "http://localhost:3000/api/commands/00000000-0000-0000-0000-000000000000" \
  -H "Cookie: <session-admin>"
```
**Esperado**: 404 `{"error":"not_found"}`.

---

## Cenário 8 — Comanda de outro salão

```bash
curl "http://localhost:3000/api/commands/<other_salon_command_uuid>" \
  -H "Cookie: <session-admin-salon-a>"
```
**Esperado**: 404 `{"error":"not_found"}` (sem vazamento de existência).

---

## Cenário 9 — ID inválido

```bash
curl "http://localhost:3000/api/commands/123" \
  -H "Cookie: <session-admin>"
```
**Esperado**: 400 `{"error":"validation_error"}`.

---

## Cenário 10 — Validação de valores monetários

Se no banco `total_amount = 54000` e item `price = 15000`, a resposta deve trazer:

- `total_amount: 540.00`
- `items[0].price: 150.00`
