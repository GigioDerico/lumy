# API Contract: POST /api/payments

## Request

**Method**: `POST`
**Path**: `/api/payments`
**Auth**: sessão JWT (cookie) com role autorizada (`admin`/`receptionist`).
**Content-Type**: `application/json`

### Body Schema

```ts
const RegisterPaymentBodySchema = z.object({
  comanda_id: z.number().int().positive(),
  payment_method: z.enum(["Dinheiro", "PIX", "Cartão"]),
  amount: z.number().positive().finite(),
  reference: z.string().trim().min(1).max(255).optional(),
});
```

### Example Request

```json
{
  "comanda_id": 28191,
  "payment_method": "PIX",
  "amount": 540.0,
  "reference": "00020.26790 01018.510066"
}
```

`reference` é opcional e aceito no payload, sem persistência.

---

## Response

### 201 Created

```json
{
  "id": 5001,
  "comanda_id": 28191,
  "payment_method": "PIX",
  "amount": 540.0,
  "paid_at": "2026-04-24T13:45:00.000Z",
  "recorded_by": "admin@studio.com"
}
```

---

## Error Responses

### 400 Bad Request
Validação de payload falhou.

```json
{ "error": "validation_error", "details": "..." }
```

### 401 Unauthorized
Sem autenticação.

```json
{ "error": "unauthorized" }
```

### 403 Forbidden
Role sem permissão.

```json
{ "error": "forbidden" }
```

### 404 Not Found
Comanda inexistente, soft-deletada ou de outro salão.

```json
{ "error": "comanda_not_found" }
```

### 409 Conflict
Comanda já paga.

```json
{ "error": "already_paid" }
```

### 422 Unprocessable Entity
Valor inválido de pagamento (ex.: `amount <= 0` após normalização).

```json
{ "error": "invalid_amount" }
```

### 500 Internal Server Error
Falha não mapeada.

```json
{ "error": "internal_error" }
```

---

## Behavioral Notes

1. `amount` trafega em reais; servidor converte para centavos antes de persistir.
2. Se o acumulado atingir/exceder `total_amount`, a comanda é fechada na mesma transação.
3. O endpoint sempre retorna o pagamento recém-criado; estado de fechamento é efeito colateral interno desta função.
4. `id` e `comanda_id` são numéricos e referem-se aos `public_id` do banco.
