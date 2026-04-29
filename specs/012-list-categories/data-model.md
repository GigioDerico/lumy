# Data Model: Listar Categorias

**Branch**: `012-list-categories` | **Date**: 2026-04-21

## Tabelas Afetadas

### `public.categories` (NOVA)

| Campo        | Tipo                           | Descrição                              |
|--------------|--------------------------------|----------------------------------------|
| `id`         | integer GENERATED ALWAYS AS IDENTITY (PK) | Identificador sequencial |
| `name`       | text NOT NULL UNIQUE           | Nome da categoria (ex.: "Cabelo")      |
| `deleted_at` | timestamptz                    | Soft delete                            |
| `created_at` | timestamptz NOT NULL DEFAULT now() | Data de criação                    |

**Nota**: Tabela de referência global — sem `salon_id` (não é dado transacional de tenant).

### `public.services` (UPDATE)

| Campo         | Tipo                   | Ação                                     |
|---------------|------------------------|------------------------------------------|
| `category_id` | integer NULLABLE REFERENCES public.categories(id) ON DELETE SET NULL | **ADICIONADO** |

Todos os outros campos de `services` permanecem inalterados.

## Query de Leitura

```sql
SELECT
  c.id,
  c.name,
  COUNT(s.id) AS service_count,
  c.created_at
FROM public.categories c
LEFT JOIN public.services s
  ON s.category_id = c.id
  AND s.deleted_at IS NULL
WHERE c.deleted_at IS NULL
GROUP BY c.id
ORDER BY c.name ASC;
```

## RLS Policies

```sql
-- categories: SELECT permissivo para todos (tabela de referência pública)
CREATE POLICY "categories_select_all"
  ON public.categories
  FOR SELECT
  USING (true);
```

## Fluxo de Dados

```
GET /api/categories
  │
  ├─ Query: SELECT categories + COUNT(services) LEFT JOIN
  │         WHERE categories.deleted_at IS NULL
  └─ 200 { categories: [...] }
```

## Tipos TypeScript

```typescript
interface Category {
  id: number;
  name: string;
  service_count: number;
  created_at: string; // ISO 8601
}

interface CategoriesResponse {
  categories: Category[];
}
```
