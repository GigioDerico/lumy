# API Contract: GET /api/cashier/summary-today

## Request

**Method**: `GET`  
**Path**: `/api/cashier/summary-today`  
**Auth**: sessão JWT (cookie) com role autorizada (`admin`/`receptionist`)  
**Content-Type**: `application/json`

Sem body.

---

## Response

### 200 OK

```json
{
  "date": "2026-04-19",
  "cash_open": {
    "amount": 100.0,
    "opened_by": "admin@studio.com",
    "opened_at": "2026-04-19T09:00:00.000Z"
  },
  "summary": {
    "dinheiro": 3280.0,
    "pix": 5447.0,
    "cartao": 7181.0,
    "total": 15908.0,
    "transactions_count": 18
  },
  "expenses": {
    "vales_paid": 500.0,
    "other_expenses": 0.0,
    "total_expenses": 500.0
  },
  "expected_total": 15908.0,
  "actual_total": 15408.0,
  "difference": -500.0,
  "closed": false
}
```

`cash_open` pode ser `null` quando não houver abertura no dia:

```json
{
  "date": "2026-04-19",
  "cash_open": null,
  "summary": {
    "dinheiro": 0,
    "pix": 0,
    "cartao": 0,
    "total": 0,
    "transactions_count": 0
  },
  "expenses": {
    "vales_paid": 0,
    "other_expenses": 0,
    "total_expenses": 0
  },
  "expected_total": 0,
  "actual_total": 0,
  "difference": 0,
  "closed": false
}
```

---

## Error Responses

### 401 Unauthorized
Sem sessão autenticada válida.

```json
{ "error": "unauthorized" }
```

### 403 Forbidden
Role sem permissão para caixa.

```json
{ "error": "forbidden" }
```

### 500 Internal Server Error
Falha não mapeada (RPC/DB/serialização).

```json
{ "error": "internal_error" }
```

---

## Behavioral Notes

1. Todos os valores monetários são retornados em **reais** com 2 casas decimais.
2. O cálculo diário é restrito ao `salon_id` do usuário autenticado.
3. `expected_total` representa o total bruto recebido no dia.
4. `actual_total` é `expected_total - total_expenses`.
5. `difference` é `actual_total - expected_total`.
