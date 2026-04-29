# API Contract: POST /api/commands/[id]/close

## Request

**Method**: `POST`
**Path**: `/api/commands/[id]/close`
**Path params**: `id` — UUID da comanda (validado por Zod; 400 se inválido).
**Auth**: sessão Supabase via cookie (fluxo `createServerClient`); role permitida: `admin` ou `receptionist`.
**Content-Type**: `application/json`

**Body Schema (Zod)**:
```ts
const CloseCommandBodySchema = z.object({
  payments: z
    .array(
      z.object({
        method: z.enum(["Dinheiro", "PIX", "Cartão"]),
        amount: z.number().positive().finite(), // em reais; 2 casas decimais
      })
    )
    .min(1, "payments deve conter ao menos uma entrada"),
});
```

**Exemplo (pagamento único)**:
```json
{
  "payments": [{ "method": "PIX", "amount": 540.00 }]
}
```

**Exemplo (split)**:
```json
{
  "payments": [
    { "method": "PIX", "amount": 300.00 },
    { "method": "Dinheiro", "amount": 240.00 }
  ]
}
```

---

## Responses

### 200 OK

```json
{
  "id": "b2a1e0e0-1234-4abc-9def-000000000001",
  "customer_id": "c0ffee00-...",
  "total_amount": 540.00,
  "payments": [
    { "method": "PIX", "amount": 300.00 },
    { "method": "Dinheiro", "amount": 240.00 }
  ],
  "is_paid": true,
  "closed_at": "2026-04-24T13:45:00.000Z",
  "receipt": {
    "number": "b2a1e0e0-1234-4abc-9def-000000000001",
    "total": 540.00,
    "items": 3,
    "timestamp": "2026-04-24T13:45:00.000Z",
    "payments": [
      { "method": "PIX", "amount": 300.00 },
      { "method": "Dinheiro", "amount": 240.00 }
    ]
  }
}
```

### 400 Bad Request — `INVALID_PAYMENT`
Body Zod inválido ou método fora do enum.
```json
{ "error": "invalid_payment", "details": "..." }
```

### 401 Unauthorized
Sem sessão autenticada.
```json
{ "error": "unauthorized" }
```

### 403 Forbidden
Role ∉ `{admin, receptionist}`.
```json
{ "error": "forbidden" }
```

### 404 Not Found — `COMANDA_NOT_FOUND`
Comanda inexistente, de outro salão, ou soft-deletada.
```json
{ "error": "comanda_not_found" }
```

### 409 Conflict — `ALREADY_CLOSED`
Comanda já tem `is_paid=true`.
```json
{ "error": "already_closed" }
```

### 422 Unprocessable Entity
Dois casos:

- `INVALID_AMOUNT`: `total_amount ≤ 0` ou alguma entrada com `amount ≤ 0`.
  ```json
  { "error": "invalid_amount" }
  ```
- `AMOUNT_MISMATCH`: soma de `payments[].amount` ≠ `total_amount`.
  ```json
  { "error": "amount_mismatch", "expected": 540.00, "got": 500.00 }
  ```

### 500 Internal Server Error — `SERVER_ERROR`
Falha de banco ou erro não mapeado; transação já foi revertida.
```json
{ "error": "internal_error" }
```

---

## Mapeamento de Status → HTTP

| Status do RPC | HTTP | Corpo |
|---------------|------|-------|
| `ok` | 200 | `data` da função |
| `not_found` | 404 | `{ error: "comanda_not_found" }` |
| `already_closed` | 409 | `{ error: "already_closed" }` |
| `invalid_amount` | 422 | `{ error: "invalid_amount" }` |
| `amount_mismatch` | 422 | `{ error: "amount_mismatch", expected, got }` |

---

## Invariantes para o cliente

1. **Valores monetários** (body e response) trafegam em **reais com 2 casas decimais**. O servidor converte para/de centavos internamente.
2. **`closed_at`** é sempre ISO 8601 UTC com `Z` no fim.
3. **`receipt.number`** é igual a `id` (UUID string) — nenhum número sequencial novo é gerado.
4. **Idempotência**: retry após sucesso (409 `already_closed`) é seguro e não duplica comissões/pagamentos.
5. **Sem efeitos parciais**: em caso de erro (qualquer 4xx/5xx exceto 409), nenhum registro foi gravado.
