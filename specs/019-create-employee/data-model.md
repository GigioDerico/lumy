# Data Model: Criar Funcionário

**Feature**: 019-create-employee | **Date**: 2026-04-22

## Entidades Afetadas

### Profile (tabela `profiles`)

Alteração via migration: adicionar `public_id`.

| Campo     | Tipo                                 | Regras                                        |
|-----------|--------------------------------------|-----------------------------------------------|
| public_id | integer GENERATED ALWAYS AS IDENTITY | Identificador público; usado como `user_id` na request de criação de funcionário |

### Employee (tabela `employees`)

Sem alteração de schema — colunas já adicionadas na feature 018 (migration 022).  
Nova constraint via migration: unique index global em `user_id`.

| Campo      | Tipo               | Regras na criação                                        |
|------------|--------------------|----------------------------------------------------------|
| salon_id   | uuid NOT NULL      | Extraído do perfil do admin autenticado                  |
| name       | text NOT NULL      | 3–255 chars; trim aplicado                               |
| email      | text nullable      | Formato válido; único por salão (entre ativos)           |
| phone      | text nullable      | Formato BR: `^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$`   |
| user_id    | uuid nullable FK   | Resolvido a partir de `profiles.public_id`; único globalmente |
| deleted_at | timestamptz null   | NULL no momento da criação                               |
| public_id  | integer IDENTITY   | Gerado automaticamente; retornado como `id` na response  |

## Migrations desta feature

| Arquivo | Operação |
|---------|----------|
| `025_add_public_id_to_profiles.sql` | ADD COLUMN `public_id integer GENERATED ALWAYS AS IDENTITY` + unique index em `profiles` |
| `026_employees_user_id_unique.sql` | CREATE UNIQUE INDEX em `employees(user_id) WHERE deleted_at IS NULL` |

## Validações de Criação

```
name       → required, trim, min(3), max(255)
email      → optional, format válido, unique(salon_id, deleted_at IS NULL)
phone      → optional, regex BR
user_id    → optional integer; lookup: profiles.public_id → profiles.user_id (UUID)
             → check: employees WHERE user_id = resolved_uuid AND deleted_at IS NULL → 409 se existir
```

## Response Shape

```typescript
interface CreatedEmployee {
  id:         number;      // public_id
  name:       string;
  email:      string | null;
  phone:      string | null;
  created_at: string;      // ISO 8601 UTC
}
```

## Fluxo de Resolução do `user_id`

```
Request: { user_id: 5 }  (integer = profiles.public_id)
    │
    ▼
SELECT user_id FROM profiles WHERE public_id = 5
    │
    ├── não encontrado → 422 { error: "user_not_found" }
    │
    ▼
SELECT id FROM employees WHERE user_id = <uuid> AND deleted_at IS NULL
    │
    ├── encontrado → 409 { error: "duplicate_user" }
    │
    ▼
INSERT INTO employees (..., user_id = <uuid>) RETURNING public_id, name, ...
```
