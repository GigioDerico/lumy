# API Contract: POST /api/commands/add-service

## Endpoint

```
POST /api/commands/add-service
Content-Type: application/json
Authorization: Bearer <session-token>
```

---

## Request Body

```json
{
  "customer_id": "uuid",
  "service_id": "uuid",
  "employee_public_id": 3,
  "price": 150.00
}
```

| Campo         | Tipo   | Obrigatório | Descrição                              |
|---------------|--------|-------------|----------------------------------------|
| `customer_id` | UUID   | ✅           | ID do cliente                          |
| `service_id`  | UUID   | ✅           | ID do serviço prestado                 |
| `employee_public_id` | number | ✅ para `admin`/`receptionist` | ID público do profissional responsável |
| `price`       | number | ✅           | Preço em reais (≥ 0; aceita 0.00)      |

---

## Respostas

### 201 Created — Item lançado com sucesso

```json
{
  "id": "uuid-do-item",
  "comanda_id": "uuid-da-comanda",
  "service_id": "uuid-do-servico",
  "employee_id": "uuid-do-funcionario",
  "price": 150.00,
  "created_at": "2026-04-23T10:30:00.000Z",
  "comanda_updated": {
    "id": "uuid-da-comanda",
    "total_amount": 690.00,
    "items_count": 3
  }
}
```

> **Nota**: `price` e `total_amount` em reais. Armazenados internamente em centavos.

### 400 Bad Request — Parâmetros inválidos

```json
{ "error": "validation_error", "details": "customer_id inválido" }
```

```json
{ "error": "validation_error", "details": "price não pode ser negativo" }
```

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden

```json
{ "error": "forbidden" }
```

### 404 Not Found — Cliente não encontrado

```json
{ "error": "customer_not_found" }
```

### 404 Not Found — Serviço não encontrado

```json
{ "error": "service_not_found" }
```

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

---

## Comportamento de Find-or-Create

- Se o cliente já tem comanda aberta (`is_paid = false`): o item é adicionado à comanda mais recente.
- Se o cliente **não** tem comanda aberta: uma nova comanda é criada automaticamente antes de inserir o item.

## Exemplos de Requisição

### Lançar serviço em comanda existente
```
POST /api/commands/add-service
{ "customer_id": "uuid-ana", "service_id": "uuid-corte", "employee_public_id": 3, "price": 80.00 }
→ 201 com comanda existente atualizada
```

### Primeiro serviço do cliente (sem comanda)
```
POST /api/commands/add-service
{ "customer_id": "uuid-maria", "service_id": "uuid-escova", "employee_public_id": 3, "price": 120.00 }
→ 201 com nova comanda criada e items_count: 1
```

### Serviço cortesia
```
POST /api/commands/add-service
{ "customer_id": "uuid-cliente", "service_id": "uuid-finalizacao", "employee_public_id": 3, "price": 0.00 }
→ 201 com price: 0.00
```

### Parâmetro inválido
```
POST /api/commands/add-service
{ "service_id": "uuid-servico", "price": 100.00 }
→ 400 validation_error (customer_id ausente)
```

### Preço negativo
```
POST /api/commands/add-service
{ "customer_id": "uuid", "service_id": "uuid", "price": -50.00 }
→ 400 validation_error
```
