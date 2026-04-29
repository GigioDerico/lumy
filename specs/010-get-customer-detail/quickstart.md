# Quickstart: Buscar Cliente por ID

**Branch**: `010-get-customer-detail` | **Date**: 2026-04-21

## Cenários de Integração

### Cenário 1 — Busca bem-sucedida

```bash
curl http://localhost:3000/api/customers/550e8400-e29b-41d4-a716-446655440000 \
  -H "Cookie: sb-<project>-auth-token=<JWT>"
# → 200 { id, name, email, phone, preferences, total_appointments, total_spent,
#         last_appointment, service_history, created_at }
```

### Cenário 2 — Cliente sem agendamentos

```bash
curl http://localhost:3000/api/customers/<uuid-novo-cliente>
# → 200 { ..., total_appointments: 0, total_spent: 0, last_appointment: null,
#         service_history: [] }
```

### Cenário 3 — ID inválido

```bash
curl http://localhost:3000/api/customers/nao-e-uuid
# → 400 { error: "validation_error" }
```

### Cenário 4 — Cliente de outro salão

```bash
curl http://localhost:3000/api/customers/<uuid-outro-salao>
# → 404 { error: "not_found" }
```

## Referência de Implementação

### Migration: `013_create_get_customer_detail.sql`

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
  v_metrics  jsonb;
  v_history  jsonb;
BEGIN
  SELECT jsonb_build_object(
    'id', c.id, 'name', c.name, 'email', c.email,
    'phone', c.phone, 'preferences', c.preferences, 'created_at', c.created_at
  ) INTO v_customer
  FROM public.customers c
  WHERE c.id = p_customer_id AND c.salon_id = p_salon_id AND c.deleted_at IS NULL;

  IF v_customer IS NULL THEN RETURN NULL; END IF;

  SELECT jsonb_build_object(
    'total_appointments', COUNT(a.id) FILTER (WHERE a.deleted_at IS NULL),
    'total_spent',        COALESCE(SUM(ct.total_amount) FILTER (WHERE ct.is_paid = true AND ct.deleted_at IS NULL), 0),
    'last_appointment',   MAX(a.start_time) FILTER (WHERE a.status = 'Finalizado' AND a.deleted_at IS NULL)
  ) INTO v_metrics
  FROM public.appointments a
  LEFT JOIN public.cashier_tickets ct ON ct.appointment_id = a.id
  WHERE a.customer_id = p_customer_id AND a.salon_id = p_salon_id;

  SELECT COALESCE(jsonb_agg(row_data ORDER BY (row_data->>'date') DESC), '[]'::jsonb)
    INTO v_history
  FROM (
    SELECT jsonb_build_object(
      'id', a.id, 'service_name', s.name, 'employee_name', e.name,
      'date', a.start_time, 'price', COALESCE(ct.total_amount, s.price), 'status', a.status
    ) AS row_data
    FROM public.appointments a
    LEFT JOIN public.services s ON s.id = a.service_id
    LEFT JOIN public.employees e ON e.id = a.employee_id
    LEFT JOIN public.cashier_tickets ct ON ct.appointment_id = a.id
    WHERE a.customer_id = p_customer_id AND a.salon_id = p_salon_id
      AND a.status = 'Finalizado' AND a.deleted_at IS NULL
    ORDER BY a.start_time DESC LIMIT 50
  ) sub;

  RETURN v_customer || v_metrics || jsonb_build_object('service_history', v_history);
END;
$$;
```

### Route Handler: `app/api/customers/[id]/route.ts` (adicionar GET)

```typescript
// Adicionar ao arquivo existente (feature #11 cria o arquivo com PUT)
const ParamsSchema = z.object({ id: z.string().uuid() });

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rawParams = await params;
  const parsedParams = ParamsSchema.safeParse(rawParams);
  if (!parsedParams.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const authClient = await createServerClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const adminClient = createServiceRoleClient();
  const { data: profile } = await adminClient
    .from("profiles").select("salon_id, role").eq("id", user.id).single();
  if (!profile || !ALLOWED_ROLES.includes(profile.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  type RpcResult = { id: string; name: string; email: string | null; phone: string | null;
    preferences: unknown; created_at: string; total_appointments: number;
    total_spent: number; last_appointment: string | null;
    service_history: Array<{ id: string; service_name: string | null;
      employee_name: string | null; date: string; price: number; status: string }> };

  const { data, error } = await adminClient
    .rpc("get_customer_detail", {
      p_customer_id: parsedParams.data.id,
      p_salon_id: profile.salon_id,
    });

  if (error) return NextResponse.json({ error: "fetch_error" }, { status: 500 });
  if (!data) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const result = data as unknown as RpcResult;
  return NextResponse.json({
    ...result,
    total_spent: result.total_spent / 100,
    service_history: result.service_history.map(entry => ({
      ...entry,
      price: entry.price / 100,
    })),
  });
}
```

### Hook: `features/customers/hooks/use-customer-detail.ts`

```typescript
import { useQuery } from "@tanstack/react-query";
import { CustomerDetailResponse } from "../types";

export function useCustomerDetail(id: string) {
  return useQuery({
    queryKey: ["customer", id],
    queryFn: async () => {
      const res = await fetch(`/api/customers/${id}`);
      if (res.status === 404) throw new Error("not_found");
      if (!res.ok) throw new Error("fetch_error");
      return res.json() as Promise<CustomerDetailResponse>;
    },
    staleTime: 30_000,
    enabled: !!id,
  });
}
```

### Página: `app/(dashboard)/clientes/[id]/page.tsx`

```typescript
import { CustomerDetail } from "@/features/customers";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CustomerDetail customerId={id} />;
}
```

### Link na listagem: `features/customers/components/customers-list.tsx`

```typescript
// Substituir span do nome por Link:
import Link from "next/link";
// ...
<Link href={`/clientes/${customer.id}`} className="font-medium hover:underline">
  {customer.name}
</Link>
```
