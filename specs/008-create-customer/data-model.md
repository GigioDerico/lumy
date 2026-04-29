# Data Model: Criar Cliente

**Branch**: `008-create-customer` | **Date**: 2026-04-21

## Entidade: Customer

Tabela `customers` — já existe com todas as colunas necessárias (migrations 006 + 011).

| Coluna      | Tipo        | Restrições                       | Notas                              |
|-------------|-------------|----------------------------------|------------------------------------|
| id          | uuid        | PK, DEFAULT gen_random_uuid()    | gerado automaticamente             |
| salon_id    | uuid        | NOT NULL, FK → salons(id)       | preenchido com salon_id do perfil  |
| name        | text        | NOT NULL                         | 3–255 chars, trimmed               |
| email       | text        | nullable                         | único por salon_id (verificação JS)|
| phone       | text        | nullable                         | formato BR validado no input       |
| preferences | jsonb       | nullable                         | `{ favorite_services?, notes? }`   |
| deleted_at  | timestamptz | nullable                         | —                                  |
| created_at  | timestamptz | NOT NULL DEFAULT now()           | retornado no response              |

**Sem nova migration necessária** — tabela já está no estado correto após migrations 006 e 011.

---

## Tipos TypeScript

### Request Body

```typescript
// Zod schema (Route Handler)
const CreateCustomerSchema = z.object({
  name:        z.string().min(3).max(255).transform(s => s.trim()),
  email:       z.string().email().optional(),
  phone:       z.string().regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/).optional(),
  preferences: z.object({
    favorite_services: z.array(z.number()).optional(),
    notes:             z.string().optional().nullable(),
  }).optional().nullable(),
});

type CreateCustomerInput = z.infer<typeof CreateCustomerSchema>;
```

### Response

```typescript
// Tipo retornado no 201
export interface CreatedCustomer {
  id:          string;
  name:        string;
  email:       string | null;
  phone:       string | null;
  preferences: { favorite_services?: number[]; notes?: string | null } | null;
  created_at:  string;
}
```

### Hook de Mutação

```typescript
// features/customers/hooks/use-create-customer.ts
export interface CreateCustomerPayload {
  name:        string;
  email?:      string;
  phone?:      string;
  preferences?: {
    favorite_services?: number[];
    notes?: string | null;
  } | null;
}
```

---

## Fluxo de Dados

```
[Formulário UI]
    ↓ react-hook-form + zod resolver (validação client-side)
[POST /api/customers]
    ↓ Zod parse (validação server-side)
    ↓ createServerClient() → auth.getUser()     [401 se sem sessão]
    ↓ createServiceRoleClient() → profiles      [role check → 403]
    ↓ select email duplicado                    [409 se duplicado]
    ↓ insert into customers
    ↓ retorna 201 + objeto criado
[useCreateCustomer mutation]
    ↓ invalidateQueries(['customers'])          [lista atualizada]
```
