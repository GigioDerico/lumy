# API Contract: GET /api/services

**Branch**: `014-list-services` | **Date**: 2026-04-21

## Endpoint

```http
GET /api/services
```

## Authentication

- JWT obrigatório (requisição sem sessão válida retorna 401).

## Query Params

| Parâmetro | Tipo | Obrigatório | Default | Regra |
|-----------|------|-------------|---------|-------|
| `category_id` | number | não | — | Filtra serviços por categoria |
| `page` | number | não | `1` | Página mínima: 1 |
| `limit` | number | não | `20` | Tamanho da página (mínimo 1, máximo 100) |
| `search` | string | não | `""` | Busca parcial em `name` e `description` |

## Response 200

```json
{
  "page": 1,
  "limit": 20,
  "total": 35,
  "pages": 2,
  "services": [
    {
      "id": 1,
      "name": "Manicure Gel",
      "description": "Manicure com gel longa duração",
      "price": 150.0,
      "duration_minutes": 45,
      "commission_rate": 30.0,
      "category": {
        "id": 2,
        "name": "Unhas"
      },
      "active": true,
      "created_at": "2025-01-20T10:00:00Z"
    }
  ]
}
```

## Error Responses

### 400 Bad Request

```json
{ "error": "validation_error" }
```

Disparado quando query params são inválidos (incluindo `limit > 100`).

### 401 Unauthorized

```json
{ "error": "unauthorized" }
```

Disparado quando não há JWT válido na requisição.

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

## Behavior Notes

- Serviços com `deleted_at` preenchido não são retornados.
- Apenas serviços com `active = true` são retornados na listagem padrão.
- O filtro de categoria só é aplicado quando `category_id` é informado.
- `search` considera nome e descrição.
- Ordenação fixa por `created_at` decrescente.
- Resultado é isolado por `salon_id` do usuário autenticado.
