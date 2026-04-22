# API Contract: PUT /api/customers/:id

**Branch**: `009-update-customer` | **Date**: 2026-04-21

## Endpoint

```
PUT /api/customers/:id
```

## Authentication

- Header: `Cookie: sb-<project>-auth-token=<JWT>` (Supabase session)
- Roles permitidos: `admin`, `receptionist`

## Path Parameters

| Param | Type   | Validação          |
|-------|--------|--------------------|
| `id`  | string | UUID v4 obrigatório |

## Request Body

```json
{
  "name": "Carol Silva",
  "email": "carol.silva@email.com",
  "phone": "(11) 98888-7778",
  "preferences": {
    "favorite_services": [1, 5, 8],
    "notes": "Alergia a parabenos"
  }
}
```

| Campo         | Tipo                     | Obrigatório | Regras                                           |
|---------------|--------------------------|-------------|--------------------------------------------------|
| `name`        | string                   | Sim         | 3–255 chars; espaços extras nas bordas removidos |
| `email`       | string \| null           | Sim         | Formato email válido; null remove o valor        |
| `phone`       | string \| null           | Sim         | Regex BR; null remove o valor                    |
| `preferences` | object \| null           | Sim         | JSONB; null remove o valor                       |

Campos extras desconhecidos são ignorados silenciosamente.

## Responses

### 200 OK — Atualização bem-sucedida

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Carol Silva",
  "email": "carol.silva@email.com",
  "phone": "(11) 98888-7778",
  "preferences": {
    "favorite_services": [1, 5, 8],
    "notes": "Alergia a parabenos"
  },
  "updated_at": "2026-04-21T11:00:00Z"
}
```

### 400 Bad Request — Validação falhou

```json
{ "error": "validation_error", "details": "name must be at least 3 characters" }
```

Disparado por:
- `id` no path não é UUID válido
- `name` < 3 ou > 255 caracteres, ou ausente
- `email` inválido (quando não-null)
- `phone` fora do formato BR (quando não-null)

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden

```json
{ "error": "forbidden" }
```

Disparado quando role do usuário não é `admin` ou `receptionist`.

### 404 Not Found

```json
{ "error": "not_found" }
```

Disparado quando:
- Cliente não existe no banco
- Cliente pertence a outro salão (multi-tenant — não expõe a existência)
- Cliente está soft-deleted (`deleted_at IS NOT NULL`)

### 409 Conflict

```json
{ "error": "duplicate_email" }
```

Disparado quando `email` fornecido já pertence a outro cliente do mesmo salão.

## Behavior Notes

- Atualizar `email` para o mesmo valor atual do próprio cliente → **200** (sem falso positivo)
- `email: null` remove o e-mail existente
- `preferences: null` remove as preferências existentes
- `phone: null` remove o telefone existente
- `updated_at` é atualizado automaticamente pelo trigger do banco
- Campos `id`, `salon_id`, `created_at`, `deleted_at` não são alteráveis por este endpoint
