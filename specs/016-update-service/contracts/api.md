# API Contract: PUT /api/services/:id

**Branch**: `016-update-service` | **Date**: 2026-04-21

## Endpoint

```http
PUT /api/services/:id
```

## Authentication

- JWT obrigatório.
- Permissão: apenas `admin` autenticado do salão.

## Path Parameters

| Parâmetro | Tipo | Obrigatório | Regra |
|-----------|------|-------------|-------|
| `id` | number | sim | `public_id` inteiro positivo |

## Request Body

```json
{
  "price": 160.0,
  "commission_rate": 32.0,
  "active": true
}
```

| Campo | Tipo | Obrigatório | Regra |
|------|------|-------------|-------|
| `price` | number | não | > 0 |
| `commission_rate` | number | não | 0–100 |
| `active` | boolean | não | status ativo/inativo |

Pelo menos um campo deve ser informado.

## Response 200 OK

```json
{
  "id": 1,
  "name": "Manicure Gel",
  "price": 160.0,
  "commission_rate": 32.0,
  "active": true,
  "updated_at": "2026-04-19T11:00:00Z"
}
```

## Error Responses

### 400 Bad Request

```json
{ "error": "validation_error" }
```

Disparado quando:
- `id` no path não é inteiro positivo
- body não contém campos atualizáveis
- `price` é menor ou igual a zero
- `commission_rate` está fora do intervalo 0–100
- `active` não é booleano

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden

```json
{ "error": "forbidden" }
```

Disparado quando usuário autenticado não é admin.

### 404 Not Found

```json
{ "error": "not_found" }
```

Disparado quando:
- serviço não existe
- serviço pertence a outro salão
- serviço está removido logicamente (`deleted_at IS NOT NULL`)

### 409 Conflict

```json
{ "error": "duplicate_name" }
```

Disparado quando reativar o serviço (`active = true`) viola a unicidade de nome para serviços ativos do mesmo salão.

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

## Behavior Notes

- O endpoint usa `public_id` no path e não o UUID interno da tabela.
- `name` é retornado na resposta, mas não é alterável por esta função.
- `price` é recebido em decimal e persistido em centavos.
- `updated_at` é atualizado automaticamente pelo trigger do banco.
