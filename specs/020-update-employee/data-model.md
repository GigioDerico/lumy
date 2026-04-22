# Data Model: Atualizar Funcionário

**Feature**: 020-update-employee | **Date**: 2026-04-22

## Entidades Afetadas

### Employee (tabela `employees`)

Alteração via migration: adicionar `updated_at` + trigger.

| Campo      | Tipo                                     | Regras na atualização                                    |
|------------|------------------------------------------|----------------------------------------------------------|
| public_id  | integer (identificador público)          | Usado na URL; filtro WHERE `public_id = :id`            |
| salon_id   | uuid                                     | Filtro adicional para isolamento multi-tenant            |
| name       | text nullable → atualizado se informado  | 3–255 chars; trim; ao menos 1 campo obrigatório no body |
| email      | text nullable → atualizado se informado  | Formato válido; único no salão exceto o próprio          |
| phone      | text nullable → atualizado se informado  | Regex BR                                                 |
| deleted_at | timestamptz null                         | Deve ser NULL — funcionário excluído retorna 404        |
| updated_at | timestamptz NOT NULL DEFAULT now()       | Atualizado automaticamente via trigger                   |

## Migration desta feature

| Arquivo | Operação |
|---------|----------|
| `027_employees_add_updated_at.sql` | ADD COLUMN `updated_at timestamptz NOT NULL DEFAULT now()` + trigger `set_updated_at` em `employees` |

## Validações de Atualização

```
id (path)  → z.coerce.number().int().min(1) — 400 se inválido
body       → ao menos um de: name, email, phone — 400 se vazio
name       → optional, trim, min(3), max(255)
email      → optional, format válido, unique(salon_id, deleted_at IS NULL, public_id != id)
phone      → optional, regex BR
```

## Fluxo de Autorização e Atualização

```
PUT /api/employees/:id
    │
    ├── Validar :id → 400 se inválido
    ├── Verificar sessão → 401
    ├── Carregar profile → 401/403
    ├── Se email → checar duplicata excluindo o próprio → 409 duplicate_email
    │
    ▼
UPDATE employees
SET name = COALESCE($name, name),
    email = COALESCE($email, email),
    phone = COALESCE($phone, phone)
WHERE public_id = :id
  AND salon_id  = :salon_id
  AND deleted_at IS NULL
RETURNING public_id, name, email, phone, updated_at
    │
    ├── data length = 0 → 404 not_found
    └── sucesso → 200 UpdatedEmployee
```

## Response Shape

```typescript
interface UpdatedEmployee {
  id:         number;      // public_id
  name:       string;
  email:      string | null;
  phone:      string | null;
  updated_at: string;      // ISO 8601 UTC
}
```
