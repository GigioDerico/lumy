# API Contract: POST /api/services

**Branch**: `015-create-service` | **Date**: 2026-04-21

## Endpoint

```http
POST /api/services
```

## Authentication

- JWT obrigatório.
- Permissão: apenas `admin` autenticado do salão.

## Request Body

```json
{
  "name": "Manicure Gel",
  "description": "Manicure com revestimento de gel",
  "price": 150.0,
  "duration_minutes": 45,
  "commission_rate": 30.0,
  "category_id": 2,
  "active": true
}
```

| Campo | Tipo | Obrigatório | Regra |
|------|------|-------------|-------|
| `name` | string | sim | 1–255 chars úteis (após trim) |
| `description` | string/null | não | opcional |
| `price` | number | sim | > 0 e no máximo 2 casas decimais |
| `duration_minutes` | number | sim | inteiro > 0 |
| `commission_rate` | number | sim | 0–100 |
| `category_id` | number | não | deve existir em categoria global ativa (`deleted_at IS NULL`) |
| `active` | boolean | não | default `true` quando ausente |

## Response 201 Created

```json
{
  "id": 36,
  "name": "Manicure Gel",
  "description": "Manicure com revestimento de gel",
  "price": 150.0,
  "duration_minutes": 45,
  "commission_rate": 30.0,
  "category_id": 2,
  "active": true,
  "created_at": "2026-04-19T10:30:00Z"
}
```

## Error Responses

### 400 Bad Request

```json
{ "error": "validation_error" }
```

- Payload inválido (name, price, duration_minutes, commission_rate, active).
- `category_id` inexistente ou removido logicamente.

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden

```json
{ "error": "forbidden" }
```

Disparado quando usuário autenticado não é admin.

### 409 Conflict

```json
{ "error": "duplicate_name" }
```

Disparado quando já existe serviço ativo/não removido com mesmo nome no mesmo salão (case-insensitive).

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

## Behavior Notes

- O serviço é sempre criado com `salon_id` do admin autenticado.
- `id` retornado é inteiro público (`public_id`) e não o uuid interno.
- O preço é recebido em decimal e persistido em centavos.
- Regra de duplicidade considera apenas serviços ativos e não removidos do mesmo salão.
