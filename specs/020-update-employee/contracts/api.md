# API Contract: PUT /api/employees/:id

**Feature**: 020-update-employee | **Date**: 2026-04-22

## Endpoint

```
PUT /api/employees/:id
Content-Type: application/json
```

## Path Parameters

| Parâmetro | Tipo    | Validação                              |
|-----------|---------|----------------------------------------|
| id        | integer | `z.coerce.number().int().min(1)` — 400 se inválido |

## Request Body

```json
{
  "name":  "Michelle Silva",
  "email": "michelle.silva@studio.com",
  "phone": "(11) 98888-7778"
}
```

| Campo | Tipo   | Obrigatório | Validação                                                       |
|-------|--------|-------------|-----------------------------------------------------------------|
| name  | string | Não         | 3–255 chars; trim automático                                    |
| email | string | Não         | Formato e-mail válido; único por salão exceto o próprio         |
| phone | string | Não         | Regex BR: `^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$`            |

**Regra**: ao menos um dos campos deve estar presente — 400 se body vazio.

## Autenticação

- Cookie de sessão Supabase (via `createServerClient`)
- Perfil com `role = "admin"`

## Respostas

### 200 OK — Sucesso

```json
{
  "id":         9,
  "name":       "Michelle Silva",
  "email":      "michelle.silva@studio.com",
  "phone":      "(11) 98888-7778",
  "updated_at": "2026-04-22T11:00:00Z"
}
```

### 400 Bad Request — Parâmetro de rota inválido

```json
{ "error": "validation_error", "details": "id inválido" }
```

### 400 Bad Request — Body inválido ou vazio

```json
{ "error": "validation_error", "details": "informe ao menos um campo para atualizar" }
```

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden

```json
{ "error": "forbidden" }
```

### 404 Not Found — Funcionário não existe ou excluído

```json
{ "error": "not_found" }
```

### 409 Conflict — E-mail já usado por outro funcionário ativo do salão

```json
{ "error": "duplicate_email" }
```

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

## Comportamento

1. Validar `:id` via `z.coerce.number().int().min(1)` → 400 se inválido
2. Verificar sessão → 401 se ausente
3. Carregar perfil via `createServiceRoleClient` → 401/403
4. Validar body via Zod com `.refine()` ao-menos-um → 400 se inválido
5. Se `email` informado → checar duplicata excluindo o próprio (`public_id != id`) → 409 `duplicate_email`
6. `UPDATE employees SET name = COALESCE($name, name), ... WHERE public_id = :id AND salon_id = :salon_id AND deleted_at IS NULL RETURNING ...`
7. `data.length === 0` → 404 `not_found`
8. Retornar 200 com `UpdatedEmployee`
