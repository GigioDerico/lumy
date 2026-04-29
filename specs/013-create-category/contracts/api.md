# API Contract: POST /api/categories

**Branch**: `013-create-category` | **Date**: 2026-04-21

## Endpoint

```
POST /api/categories
```

## Authentication

- Header: `Cookie: sb-<project>-auth-token=<JWT>` (Supabase session)
- Role permitido: `admin` **apenas** (receptionist retorna 403)

## Request Body

```json
{ "name": "Cabelo" }
```

| Campo  | Tipo   | Validação                            |
|--------|--------|--------------------------------------|
| `name` | string | Obrigatório, 1–100 chars após trim   |

## Responses

### 201 Created — Categoria criada

```json
{
  "id": 4,
  "name": "Cabelo",
  "created_at": "2026-04-21T10:30:00Z"
}
```

### 400 Bad Request — Validação falhou

```json
{ "error": "validation_error", "details": "nome obrigatório" }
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

### 409 Conflict — Nome duplicado

```json
{ "error": "duplicate_name" }
```

Disparado quando já existe categoria com mesmo nome (case-insensitive).

### 500 Internal Server Error

```json
{ "error": "internal_error" }
```

## Behavior Notes

- Nome é armazenado com o case original (ex.: "Cabelo" permanece "Cabelo")
- Unicidade é case-insensitive: "CABELO" e "cabelo" são considerados duplicatas de "Cabelo"
- A categoria criada aparece imediatamente em `GET /api/categories`
