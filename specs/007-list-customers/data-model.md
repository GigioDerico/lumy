# Data Model: Listar Clientes

**Branch**: `007-list-customers` | **Date**: 2026-04-21

## Entidades

---

### Customer (tabela: `customers`)

| Coluna        | Tipo           | Restrições                              | Notas                           |
|---------------|----------------|-----------------------------------------|---------------------------------|
| id            | uuid           | PK, DEFAULT gen_random_uuid()           | já existe                       |
| salon_id      | uuid           | NOT NULL, FK → salons(id)              | já existe; multi-tenancy        |
| name          | text           | NOT NULL                                | já existe                       |
| phone         | text           | nullable                                | já existe                       |
| email         | text           | nullable                                | **NOVO** — migration 011        |
| preferences   | jsonb          | nullable                                | **NOVO** — migration 011        |
| deleted_at    | timestamptz    | nullable (soft delete)                  | já existe                       |
| created_at    | timestamptz    | NOT NULL DEFAULT now()                  | já existe                       |

**preferences JSONB shape**:
```json
{
  "favorite_services": [1, 5, 12],
  "notes": "Alergia a ácido acrílico"
}
```

---

### Appointment (tabela: `appointments`)

Usada para calcular `total_appointments` e `last_appointment`.

| Coluna      | Tipo        | Relevante para                         |
|-------------|-------------|----------------------------------------|
| id          | uuid        | COUNT → total_appointments             |
| customer_id | uuid        | JOIN com customers                     |
| salon_id    | uuid        | filtro multi-tenancy                   |
| status      | text        | FILTER WHERE status = 'Finalizado'     |
| end_time    | timestamptz | MAX → last_appointment                 |
| deleted_at  | timestamptz | FILTER WHERE deleted_at IS NULL        |

---

### CashierTicket (tabela: `cashier_tickets`)

Usada para calcular `total_spent`.

| Coluna       | Tipo     | Relevante para                        |
|--------------|----------|---------------------------------------|
| customer_id  | uuid     | JOIN com customers                    |
| salon_id     | uuid     | filtro multi-tenancy (via salon_id)   |
| total_amount | integer  | SUM → total_spent (centavos)          |
| is_paid      | boolean  | FILTER WHERE is_paid = true           |
| deleted_at   | timestamptz | FILTER WHERE deleted_at IS NULL    |

---

## Função RPC: `get_customers_list`

```sql
CREATE OR REPLACE FUNCTION public.get_customers_list(
  p_salon_id uuid,
  p_search   text,
  p_limit    integer,
  p_offset   integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_search text := CASE WHEN p_search = '' THEN NULL ELSE '%' || p_search || '%' END;
  v_total  bigint;
  v_rows   jsonb;
BEGIN
  SELECT COUNT(*)
    INTO v_total
    FROM public.customers c
   WHERE c.salon_id = p_salon_id
     AND c.deleted_at IS NULL
     AND (v_search IS NULL
          OR c.name  ILIKE v_search
          OR c.email ILIKE v_search
          OR c.phone ILIKE v_search);

  SELECT jsonb_agg(row_data ORDER BY row_data->>'created_at' DESC)
    INTO v_rows
    FROM (
      SELECT jsonb_build_object(
        'id',                 c.id,
        'name',               c.name,
        'email',              c.email,
        'phone',              c.phone,
        'preferences',        c.preferences,
        'created_at',         c.created_at,
        'total_appointments', COUNT(a.id) FILTER (WHERE a.deleted_at IS NULL),
        'last_appointment',   MAX(a.end_time) FILTER (WHERE a.status = 'Finalizado'),
        'total_spent',        COALESCE(SUM(ct.total_amount) FILTER (WHERE ct.is_paid = true AND ct.deleted_at IS NULL), 0)
      ) AS row_data
      FROM public.customers c
      LEFT JOIN public.appointments    a  ON a.customer_id = c.id
      LEFT JOIN public.cashier_tickets ct ON ct.customer_id = c.id
     WHERE c.salon_id  = p_salon_id
       AND c.deleted_at IS NULL
       AND (v_search IS NULL
            OR c.name  ILIKE v_search
            OR c.email ILIKE v_search
            OR c.phone ILIKE v_search)
     GROUP BY c.id
     ORDER BY c.created_at DESC
     LIMIT p_limit OFFSET p_offset
    ) sub;

  RETURN jsonb_build_object(
    'customers',   COALESCE(v_rows, '[]'::jsonb),
    'total_count', v_total
  );
END;
$$;
```

---

## Tipos TypeScript

```typescript
export interface CustomerPreferences {
  favorite_services?: number[];
  notes?: string | null;
}

export interface Customer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  preferences: CustomerPreferences | null;
  created_at: string;
  total_appointments: number;
  total_spent: number;       // reais (cents / 100)
  last_appointment: string | null;
}

export interface CustomersResponse {
  page: number;
  limit: number;
  total: number;
  pages: number;
  customers: Customer[];
}

export interface CustomersFilters {
  page?: number;
  limit?: number;
  search?: string;
}
```

---

## Migration Necessária

**`011_update_customers_add_crm_fields.sql`**:
```sql
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS email       text,
  ADD COLUMN IF NOT EXISTS preferences jsonb;

CREATE INDEX IF NOT EXISTS customers_search_idx
  ON public.customers (salon_id, name, email, phone)
  WHERE deleted_at IS NULL;
```

Mais a função `get_customers_list` acima.
