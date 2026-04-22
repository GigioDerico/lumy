# API Contract: GET /api/employees

**Feature**: 018-list-employees | **Date**: 2026-04-22

## Endpoint

```
GET /api/employees
```

## Query Parameters

| Parâmetro | Tipo    | Validação                               | Padrão | Obrigatório |
|-----------|---------|-----------------------------------------|--------|-------------|
| page      | integer | `min(1)`                                | 1      | Não         |
| limit     | integer | `min(1), max(100)`                      | 20     | Não         |
| search    | string  | Busca em `name` e `email` (ILIKE, OR)   | ""     | Não         |

## Autenticação

- Cookie de sessão Supabase (via `createServerClient`)
- Perfil com `role = "admin"` e `is_active = true`

## Respostas

### 200 OK — Sucesso

```json
{
  "page": 1,
  "limit": 20,
  "total": 8,
  "pages": 1,
  "employees": [
    {
      "id": 3,
      "name": "Michelle Ferreira",
      "email": "michelle@studio.com",
      "phone": "(11) 98888-7777",
      "user_id": "uuid-or-null",
      "total_services": 156,
      "total_commissions": 2340.00,
      "created_at": "2025-01-10T10:00:00Z"
    }
  ]
}
```

**Notas**:
- `total_commissions` em reais (float, 2 casas decimais)
- `employees: []` quando nenhum resultado encontrado; `total: 0`, `pages: 0`

### 400 Bad Request — Parâmetros inválidos

```json
{
  "error": "invalid_params",
  "details": "limit deve ser no máximo 100"
}
```

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

### 403 Forbidden — Usuário sem permissão de admin

```json
{ "error": "forbidden" }
```

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

## Comportamento

1. Validar query params via Zod → 400 se inválido
2. Verificar sessão (`createServerClient`) → 401 se ausente
3. Carregar perfil via `adminClient` → 401 se ausente/inativo
4. Verificar `role === "admin"` → 403 se não for
5. Chamar RPC `get_employees_list(p_salon_id, p_search, p_limit, p_offset)`
6. Mapear resultado para `EmployeesResponse` (dividir `total_commissions` por 100)
7. Retornar 200
