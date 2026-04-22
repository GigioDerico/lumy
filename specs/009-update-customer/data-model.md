# Data Model: Atualizar Cliente

**Branch**: `009-update-customer` | **Date**: 2026-04-21

## Entidades Afetadas

### Customer (tabela `public.customers`)

| Campo          | Tipo          | Nullable | Regra                                                   |
|----------------|---------------|----------|---------------------------------------------------------|
| `id`           | uuid          | NOT NULL | PK; validado como UUID no path param antes da query     |
| `salon_id`     | uuid          | NOT NULL | FK → salons; filtro multi-tenant obrigatório            |
| `name`         | text          | NOT NULL | 3–255 chars; trim nas bordas; obrigatório no body       |
| `email`        | text          | NULL     | Formato válido; único por salon_id (exceto si mesmo)    |
| `phone`        | text          | NULL     | Regex BR: `^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$`    |
| `preferences`  | jsonb         | NULL     | `{ favorite_services?: number[], notes?: string|null }` |
| `deleted_at`   | timestamptz   | NULL     | Soft delete; clientes com `deleted_at != null` → 404    |
| `created_at`   | timestamptz   | NOT NULL | Não alterado pelo PUT                                   |
| `updated_at`   | timestamptz   | NOT NULL | **NOVO** via migration 013; atualizado por trigger      |

### Migration necessária: `013_update_customers_add_updated_at.sql`

```sql
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER customers_set_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
```

## Tipos TypeScript

### Request Body (validado por Zod no Route Handler)

```typescript
interface UpdateCustomerBody {
  name: string;           // obrigatório, 3–255 chars
  email: string | null;   // null remove o valor
  phone: string | null;   // null remove o valor
  preferences: CustomerPreferences | null; // null remove o valor
}
```

### Response 200

```typescript
interface UpdatedCustomer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  preferences: CustomerPreferences | null;
  updated_at: string; // ISO 8601 UTC
}
```

### Path Params

```typescript
interface CustomerRouteParams {
  id: string; // validado como UUID antes da query
}
```

## Fluxo de Dados

```
PUT /api/customers/:id
  │
  ├─ Zod: validar id (uuid)                     → 400 se inválido
  ├─ Auth: getUser() + getProfile()              → 401/403
  ├─ Zod: validar body (UpdateCustomerBodySchema)→ 400 se inválido
  ├─ Supabase: SELECT id FROM customers          → 404 se não existe/outro salão
  │            WHERE id = :id AND salon_id = :salonId AND deleted_at IS NULL
  ├─ Supabase: SELECT id FROM customers          → 409 se duplicado (exceto self)
  │            WHERE salon_id = :salonId AND email = :email AND id != :id
  └─ Supabase: UPDATE customers SET ...          → 200 com objeto atualizado
               WHERE id = :id AND salon_id = :salonId
               RETURNING id, name, email, phone, preferences, updated_at
```
