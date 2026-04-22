# API Contract: GET /api/employees/:id

**Feature**: 021-get-employee-by-id | **Date**: 2026-04-22

## Endpoint

```http
GET /api/employees/:id
```

## Path Parameters

| Parâmetro | Tipo | Validação |
|---|---|---|
| `id` | integer | `z.coerce.number().int().min(1)` |

## Autenticação e Autorização

- Requer usuário autenticado (Supabase session)
- Requer profile ativo com `role = "admin"`

## Response 200

```json
{
  "id": 3,
  "name": "Michelle Ferreira",
  "email": "michelle@studio.com",
  "phone": "(11) 98888-7777",
  "user_id": 5,
  "total_services": 156,
  "total_commissions": 2340.00,
  "created_at": "2025-01-10T10:00:00Z"
}
```

### Observações

- `user_id` pode ser `null` quando não houver vínculo de conta ou quando não houver `profiles.public_id` correspondente.
- `total_commissions` é retornado em reais (2 casas), calculado internamente a partir de centavos.

## Error Responses

### 400 Bad Request

```json
{ "error": "validation_error", "details": "id inválido" }
```

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden

```json
{ "error": "forbidden" }
```

### 404 Not Found

```json
{ "error": "not_found" }
```

Aplica para:
- funcionário inexistente,
- funcionário excluído logicamente,
- funcionário de outro salão.

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

## Fluxo de Processamento

1. Validar `:id`.
2. Validar sessão autenticada.
3. Validar perfil admin ativo.
4. Executar RPC `get_employee_detail(p_salon_id, p_employee_public_id)`.
5. Se RPC retornar `null`, responder `404`.
6. Converter `total_commissions` de centavos para reais.
7. Retornar `200` com payload final.
