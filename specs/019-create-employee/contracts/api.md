# API Contract: POST /api/employees

**Feature**: 019-create-employee | **Date**: 2026-04-22

## Endpoint

```
POST /api/employees
Content-Type: application/json
```

## Request Body

```json
{
  "name":    "Michelle Ferreira",
  "email":   "michelle@studio.com",
  "phone":   "(11) 98888-7777",
  "user_id": 5
}
```

| Campo   | Tipo    | Obrigatório | Validação                                                    |
|---------|---------|-------------|--------------------------------------------------------------|
| name    | string  | Sim         | 3–255 chars; trim automático                                 |
| email   | string  | Não         | Formato e-mail válido; único por salão entre funcionários ativos |
| phone   | string  | Não         | Regex BR: `^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$`         |
| user_id | integer | Não         | `public_id` de um perfil existente; único globalmente entre funcionários ativos |

## Autenticação

- Cookie de sessão Supabase (via `createServerClient`)
- Perfil com `role = "admin"`

## Respostas

### 201 Created — Sucesso

```json
{
  "id":         9,
  "name":       "Michelle Ferreira",
  "email":      "michelle@studio.com",
  "phone":      "(11) 98888-7777",
  "created_at": "2026-04-22T10:30:00Z"
}
```

### 400 Bad Request — Validação de campos

```json
{ "error": "validation_error", "details": "nome deve ter ao menos 3 caracteres" }
```

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden

```json
{ "error": "forbidden" }
```

### 409 Conflict — E-mail duplicado no salão

```json
{ "error": "duplicate_email" }
```

### 409 Conflict — `user_id` já vinculado a outro funcionário

```json
{ "error": "duplicate_user" }
```

### 422 Unprocessable Entity — `user_id` não encontrado

```json
{ "error": "user_not_found" }
```

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

## Comportamento

1. Validar body via Zod → 400 se inválido
2. Verificar sessão → 401 se ausente
3. Carregar perfil via `createServiceRoleClient` → 401/403
4. Se `email` informado → checar duplicata no salão → 409 `duplicate_email`
5. Se `user_id` informado → buscar `profiles` por `public_id` → 422 se não encontrado → checar `employees` → 409 `duplicate_user`
6. INSERT em `employees` com `salon_id` do admin
7. Retornar 201 com `CreatedEmployee`
