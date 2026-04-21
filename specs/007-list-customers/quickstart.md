# Quickstart: Listar Clientes

**Branch**: `007-list-customers` | **Date**: 2026-04-21

---

## Visão Geral

Implementar `GET /api/customers` com paginação, busca e métricas por cliente (total_appointments, total_spent, last_appointment). A query usa uma função RPC PL/pgSQL porque requer agregações com FILTER não suportadas pelo PostgREST.

---

## Tokens Visuais Lumy

```tsx
// Container principal
<div className="rounded-2xl border border-border/60 bg-card shadow-sm">

// Header com search e contador
<div className="flex items-center justify-between border-b border-border/60 px-6 py-5">
  <h2 className="text-lg font-semibold">Clientes</h2>
  <Input placeholder="Buscar por nome, e-mail ou telefone..." className="max-w-xs" />
</div>

// Linha de cliente (lista)
<li className="flex flex-wrap items-center gap-4 px-6 py-4 hover:bg-muted/50">

// Avatar placeholder
<span className="flex size-9 items-center justify-center rounded-full bg-muted text-sm font-semibold text-muted-foreground">
  {initials}
</span>

// total_spent
<p className="text-sm font-semibold tabular-nums">
  {formatCurrency(customer.total_spent)}
</p>

// Badge "N atendimentos"
<span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
  {n} atendimentos
</span>
```

---

## Fluxo de Implementação

### Migration 011 (Setup)

```sql
-- 011_update_customers_add_crm_fields.sql
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS email       text,
  ADD COLUMN IF NOT EXISTS preferences jsonb;

CREATE INDEX IF NOT EXISTS customers_email_idx
  ON public.customers (salon_id, email)
  WHERE deleted_at IS NULL;
```

### Migration 012 (RPC)

```sql
-- 012_create_get_customers_list.sql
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
  SELECT COUNT(*) INTO v_total
    FROM public.customers c
   WHERE c.salon_id = p_salon_id
     AND c.deleted_at IS NULL
     AND (v_search IS NULL OR c.name ILIKE v_search OR c.email ILIKE v_search OR c.phone ILIKE v_search);

  SELECT jsonb_agg(row_data ORDER BY (row_data->>'created_at') DESC)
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
     WHERE c.salon_id = p_salon_id
       AND c.deleted_at IS NULL
       AND (v_search IS NULL OR c.name ILIKE v_search OR c.email ILIKE v_search OR c.phone ILIKE v_search)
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

### Route Handler (`app/api/customers/route.ts`)

```typescript
// Padrão: createServerClient() para auth, createServiceRoleClient() para RPC
const QuerySchema = z.object({
  page:   z.coerce.number().int().min(1).default(1),
  limit:  z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().default(""),
});

// Chamar RPC
const { data, error } = await adminClient.rpc("get_customers_list", {
  p_salon_id: salonId,
  p_search:   search,
  p_limit:    limit,
  p_offset:   (page - 1) * limit,
});

// data é { customers: RawCustomer[], total_count: number }
// Mapear total_spent: row.total_spent / 100
```

### Hook (`features/customers/hooks/use-customers.ts`)

```typescript
export function useCustomers(filters?: CustomersFilters) {
  return useQuery({
    queryKey: ["customers", filters],
    queryFn:  () => fetchCustomers(filters),
    staleTime: 30_000,
  });
}
```

### Validação rápida

```bash
# Sem auth → 401
curl -s http://localhost:3001/api/customers | jq .

# Com auth → lista paginada
curl -s "http://localhost:3001/api/customers?page=1&limit=5" \
  -H "Cookie: <session>" | jq .

# Busca
curl -s "http://localhost:3001/api/customers?search=Heloisa" \
  -H "Cookie: <session>" | jq .customers[0].name

# Limite inválido → 400
curl -s "http://localhost:3001/api/customers?limit=200" | jq .
```

---

## Página `/clientes`

- Server Component (`app/(dashboard)/clientes/page.tsx`)
- Importa `<CustomersList />` de `@/features/customers`
- `CustomersList` é Client Component com `useCustomers(filters)` e state local para `search` + `page`
- Input de busca com debounce de 300ms (via `useDebounce` de `features/customers/hooks/`)
- Paginação com botões Anterior / Próximo

---

## Estrutura de Arquivos

```text
supabase/migrations/
├── 011_update_customers_add_crm_fields.sql
└── 012_create_get_customers_list.sql

app/
└── api/
    └── customers/
        └── route.ts

app/(dashboard)/clientes/
└── page.tsx

features/
└── customers/
    ├── index.ts
    ├── types.ts
    ├── hooks/
    │   ├── use-customers.ts
    │   └── use-debounce.ts
    └── components/
        └── customers-list.tsx
```
