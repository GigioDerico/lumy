# API Contract: DELETE /api/services/:id

**Feature**: 017-delete-service | **Date**: 2026-04-22

## Endpoint

```
DELETE /api/services/:id
```

## Path Parameter

| Parâmetro | Tipo    | Regra de validação                         |
|-----------|---------|--------------------------------------------|
| id        | integer | `z.coerce.number().int().min(1)` — `public_id` do serviço |

## Autenticação

- Cookie de sessão Supabase (via `createServerClient`)
- Perfil com `role = "admin"` e `is_active = true`

## Respostas

### 200 OK — Sucesso

```json
{
  "message": "Serviço deletado com sucesso"
}
```

### 400 Bad Request — Validação de parâmetro

```json
{
  "error": "validation_error",
  "details": "id inválido"
}
```

### 401 Unauthorized — Não autenticado ou perfil inativo

```json
{ "error": "unauthorized" }
```

### 403 Forbidden — Usuário sem permissão de admin

```json
{ "error": "forbidden" }
```

### 404 Not Found — Serviço inexistente, já excluído ou de outro salão

```json
{ "error": "not_found" }
```

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

## Comportamento

1. Valida `id` via Zod → 400 se inválido
2. Verifica sessão → 401 se ausente
3. Carrega perfil do usuário via `adminClient` → 401 se inativo
4. Verifica `role === "admin"` → 403 se não for
5. Executa UPDATE soft delete filtrando por `public_id + salon_id + deleted_at IS NULL`
6. Se `data.length === 0` → 404
7. Retorna 200 `{ message }`

## Idempotência

Não idempotente: segunda chamada com o mesmo `id` retorna 404 (serviço já excluído).
