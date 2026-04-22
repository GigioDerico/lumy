# Data Model: Criar Categoria

**Branch**: `013-create-category` | **Date**: 2026-04-21

## Tabela Afetada

### `public.categories` (UPDATE — constraint)

| Campo        | Tipo                                        | Ação                                                |
|--------------|---------------------------------------------|-----------------------------------------------------|
| `id`         | integer GENERATED ALWAYS AS IDENTITY (PK)   | Sem alteração                                       |
| `name`       | text NOT NULL                               | **Constraint alterada**: de UNIQUE → UNIQUE funcional em LOWER(name) |
| `deleted_at` | timestamptz                                 | Sem alteração                                       |
| `created_at` | timestamptz NOT NULL DEFAULT now()          | Sem alteração                                       |

**Migration**: Remover `categories_name_key` (UNIQUE case-sensitive) e adicionar `categories_name_lower_idx` (UNIQUE em `LOWER(name) WHERE deleted_at IS NULL`).

## INSERT na criação

```sql
INSERT INTO public.categories (name)
VALUES ($1)
RETURNING id, name, created_at;
```

O campo `name` é armazenado com o case original fornecido pelo usuário (ex.: "Cabelo" permanece "Cabelo"). A unicidade é garantida pelo índice em `LOWER(name)`.

## Fluxo de Dados

```
POST /api/categories
  │
  ├─ Zod: validar name (trim, min 1, max 100)           → 400 se inválido
  ├─ Auth: getUser()                                     → 401 se não autenticado
  ├─ adminClient: SELECT role FROM profiles              → 401 se perfil não encontrado
  │                                                      → 403 se role != 'admin'
  ├─ adminClient: INSERT INTO categories (name)          → 409 se UNIQUE violation (code 23505)
  │              RETURNING id, name, created_at
  └─ 201 { id, name, created_at }
```

## Tipos TypeScript

```typescript
interface CreateCategoryPayload {
  name: string;
}

interface CreatedCategory {
  id: number;
  name: string;
  created_at: string; // ISO 8601
}
```
