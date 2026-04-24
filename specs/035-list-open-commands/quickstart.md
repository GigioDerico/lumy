# Quickstart: Listar Comandas Abertas (035)

Cenários de integração para validação manual após implementação.

**Pré-requisitos**: admin autenticado; salão com comandas abertas; pelo menos uma comanda com item soft-deleted.

---

## Cenário 1 — Admin lista comandas abertas (com resultados)

```bash
curl "http://localhost:3000/api/commands/open" \
  -H "Cookie: <session-admin>"
```
**Esperado**: 200 com `count > 0`, lista de comandas com `customer`, `total_amount` em reais, `items_count` correto (excluindo itens soft-deleted).

---

## Cenário 2 — Admin sem comandas abertas

```bash
curl "http://localhost:3000/api/commands/open" \
  -H "Cookie: <session-admin>"
```
(em um salão sem nenhuma comanda aberta)  
**Esperado**: 200 com `{ "count": 0, "open_commands": [] }`.

---

## Cenário 3 — Receptionist lista comandas

```bash
curl "http://localhost:3000/api/commands/open" \
  -H "Cookie: <session-receptionist>"
```
**Esperado**: 200 com as mesmas comandas do salão.

---

## Cenário 4 — Professional tenta acessar

```bash
curl "http://localhost:3000/api/commands/open" \
  -H "Cookie: <session-professional>"
```
**Esperado**: 403 `{"error":"forbidden"}`.

---

## Cenário 5 — Sem autenticação

```bash
curl "http://localhost:3000/api/commands/open"
```
**Esperado**: 401 `{"error":"unauthorized"}`.

---

## Cenário 6 — Comanda sem cliente (avulsa)

Criar uma comanda sem `customer_id`. Consultar:

```bash
curl "http://localhost:3000/api/commands/open" \
  -H "Cookie: <session-admin>"
```
**Esperado**: Comanda aparece na lista com `"customer": null`.

---

## Cenário 7 — items_count exclui itens soft-deleted

Criar comanda com 3 itens; soft-deletar 1 item. Consultar:

**Esperado**: `items_count: 2` (o item deletado não é contado).

---

## Cenário 8 — Isolamento por salão

Admin de salão A não vê comandas do salão B.

**Esperado**: Cada admin vê apenas as comandas do seu próprio salão.

---

## Cenário 9 — Ordenação por open_time DESC

Com múltiplas comandas abertas em horários diferentes, verificar que a mais recente aparece primeiro.

**Esperado**: `open_commands[0].open_time > open_commands[1].open_time`.

---

## Cenário 10 — total_amount em reais

Comanda com `total_amount = 54000` centavos no banco.

**Esperado**: `total_amount: 540.00` na resposta.
