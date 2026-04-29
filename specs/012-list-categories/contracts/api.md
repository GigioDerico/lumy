# API Contract: GET /api/categories

**Branch**: `012-list-categories` | **Date**: 2026-04-21

## Endpoint

```
GET /api/categories
```

## Authentication

- Sem autenticação obrigatória (endpoint público)
- Cookie de sessão ignorado — não afeta a resposta

## Query Parameters

Nenhum.

## Request Body

Nenhum.

## Responses

### 200 OK — Listagem retornada

```json
{
  "categories": [
    {
      "id": 1,
      "name": "Cabelo",
      "service_count": 12,
      "created_at": "2025-01-15T10:00:00Z"
    },
    {
      "id": 2,
      "name": "Unhas",
      "service_count": 8,
      "created_at": "2025-01-15T10:05:00Z"
    }
  ]
}
```

Retornado mesmo quando não há categorias (array vazio):

```json
{ "categories": [] }
```

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

## Behavior Notes

- Categorias são ordenadas alfabeticamente pelo nome (A → Z)
- `service_count` conta apenas serviços não excluídos (`deleted_at IS NULL`)
- Categorias excluídas (`deleted_at IS NOT NULL`) não aparecem na resposta
- Categorias sem serviços ativos aparecem com `service_count: 0`
