# API Contract: GET /api/commands/[id]

## Endpoint

```
GET /api/commands/{command_id}
Authorization: Bearer <session-token>
```

---

## Path Parameter

| Param | Tipo   | Obrigatório | Descrição |
|-------|--------|-------------|-----------|
| `id`  | uuid   | ✅           | Identificador da comanda |

---

## Respostas

### 200 OK — Detalhes da comanda

```json
{
  "id": "uuid-command-1",
  "customer_id": "uuid-customer-1",
  "customer": {
    "name": "Heloisa Silva",
    "phone": "(11) 99999-8888",
    "email": "heloisa@email.com"
  },
  "open_time": "2026-04-19T10:30:00.000Z",
  "total_amount": 540.00,
  "items": [
    {
      "id": "uuid-item-1",
      "service": {
        "id": "uuid-service-5",
        "name": "Manicure Gel"
      },
      "employee": {
        "id": "uuid-employee-3",
        "name": "Michelle Ferreira"
      },
      "price": 150.00,
      "quantity": 1
    }
  ],
  "is_paid": false
}
```

### 400 Bad Request — ID inválido

```json
{ "error": "validation_error", "details": "id da comanda inválido" }
```

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden

```json
{ "error": "forbidden" }
```

### 404 Not Found

```json
{ "error": "not_found" }
```

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

---

## Observações de Contrato

- `total_amount` e `items[].price` são retornados em reais (`number`) e armazenados no banco em centavos (`integer`).
- `customer` pode ser `null` quando a comanda for avulsa.
- `employee` pode ser `null` quando o item não tiver profissional associado.
- `quantity` retorna `1` por item no modelo atual.
