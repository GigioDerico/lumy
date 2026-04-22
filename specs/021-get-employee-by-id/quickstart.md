# Quickstart: Buscar Funcionário por ID

**Feature**: 021-get-employee-by-id | **Date**: 2026-04-22

## Cenários de Validação

### 1) Sucesso (admin + funcionário do salão)

```bash
curl -i -X GET http://localhost:3000/api/employees/3 \
  --cookie "sb-access-token=<token>; sb-refresh-token=<token>"
```

Esperado:
- `200 OK`
- payload com `id,name,email,phone,user_id,total_services,total_commissions,created_at`

### 2) Funcionário sem serviços

Pré-condição: funcionário existe, sem `cashier_ticket_items`.

Esperado:
- `200 OK`
- `total_services: 0`
- `total_commissions: 0`

### 3) Funcionário inexistente

```bash
curl -i -X GET http://localhost:3000/api/employees/999999 \
  --cookie "sb-access-token=<token>; sb-refresh-token=<token>"
```

Esperado:
- `404 Not Found`
- `{ "error": "not_found" }`

### 4) Funcionário de outro salão

Pré-condição: `id` existe, mas pertence a outro `salon_id`.

Esperado:
- `404 Not Found`
- `{ "error": "not_found" }`

### 5) ID inválido

```bash
curl -i -X GET http://localhost:3000/api/employees/abc \
  --cookie "sb-access-token=<token>; sb-refresh-token=<token>"
```

Esperado:
- `400 Bad Request`
- `{ "error": "validation_error", "details": "id inválido" }`

### 6) Sem autenticação

```bash
curl -i -X GET http://localhost:3000/api/employees/3
```

Esperado:
- `401 Unauthorized`
- `{ "error": "unauthorized" }`

### 7) Usuário autenticado sem role admin

Esperado:
- `403 Forbidden`
- `{ "error": "forbidden" }`

### 8) Inconsistência de profile público

Pré-condição: funcionário possui `user_id` interno, mas sem `profiles.public_id` correspondente.

Esperado:
- `200 OK`
- `user_id: null`
