# API Contract: DELETE /api/customers/:id

**Branch**: `011-delete-customer` | **Date**: 2026-04-21

## Endpoint

```
DELETE /api/customers/:id
```

## Authentication

- Header: `Cookie: sb-<project>-auth-token=<JWT>` (Supabase session)
- Role permitido: `admin` **apenas** (receptionist retorna 403)

## Path Parameters

| Param | Type   | Validação           |
|-------|--------|---------------------|
| `id`  | string | UUID v4 obrigatório |

## Request Body

Nenhum.

## Responses

### 200 OK — Exclusão bem-sucedida

```json
{ "message": "Cliente deletado com sucesso" }
```

### 400 Bad Request — ID inválido

```json
{ "error": "validation_error" }
```

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden

```json
{ "error": "forbidden" }
```

Disparado quando role do usuário não é `admin`.

### 404 Not Found

```json
{ "error": "not_found" }
```

Disparado quando:
- Cliente não existe no banco
- Cliente pertence a outro salão
- Cliente já está soft-deleted (`deleted_at IS NOT NULL`)

## Behavior Notes

- Operação de soft delete — apenas `deleted_at` é preenchido; nenhum dado é removido fisicamente
- Idempotente do ponto de vista de dados: cliente já deletado retorna 404
- Registros relacionados (agendamentos, comandas) não são afetados
- Após exclusão, o cliente não aparece em `GET /api/customers` nem em `GET /api/customers/:id`
