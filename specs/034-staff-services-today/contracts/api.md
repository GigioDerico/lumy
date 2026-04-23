# API Contract: GET /api/staff/[id]/services-today

## Endpoint

```
GET /api/staff/{employee_public_id}/services-today
Authorization: Bearer <session-token>
```

---

## Path Parameter

| Param | Tipo    | Obrigatório | Descrição                                  |
|-------|---------|-------------|--------------------------------------------|
| `id`  | integer | ✅           | `public_id` do funcionário (inteiro ≥ 1)   |

---

## Respostas

### 200 OK — Serviços do dia

```json
{
  "employee_id": 3,
  "employee_name": "Michelle Ferreira",
  "date": "2026-04-23",
  "services": [
    {
      "id": "uuid-item-1",
      "comanda_id": "uuid-comanda-1",
      "service_name": "Manicure Gel",
      "customer_name": "Heloisa Silva",
      "price": 150.00,
      "created_at": "2026-04-23T10:30:00.000Z"
    },
    {
      "id": "uuid-item-2",
      "comanda_id": "uuid-comanda-2",
      "service_name": "Pedicure",
      "customer_name": "Ana Souza",
      "price": 80.00,
      "created_at": "2026-04-23T12:15:00.000Z"
    }
  ],
  "total_services": 2,
  "total_value": 230.00
}
```

### 200 OK — Sem serviços no dia

```json
{
  "employee_id": 3,
  "employee_name": "Michelle Ferreira",
  "date": "2026-04-23",
  "services": [],
  "total_services": 0,
  "total_value": 0.00
}
```

### 400 Bad Request — ID inválido

```json
{ "error": "validation_error", "details": "id de funcionário inválido" }
```

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden — Profissional tentando ver dados de outro

```json
{ "error": "forbidden" }
```

### 404 Not Found — Funcionário não encontrado no salão

```json
{ "error": "not_found" }
```

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

---

## Exemplos de Requisição

### Profissional consulta os próprios serviços
```
GET /api/staff/3/services-today
→ 200 com serviços do dia do funcionário public_id=3
```

### Admin consulta serviços de outro funcionário
```
GET /api/staff/7/services-today  (autenticado como admin)
→ 200 com serviços do dia do funcionário public_id=7
```

### Profissional tenta ver dados de outro
```
GET /api/staff/7/services-today  (autenticado como profissional public_id=3)
→ 403 forbidden
```

### ID inválido
```
GET /api/staff/0/services-today
→ 400 validation_error
```

### Funcionário de outro salão
```
GET /api/staff/999/services-today
→ 404 not_found
```
