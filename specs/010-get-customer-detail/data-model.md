# Data Model: Buscar Cliente por ID

**Branch**: `010-get-customer-detail` | **Date**: 2026-04-21

## Tabelas Consultadas (read-only)

### `public.customers`
| Campo         | Tipo        | Usado em           |
|---------------|-------------|--------------------|
| `id`          | uuid        | Filtro principal   |
| `salon_id`    | uuid        | Multi-tenant       |
| `name`        | text        | Response           |
| `email`       | text        | Response           |
| `phone`       | text        | Response           |
| `preferences` | jsonb       | Response           |
| `deleted_at`  | timestamptz | Soft-delete filter |
| `created_at`  | timestamptz | Response           |

### `public.appointments`
| Campo         | Tipo        | Usado em                              |
|---------------|-------------|---------------------------------------|
| `id`          | uuid        | service_history.id                    |
| `customer_id` | uuid        | JOIN com customers                    |
| `service_id`  | uuid        | JOIN com services                     |
| `employee_id` | uuid        | JOIN com employees                    |
| `status`      | text        | Filtro `= 'Finalizado'`               |
| `start_time`  | timestamptz | service_history.date; ORDER BY; MAX   |
| `deleted_at`  | timestamptz | Soft-delete filter                    |

### `public.services`
| Campo | Tipo    | Usado em             |
|-------|---------|----------------------|
| `id`  | uuid    | JOIN com appointments|
| `name`| text    | service_history.service_name |
| `price` | integer (centavos) | Fallback de preço |

### `public.employees`
| Campo | Tipo | Usado em                       |
|-------|------|--------------------------------|
| `id`  | uuid | JOIN com appointments          |
| `name`| text | service_history.employee_name  |

### `public.cashier_tickets`
| Campo          | Tipo        | Usado em                         |
|----------------|-------------|----------------------------------|
| `appointment_id`| uuid       | JOIN com appointments            |
| `customer_id`  | uuid        | total_spent (SUM)                |
| `total_amount` | integer (centavos) | service_history.price; total_spent |
| `is_paid`      | boolean     | Filtro `= true` para total_spent |
| `deleted_at`   | timestamptz | Soft-delete filter               |

## RPC: `get_customer_detail`

```sql
CREATE OR REPLACE FUNCTION public.get_customer_detail(
  p_customer_id uuid,
  p_salon_id    uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer jsonb;
  v_history  jsonb;
  v_metrics  jsonb;
BEGIN
  -- Fetch customer base data (multi-tenant + soft-delete check)
  SELECT jsonb_build_object(
    'id',          c.id,
    'name',        c.name,
    'email',       c.email,
    'phone',       c.phone,
    'preferences', c.preferences,
    'created_at',  c.created_at
  ) INTO v_customer
  FROM public.customers c
  WHERE c.id        = p_customer_id
    AND c.salon_id  = p_salon_id
    AND c.deleted_at IS NULL;

  IF v_customer IS NULL THEN
    RETURN NULL; -- Handler retorna 404
  END IF;

  -- Metrics
  SELECT jsonb_build_object(
    'total_appointments', COUNT(a.id) FILTER (WHERE a.deleted_at IS NULL),
    'total_spent',        COALESCE(
                            SUM(ct.total_amount) FILTER (
                              WHERE ct.is_paid = true AND ct.deleted_at IS NULL
                            ), 0
                          ),
    'last_appointment',   MAX(a.start_time) FILTER (
                            WHERE a.status = 'Finalizado' AND a.deleted_at IS NULL
                          )
  ) INTO v_metrics
  FROM public.appointments a
  LEFT JOIN public.cashier_tickets ct ON ct.appointment_id = a.id
  WHERE a.customer_id = p_customer_id
    AND a.salon_id    = p_salon_id;

  -- Service history (Finalizado only, last 50)
  SELECT COALESCE(jsonb_agg(row_data ORDER BY (row_data->>'date') DESC), '[]'::jsonb)
    INTO v_history
  FROM (
    SELECT jsonb_build_object(
      'id',            a.id,
      'service_name',  s.name,
      'employee_name', e.name,
      'date',          a.start_time,
      'price',         COALESCE(ct.total_amount, s.price),
      'status',        a.status
    ) AS row_data
    FROM public.appointments a
    LEFT JOIN public.services         s  ON s.id = a.service_id
    LEFT JOIN public.employees        e  ON e.id = a.employee_id
    LEFT JOIN public.cashier_tickets  ct ON ct.appointment_id = a.id
    WHERE a.customer_id = p_customer_id
      AND a.salon_id    = p_salon_id
      AND a.status      = 'Finalizado'
      AND a.deleted_at  IS NULL
    ORDER BY a.start_time DESC
    LIMIT 50
  ) sub;

  RETURN v_customer || v_metrics || jsonb_build_object('service_history', v_history);
END;
$$;
```

## Tipos TypeScript

### Response 200

```typescript
interface CustomerDetailResponse {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  preferences: CustomerPreferences | null;
  created_at: string;
  total_appointments: number;
  total_spent: number;       // reais (centavos / 100)
  last_appointment: string | null; // ISO 8601
  service_history: ServiceHistoryEntry[];
}

interface ServiceHistoryEntry {
  id: string;
  service_name: string | null;
  employee_name: string | null;
  date: string;              // ISO 8601
  price: number;             // reais (centavos / 100)
  status: 'Finalizado';
}
```

## Fluxo de Dados

```
GET /api/customers/:id
  │
  ├─ Zod: validar id (uuid)                         → 400 se inválido
  ├─ Auth: getUser() + getProfile()                  → 401/403
  └─ Supabase RPC: get_customer_detail(id, salonId)  → null = 404
      │                                               → jsonb = 200
      └─ Mapeamento: total_spent / 100
                     service_history[].price / 100
```
