# Comissão + Menu + Unidade + Editar Serviço — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Invert commission model (employee base % + service plus), move Caixa to Financeiro menu, hide unit switcher placeholder, add service edit via context menu.

**Architecture:** 4 independent changes. Group A (menu, unit, edit-service) have no dependencies and can run in parallel. Group B (commission) is sequential: migration → backend types → backend API → UI forms.

**Tech Stack:** Next.js 16 App Router, Supabase Postgres + RPCs, shadcn/ui + react-hook-form + zod, TanStack Query, TypeScript 5 strict, tsx for tests.

---

### Task 1: Database Migration

**Files:**
- Create: `supabase/migrations/20260523120000_employee_commission_and_service_plus.sql`

- [ ] **Step 1: Create migration file**

```sql
-- supabase/migrations/20260523120000_employee_commission_and_service_plus.sql

-- 1. Add commission_rate to employees
ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS commission_rate numeric(5,2) NOT NULL DEFAULT 0;

ALTER TABLE public.employees
  ADD CONSTRAINT employees_commission_rate_check
  CHECK (commission_rate >= 0 AND commission_rate <= 100);

-- 2. Rename services.commission_rate → commission_plus
ALTER TABLE public.services
  RENAME COLUMN commission_rate TO commission_plus;

ALTER TABLE public.services
  ADD CONSTRAINT services_commission_plus_check
  CHECK (commission_plus >= 0 AND commission_plus <= 100);

-- 3. Update get_services_list RPC to return commission_plus
CREATE OR REPLACE FUNCTION public.get_services_list(
  p_salon_id uuid,
  p_category_id integer,
  p_search text,
  p_limit integer,
  p_offset integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_search text := CASE
    WHEN p_search IS NULL OR btrim(p_search) = '' THEN NULL
    ELSE '%' || btrim(p_search) || '%'
  END;
  v_total bigint;
  v_rows jsonb;
BEGIN
  SELECT COUNT(*)
    INTO v_total
    FROM public.services s
    LEFT JOIN public.categories c
      ON c.id = s.category_id
     AND c.deleted_at IS NULL
   WHERE s.salon_id = p_salon_id
     AND s.deleted_at IS NULL
     AND (p_category_id IS NULL OR c.id = p_category_id)
     AND (
       v_search IS NULL
       OR s.name ILIKE v_search
       OR COALESCE(s.description, '') ILIKE v_search
     );

  SELECT jsonb_agg(row_data ORDER BY created_at_sort DESC)
    INTO v_rows
    FROM (
      SELECT
        s.created_at AS created_at_sort,
        jsonb_build_object(
          'id', s.public_id,
          'name', s.name,
          'description', s.description,
          'price', ROUND((s.price::numeric / 100), 2),
          'duration_minutes', s.duration_minutes,
          'commission_plus', s.commission_plus,
          'category', CASE
            WHEN c.id IS NULL THEN NULL
            ELSE jsonb_build_object(
              'id', c.id,
              'name', c.name
            )
          END,
          'active', s.active,
          'created_at', to_char(
            s.created_at AT TIME ZONE 'UTC',
            'YYYY-MM-DD"T"HH24:MI:SS"Z"'
          )
        ) AS row_data
      FROM public.services s
      LEFT JOIN public.categories c
        ON c.id = s.category_id
       AND c.deleted_at IS NULL
      WHERE s.salon_id = p_salon_id
        AND s.deleted_at IS NULL
        AND (p_category_id IS NULL OR c.id = p_category_id)
        AND (
          v_search IS NULL
          OR s.name ILIKE v_search
          OR COALESCE(s.description, '') ILIKE v_search
        )
      ORDER BY s.created_at DESC
      LIMIT p_limit
      OFFSET p_offset
    ) src;

  RETURN jsonb_build_object(
    'services', COALESCE(v_rows, '[]'::jsonb),
    'total_count', v_total
  );
END;
$$;

-- 4. Update close_cashier_ticket: JOIN employees, use sum of rates
-- (latest version from 20260501000100)
CREATE OR REPLACE FUNCTION public.close_cashier_ticket(
  p_ticket_id uuid,
  p_user_id uuid,
  p_salon_id uuid,
  p_payments jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ticket_id bigint;
  v_customer_id bigint;
  v_sum integer := 0;
  v_total_amount integer := 0;
  v_session_id uuid;
  v_primary_method text;
  v_payments_json jsonb;
  v_response jsonb;
  v_closed_at timestamptz;
  v_items_count integer;
  rec record;
BEGIN
  SELECT cti.public_id, COALESCE(cti.customer_id, 0)::bigint
  INTO v_ticket_id, v_customer_id
  FROM public.cashier_tickets cti
  WHERE cti.id = p_ticket_id
    AND cti.salon_id = p_salon_id
    AND cti.deleted_at IS NULL;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  FOR rec IN
    SELECT COALESCE(SUM(cti.price), 0)::integer AS total
    FROM public.cashier_ticket_items cti
    WHERE cti.cashier_ticket_id = p_ticket_id
      AND cti.salon_id = p_salon_id
      AND cti.deleted_at IS NULL
  LOOP
    v_total_amount := rec.total;
  END LOOP;

  FOR rec IN
    SELECT SUM((p.payment->>'amount')::integer)::integer AS total
    FROM jsonb_array_elements(p_payments) AS p(payment)
  LOOP
    v_sum := rec.total;
  END LOOP;

  IF v_sum <> v_total_amount THEN
    RETURN jsonb_build_object(
      'status', 'amount_mismatch',
      'expected', v_total_amount,
      'got', v_sum
    );
  END IF;

  SELECT id INTO v_session_id
  FROM public.cashier_day_sessions
  WHERE salon_id = p_salon_id
    AND business_date = CURRENT_DATE
    AND closed_at IS NULL
  LIMIT 1;

  SELECT p.payment->>'method'
  INTO v_primary_method
  FROM jsonb_array_elements(p_payments) WITH ORDINALITY AS p(payment, ord)
  ORDER BY (p.payment->>'amount')::integer DESC, p.ord ASC
  LIMIT 1;

  UPDATE public.cashier_tickets
  SET is_paid                = true,
      status                 = 'finalizada',
      close_time             = now(),
      payment_method         = COALESCE(v_primary_method, payment_method),
      cashier_day_session_id = v_session_id
  WHERE id = p_ticket_id
  RETURNING close_time
  INTO v_closed_at;

  INSERT INTO public.employee_commissions (
    salon_id,
    employee_id,
    cashier_ticket_id,
    cashier_ticket_item_id,
    amount,
    commission_rate_snapshot
  )
  SELECT
    cti.salon_id,
    COALESCE(cti.executor_employee_id, cti.employee_id),
    p_ticket_id,
    cti.id,
    ROUND((COALESCE(cti.price, 0)::numeric * (COALESCE(e.commission_rate, 0) + COALESCE(s.commission_plus, 0)) / 100.0))::integer,
    (COALESCE(e.commission_rate, 0) + COALESCE(s.commission_plus, 0))::numeric(5,2)
  FROM public.cashier_ticket_items cti
  LEFT JOIN public.services s ON s.id = cti.service_id
  LEFT JOIN public.employees e ON e.id = COALESCE(cti.executor_employee_id, cti.employee_id)
  WHERE cti.cashier_ticket_id = p_ticket_id
    AND cti.salon_id = p_salon_id
    AND cti.deleted_at IS NULL
    AND COALESCE(cti.executor_employee_id, cti.employee_id) IS NOT NULL;

  INSERT INTO public.payment_records (
    salon_id,
    cashier_ticket_id,
    payment_method,
    amount,
    paid_at,
    recorded_by
  )
  SELECT
    p_salon_id,
    p_ticket_id,
    p.payment->>'method',
    (p.payment->>'amount')::integer,
    now(),
    p_user_id
  FROM jsonb_array_elements(p_payments) AS p(payment);

  INSERT INTO public.financial_audit_log (
    salon_id,
    user_id,
    action,
    entity_type,
    entity_id,
    amount_before,
    amount_after
  )
  VALUES (
    p_salon_id,
    p_user_id,
    'cashier_ticket.close',
    'cashier_ticket',
    p_ticket_id,
    0,
    v_total_amount
  );

  SELECT COUNT(*)
  INTO v_items_count
  FROM public.cashier_ticket_items cti
  WHERE cti.cashier_ticket_id = p_ticket_id
    AND cti.deleted_at IS NULL;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'method', p.payment->>'method',
        'amount', ((p.payment->>'amount')::numeric / 100.0)
      ) ORDER BY p.ord
    ),
    '[]'::jsonb
  )
  INTO v_payments_json
  FROM jsonb_array_elements(p_payments) WITH ORDINALITY AS p(payment, ord);

  v_response := jsonb_build_object(
    'id', v_ticket_id,
    'customer_id', v_customer_id,
    'total_amount', (v_total_amount::numeric / 100.0),
    'payments', v_payments_json,
    'is_paid', true,
    'closed_at', to_char(v_closed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'receipt', jsonb_build_object(
      'number', v_ticket_id,
      'total', (v_total_amount::numeric / 100.0),
      'items', v_items_count,
      'timestamp', to_char(v_closed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'payments', v_payments_json
    )
  );

  RETURN jsonb_build_object('status', 'ok', 'data', v_response);
END;
$$;

-- 5. Update register_cashier_payment: JOIN employees, use sum of rates
-- (from migration 050)
CREATE OR REPLACE FUNCTION public.register_cashier_payment(
  p_ticket_id uuid,
  p_salon_id uuid,
  p_payment_method text,
  p_amount integer,
  p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ticket_id bigint;
  v_total_amount integer := 0;
  v_total_paid_before integer := 0;
  v_total_paid_after integer := 0;
  v_payment_public_id integer;
  v_payment_paid_at timestamptz;
  v_closed_at timestamptz;
  rec record;
BEGIN
  SELECT cti.public_id
  INTO v_ticket_id
  FROM public.cashier_tickets cti
  WHERE cti.id = p_ticket_id
    AND cti.salon_id = p_salon_id
    AND cti.is_paid = false
    AND cti.deleted_at IS NULL;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  FOR rec IN
    SELECT COALESCE(SUM(cti.price), 0)::integer AS total
    FROM public.cashier_ticket_items cti
    WHERE cti.cashier_ticket_id = p_ticket_id
      AND cti.salon_id = p_salon_id
      AND cti.deleted_at IS NULL
  LOOP
    v_total_amount := rec.total;
  END LOOP;

  SELECT COALESCE(SUM(pr.amount), 0)
  INTO v_total_paid_before
  FROM public.payment_records pr
  WHERE pr.cashier_ticket_id = p_ticket_id;

  IF (v_total_paid_before + p_amount) > v_total_amount THEN
    RETURN jsonb_build_object('status', 'overpayment');
  END IF;

  INSERT INTO public.payment_records (
    salon_id,
    cashier_ticket_id,
    payment_method,
    amount,
    paid_at,
    recorded_by
  )
  VALUES (
    p_salon_id,
    p_ticket_id,
    p_payment_method,
    p_amount,
    now(),
    p_user_id
  )
  RETURNING public_id, paid_at
  INTO v_payment_public_id, v_payment_paid_at;

  SELECT COALESCE(SUM(pr.amount), 0)
  INTO v_total_paid_after
  FROM public.payment_records pr
  WHERE pr.cashier_ticket_id = p_ticket_id;

  IF v_total_paid_after >= v_total_amount THEN
    UPDATE public.cashier_tickets
    SET is_paid = true,
        status = 'finalizada',
        close_time = now(),
        payment_method = p_payment_method
    WHERE id = p_ticket_id
      AND is_paid = false
    RETURNING close_time
    INTO v_closed_at;

    INSERT INTO public.employee_commissions (
      salon_id,
      employee_id,
      cashier_ticket_id,
      cashier_ticket_item_id,
      amount,
      commission_rate_snapshot
    )
    SELECT
      cti.salon_id,
      COALESCE(cti.executor_employee_id, cti.employee_id),
      p_ticket_id,
      cti.id,
      ROUND((COALESCE(cti.price, 0)::numeric * (COALESCE(e.commission_rate, 0) + COALESCE(s.commission_plus, 0)) / 100.0))::integer,
      (COALESCE(e.commission_rate, 0) + COALESCE(s.commission_plus, 0))::numeric(5,2)
    FROM public.cashier_ticket_items cti
    LEFT JOIN public.services s ON s.id = cti.service_id
    LEFT JOIN public.employees e ON e.id = COALESCE(cti.executor_employee_id, cti.employee_id)
    WHERE cti.cashier_ticket_id = p_ticket_id
      AND cti.salon_id = p_salon_id
      AND cti.deleted_at IS NULL
      AND COALESCE(cti.executor_employee_id, cti.employee_id) IS NOT NULL;

    INSERT INTO public.financial_audit_log (
      salon_id,
      user_id,
      action,
      entity_type,
      entity_id,
      amount_before,
      amount_after
    )
    VALUES (
      p_salon_id,
      p_user_id,
      'cashier_ticket.close',
      'cashier_ticket',
      p_ticket_id,
      0,
      v_total_amount
    );
  END IF;

  RETURN jsonb_build_object(
    'status', 'ok',
    'payment', jsonb_build_object(
      'id', v_payment_public_id,
      'amount', (p_amount::numeric / 100.0),
      'method', p_payment_method,
      'paid_at', to_char(v_payment_paid_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'ticket_total_paid', (v_total_paid_after::numeric / 100.0)
    ),
    'ticket_closed', v_total_paid_after >= v_total_amount
  );
END;
$$;

REVOKE ALL ON FUNCTION public.close_cashier_ticket(uuid, uuid, uuid, jsonb) FROM public;
REVOKE ALL ON FUNCTION public.close_cashier_ticket(uuid, uuid, uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.close_cashier_ticket(uuid, uuid, uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.close_cashier_ticket(uuid, uuid, uuid, jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.register_cashier_payment(uuid, uuid, text, integer, uuid) FROM public;
REVOKE ALL ON FUNCTION public.register_cashier_payment(uuid, uuid, text, integer, uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.register_cashier_payment(uuid, uuid, text, integer, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.register_cashier_payment(uuid, uuid, text, integer, uuid) TO service_role;
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/20260523120000_employee_commission_and_service_plus.sql
git commit -m "feat(db): add employee commission_rate, rename service commission to plus, update RPCs"
```

---

### Task 2: Backend Types — Services

**Files:**
- Modify: `features/catalog/services/types.ts:8`
- Modify: `features/services/types.ts:33,59,70,78,86`

- [ ] **Step 1: Update catalog types**

In `features/catalog/services/types.ts`, change line 8:
```ts
// before
  commission_rate: number;
// after
  commission_plus: number;
```

- [ ] **Step 2: Update services types**

In `features/services/types.ts`, change all occurrences:

Line 33:
```ts
// before
  commission_rate: number;
// after
  commission_plus: number;
```

Line 59:
```ts
// before
  commission_rate: number;
// after
  commission_plus: number;
```

Line 70:
```ts
// before
  commission_rate: number;
// after
  commission_plus: number;
```

Line 78:
```ts
// before
  commission_rate?: number;
// after
  commission_plus?: number;
```

Line 86:
```ts
// before
  commission_rate: number;
// after
  commission_plus: number;
```

- [ ] **Step 3: Run typecheck**

```bash
npx tsc --noEmit
```

Expected: Type errors in API routes and UI components referencing `commission_rate`. This is expected — those will be fixed in subsequent tasks.

- [ ] **Step 4: Commit**

```bash
git add features/catalog/services/types.ts features/services/types.ts
git commit -m "refactor(types): rename commission_rate to commission_plus on services"
```

---

### Task 3: Backend Types — Employees

**Files:**
- Modify: `features/employees/types.ts`

- [ ] **Step 1: Add commission_rate to all employee interfaces**

In `features/employees/types.ts`:

```ts
export interface Employee {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  role?: "admin" | "professional" | "receptionist";
  is_active?: boolean;
  invite_pending?: boolean;
  total_services: number;
  total_commissions: number;
  commission_rate: number;  // NEW
  created_at: string;
}

export interface CreateEmployeePayload {
  name: string;
  email?: string;
  phone?: string;
  user_id?: number;
  commission_rate: number;  // NEW
}

export interface UpdateEmployeePayload {
  name?: string;
  email?: string;
  phone?: string;
  commission_rate?: number;  // NEW
}

export interface EmployeeDetail {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  user_id: number | null;
  total_services: number;
  total_commissions: number;
  commission_rate: number;  // NEW
  created_at: string;
}
```

- [ ] **Step 2: Commit**

```bash
git add features/employees/types.ts
git commit -m "feat(types): add commission_rate to employee interfaces"
```

---

### Task 4: Backend API — Services Routes

**Files:**
- Modify: `app/api/services/route.ts`
- Modify: `app/api/services/[id]/route.ts`

- [ ] **Step 1: Update POST schema and insert**

In `app/api/services/route.ts`, find the `CreateServiceSchema` (around line 18-30). Change `commission_rate` to `commission_plus`:

```ts
const CreateServiceSchema = z.object({
  name: z.string().min(3).max(255).transform((v) => v.trim()),
  description: z.string().max(500).transform((v) => v.trim()).optional().nullable(),
  price: z.number().min(0.01),
  duration_minutes: z.number().int().min(1),
  commission_plus: z.number().min(0).max(100),  // was commission_rate
  category_id: z.number().int().min(1).optional(),
  active: z.boolean().optional().default(true),
});
```

In the insert call (around line 176-186), change `commission_rate` to `commission_plus`:
```ts
const { data: createdService, error: insertError } = await adminClient
  .from("services")
  .insert({
    salon_id: profile.salon_id,
    name: payload.name,
    description: payload.description ?? null,
    price: Math.round(payload.price * 100),
    duration_minutes: payload.duration_minutes,
    commission_plus: payload.commission_plus,  // was commission_rate
    category_id: payload.category_id ?? null,
    active: payload.active,
  })
  .select("public_id, name, description, price, duration_minutes, commission_plus, category_id, active, created_at")
  .maybeSingle();
```

- [ ] **Step 2: Update PUT schema and update**

In `app/api/services/[id]/route.ts`, find the `UpdateServiceSchema`:
```ts
const UpdateServiceSchema = z.object({
  price: z.number().min(0.01).optional(),
  commission_plus: z.number().min(0).max(100).optional(),  // was commission_rate
  active: z.boolean().optional(),
});
```

In the update call, change `commission_rate` to `commission_plus`:
```ts
if (payload.commission_plus !== undefined) {
  updateData.commission_plus = payload.commission_plus;
}
```

In the `.select()`:
```ts
.select("public_id, name, price, commission_plus, active, updated_at")
```

- [ ] **Step 3: Run typecheck**

```bash
npx tsc --noEmit
```

Expected: No errors in these files. UI errors remain for now.

- [ ] **Step 4: Commit**

```bash
git add app/api/services/route.ts app/api/services/[id]/route.ts
git commit -m "refactor(api): rename commission_rate to commission_plus in services routes"
```

---

### Task 5: Backend API — Employees Routes

**Files:**
- Modify: `app/api/employees/route.ts`
- Modify: `app/api/employees/[id]/route.ts`

- [ ] **Step 1: Update POST employee route**

In `app/api/employees/route.ts`:

Add `commission_rate` to `CreateEmployeeSchema`:
```ts
const CreateEmployeeSchema = z.object({
  name: z.string().min(3, "nome deve ter ao menos 3 caracteres").max(255)
    .transform((value) => value.trim()),
  email: z.string().email("e-mail inválido").optional(),
  phone: z.string()
    .regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "telefone inválido")
    .optional(),
  user_id: z.number().int().min(1).optional(),
  commission_rate: z.number().min(0).max(100).default(0),
});
```

Add `commission_rate` to the `.insert()` call:
```ts
.insert({
  salon_id: profile.salon_id,
  name: payload.name,
  email: payload.email ?? null,
  phone: payload.phone ?? null,
  user_id: resolvedUserId,
  commission_rate: payload.commission_rate,
})
.select("public_id, name, email, phone, commission_rate, created_at")
```

Update response type:
```ts
type CreatedEmployeeRow = {
  public_id: number;
  name: string;
  email: string | null;
  phone: string | null;
  commission_rate: number;
  created_at: string;
};
```

And the response mapping:
```ts
const response: CreatedEmployee = {
  id: Number(createdEmployee.public_id),
  name: createdEmployee.name,
  email: createdEmployee.email ?? null,
  phone: createdEmployee.phone ?? null,
  commission_rate: createdEmployee.commission_rate,
  created_at: createdEmployee.created_at,
};
```

- [ ] **Step 2: Update GET employees list**

Add `commission_rate` to the `RawEmployee` type:
```ts
type RawEmployee = {
  id: number | null;
  name: string;
  email: string | null;
  phone: string | null;
  total_services: number;
  total_commissions: number;
  commission_rate: number;
  created_at: string;
};
```

Add `commission_rate` to employee mapping (around line 297-318):
```ts
const allEmployees: Employee[] = (users ?? [])
  .map((row) => {
    // ... existing code ...
    return {
      // ... existing fields ...
      commission_rate: Number(stats?.commission_rate ?? 0),
      // ...
    };
  })
```

- [ ] **Step 3: Update PUT employee route**

In `app/api/employees/[id]/route.ts`:

Add `commission_rate` to `UpdateEmployeeSchema`:
```ts
const UpdateEmployeeSchema = z.object({
  name: z.string().min(3, "nome deve ter ao menos 3 caracteres").max(255)
    .transform((value) => value.trim()).optional(),
  email: z.string().email("e-mail inválido").optional(),
  phone: z.string()
    .regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "telefone inválido")
    .optional(),
  commission_rate: z.number().min(0).max(100).optional(),
}).refine(
  (payload) =>
    payload.name !== undefined || payload.email !== undefined ||
    payload.phone !== undefined || payload.commission_rate !== undefined,
  { message: "informe ao menos um campo para atualizar" }
);
```

Add `commission_rate` to the `updateData` block:
```ts
const updateData: Record<string, unknown> = {};
if (payload.name !== undefined) { updateData.name = payload.name; }
if (payload.email !== undefined) { updateData.email = payload.email; }
if (payload.phone !== undefined) { updateData.phone = payload.phone; }
if (payload.commission_rate !== undefined) { updateData.commission_rate = payload.commission_rate; }
```

Update response types:
```ts
type UpdatedEmployeeRow = {
  public_id: number;
  name: string;
  email: string | null;
  phone: string | null;
  commission_rate: number;
  updated_at: string;
};

type RawEmployeeDetailRow = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  user_id: number | null;
  total_services: number;
  total_commissions: number;
  commission_rate: number;
  created_at: string;
};
```

Update GET detail response:
```ts
const response: EmployeeDetail = {
  // ... existing fields ...
  commission_rate: Number(row.commission_rate),
};
```

- [ ] **Step 4: Verify no new type errors**

```bash
npx tsc --noEmit 2>&1 | head -30
```

Fix any type errors in employee-related files only.

- [ ] **Step 5: Commit**

```bash
git add app/api/employees/route.ts app/api/employees/[id]/route.ts
git commit -m "feat(api): add commission_rate to employee routes"
```

---

### Task 6: Menu — Move Caixa to Financeiro

**Files:**
- Modify: `components/lumy/dashboard-shell.tsx:41-48,61-68`

- [ ] **Step 1: Move Caixa from Operação to Financeiro**

In `components/lumy/dashboard-shell.tsx`:

Remove line 45 from `navItems`:
```tsx
const navItems = [
  { href: "/dashboard", label: "Visão geral", icon: ClipboardList },
  { href: "/agenda", label: "Agenda", icon: Calendar },
  { href: "/comandas", label: "Comandas", icon: ClipboardList },
  // REMOVED: { href: "/caixa", label: "Caixa", icon: Wallet },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/funcionarios", label: "Colaboradores", icon: User },
];
```

Add to `financeNavItems` after Vendas (line 62):
```tsx
const financeNavItems = [
  { href: "/vendas",        label: "Vendas",        icon: ShoppingBag    },
  { href: "/caixa",         label: "Caixa",         icon: Wallet         },
  { href: "/pagamento",     label: "Pagamento",     icon: CreditCard     },
  { href: "/pagamentos",    label: "Pagamentos",    icon: CreditCard     },
  { href: "/fluxo-caixa",   label: "Fluxo de Caixa", icon: ArrowLeftRight },
  { href: "/despesas",      label: "Despesas",      icon: TrendingDown   },
  { href: "/vales",         label: "Vales",         icon: Wallet         },
];
```

Also remove `ChevronDown` from the imports if it was only used by the unit switcher (check step 2).

- [ ] **Step 2: Commit**

```bash
git add components/lumy/dashboard-shell.tsx
git commit -m "refactor(menu): move Caixa from Operação to Financeiro section"
```

---

### Task 7: Hide Unit Switcher

**Files:**
- Modify: `components/lumy/dashboard-shell.tsx:243-249`

- [ ] **Step 1: Remove unit switcher button**

In `components/lumy/dashboard-shell.tsx`, remove lines 243-249:
```tsx
// REMOVE THIS BLOCK:
            <button
              type="button"
              className="hidden items-center gap-2 rounded-full border border-border px-3 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted sm:inline-flex"
            >
              Trocar unidade
              <ChevronDown className="size-3.5" />
            </button>
```

Also remove `ChevronDown` from the lucide-react import on line 10 since it was only used by this button:
```tsx
// before (line 10)
  ChevronDown,
// remove this line
```

- [ ] **Step 2: Commit**

```bash
git add components/lumy/dashboard-shell.tsx
git commit -m "refactor(ui): hide unit switcher placeholder"
```

---

### Task 8: Edit Service via Context Menu

**Files:**
- Modify: `features/catalog/services/components/services-page.tsx`
- Create: `features/catalog/services/components/edit-service-modal.tsx`

- [ ] **Step 1: Create EditServiceModal component**

Create `features/catalog/services/components/edit-service-modal.tsx`:

```tsx
// features/catalog/services/components/edit-service-modal.tsx
"use client";

import { useState } from "react";
import { X } from "lucide-react";

import { useCategories } from "../../categories/hooks/use-categories";
import { useUpdateService } from "../../../services/hooks/use-update-service";
import type { ServiceItem } from "../types";

interface EditServiceModalProps {
  service: ServiceItem;
  onClose: () => void;
}

export function EditServiceModal({ service, onClose }: EditServiceModalProps) {
  const [name, setName] = useState(service.name);
  const [description, setDescription] = useState(service.description ?? "");
  const [price, setPrice] = useState(String(service.price));
  const [duration, setDuration] = useState(String(service.duration_minutes));
  const [commissionPlus, setCommissionPlus] = useState(String(service.commission_plus));
  const [categoryId, setCategoryId] = useState(String(service.category?.id ?? ""));
  const [active, setActive] = useState(service.active);

  const { data: categoriesData } = useCategories();
  const updateService = useUpdateService();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !price || !duration) return;

    const payload: Record<string, unknown> = {};

    const priceValue = Number(price.replace(",", "."));
    if (priceValue !== service.price) payload.price = priceValue;

    const durationValue = Number(duration);
    if (durationValue !== service.duration_minutes) payload.duration_minutes = durationValue;

    const commissionValue = Number(commissionPlus.replace(",", "."));
    if (commissionValue !== service.commission_plus) payload.commission_plus = commissionValue;

    if (active !== service.active) payload.active = active;

    if (Object.keys(payload).length === 0) {
      onClose();
      return;
    }

    updateService.mutate(
      { id: service.id, payload: payload as never },
      { onSuccess: () => onClose() }
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Editar Serviço</h2>
            <p className="text-sm text-muted-foreground">Altere os dados do serviço.</p>
          </div>
          <button type="button" onClick={onClose} className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted">
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">Nome</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">Descrição</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descrição opcional"
              rows={2}
              className="min-h-[60px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm resize-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium">Preço (R$)</label>
              <input
                type="number"
                min={0.01}
                step={0.01}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Duração (min)</label>
              <input
                type="number"
                min={1}
                step={1}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium">Plus de comissão (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                step={0.01}
                value={commissionPlus}
                onChange={(e) => setCommissionPlus(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">Categoria</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="">Sem categoria</option>
                {(categoriesData?.categories ?? []).map((cat) => (
                  <option key={cat.id} value={cat.id}>{cat.name}</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm pt-6">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
                className="size-4 rounded border-border"
              />
              Serviço ativo
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={updateService.isPending || !name.trim() || !price || !duration}
              className="min-h-[44px] rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {updateService.isPending ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Wire onEdit in services-page.tsx**

In `features/catalog/services/components/services-page.tsx`:

Add import at top:
```tsx
import { EditServiceModal } from "./edit-service-modal";
```

Add state at top of `ServicesPage`:
```tsx
const [editingService, setEditingService] = useState<ServiceItem | null>(null);
```

Pass `onEdit` to both `ServiceCard` and `ServiceListItem`. Update function signatures:

```tsx
function ServiceCard({ service, onToggle, onDelete, onEdit }: {
  service: ServiceItem;
  onToggle: () => void;
  onDelete: () => void;
  onEdit: () => void;
}) {
  // ...
  <ActionMenu isActive={service.active} onToggleStatus={onToggle} onDelete={onDelete} onEdit={onEdit} />
}

function ServiceListItem({ service, onToggle, onDelete, onEdit }: {
  service: ServiceItem;
  onToggle: () => void;
  onDelete: () => void;
  onEdit: () => void;
}) {
  // ...
  <ActionMenu isActive={service.active} onToggleStatus={onToggle} onDelete={onDelete} onEdit={onEdit} />
}
```

Update the render calls:
```tsx
<ServiceCard key={s.id} service={s} onToggle={() => handleToggle(s)} onDelete={() => handleDelete(s)} onEdit={() => setEditingService(s)} />
// ...
<ServiceListItem key={s.id} service={s} onToggle={() => handleToggle(s)} onDelete={() => handleDelete(s)} onEdit={() => setEditingService(s)} />
```

Add at end of ServicesPage return (before closing `</div>`):
```tsx
{editingService && (
  <EditServiceModal
    service={editingService}
    onClose={() => setEditingService(null)}
  />
)}
```

- [ ] **Step 3: Run typecheck**

```bash
npx tsc --noEmit 2>&1 | grep -E "services-page|edit-service" || echo "No errors in service edit files"
```

- [ ] **Step 4: Commit**

```bash
git add features/catalog/services/components/services-page.tsx features/catalog/services/components/edit-service-modal.tsx
git commit -m "feat(services): add edit service via context menu"
```

---

### Task 9: UI — Service Forms (Commission Field Rename)

**Files:**
- Modify: `features/catalog/services/components/services-page.tsx` (NewServiceModal)
- Modify: `features/services/components/services-management.tsx`

- [ ] **Step 1: Rename commission field in NewServiceModal**

In `features/catalog/services/components/services-page.tsx`, `NewServiceModal` function:

State variable (line 187):
```tsx
// before
const [commission, setCommission] = useState("");
// after
const [commissionPlus, setCommissionPlus] = useState("");
```

In `handleSubmit` (line 196-216):
```tsx
function handleSubmit(e: React.FormEvent) {
  e.preventDefault();
  if (!name.trim() || !price || !duration) return;

  const priceValue = Number(price.replace(",", "."));
  const durationValue = Number(duration);
  const commissionValue = Number(commissionPlus.replace(",", "."));

  createService.mutate(
    {
      name: name.trim(),
      description: description.trim() || null,
      price: priceValue,
      duration_minutes: durationValue,
      commission_plus: commissionValue, // was commission_rate
      category_id: categoryId ? Number(categoryId) : undefined,
      active,
    },
    { onSuccess: () => onClose() }
  );
}
```

Button disabled check (line 333):
```tsx
disabled={createService.isPending || !name.trim() || !price || !duration}
// remove !commission requirement — commission is optional now (plus)
```

Field JSX (lines 282-295):
```tsx
<div>
  <label className="mb-1 block text-sm font-medium">Plus de comissão (%)</label>
  <input
    type="number"
    min={0}
    max={100}
    step={0.01}
    value={commissionPlus}
    onChange={(e) => setCommissionPlus(e.target.value)}
    placeholder="0"
    className="min-h-[44px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
  />
  <p className="mt-1 text-xs text-muted-foreground">Percentual extra somado à comissão base do colaborador.</p>
</div>
```

Remove `required` from the service commission field — it's optional now (it was `required` on line 293).

- [ ] **Step 2: Rename commission field in services-management.tsx**

In `features/services/components/services-management.tsx`:

Find the state variable for commission and change label:

Lines 417-430:
```tsx
<div className="space-y-1.5">
  <Label htmlFor="service-commission">Plus de comissão (%)</Label>
  <Input
    id="service-commission"
    type="number"
    min={0}
    max={100}
    step={0.01}
    inputMode="decimal"
    placeholder="0"
    value={serviceCommission}
    onChange={(event) => setServiceCommission(event.target.value)}
  />
  <p className="text-xs text-muted-foreground">Percentual extra somado à comissão base do colaborador.</p>
</div>
```

Make sure the submit function uses `commission_plus` instead of `commission_rate`.

- [ ] **Step 3: Run typecheck**

```bash
npx tsc --noEmit 2>&1 | grep -E "commission_rate" || echo "No references to old commission_rate"
```

- [ ] **Step 4: Commit**

```bash
git add features/catalog/services/components/services-page.tsx features/services/components/services-management.tsx
git commit -m "refactor(ui): rename commission field to plus in service forms"
```

---

### Task 10: UI — Employee Forms (Commission Field)

**Files:**
- Modify: `features/employees/components/new-employee-dialog.tsx`
- Modify: `features/employees/components/edit-employee-dialog.tsx`
- Modify: `features/employees/components/employee-details-content.tsx`

- [ ] **Step 1: Add commission_rate to new-employee-dialog.tsx**

Schema (after line 31):
```tsx
const schema = z.object({
  name: z.string().min(3, "Nome deve ter ao menos 3 caracteres").max(255),
  email: z.string().email("E-mail inválido").optional().or(z.literal("")),
  phone: z
    .string()
    .regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "Telefone inválido")
    .optional()
    .or(z.literal("")),
  user_id: z.number().int("ID do Usuário deve ser inteiro").min(1, "ID do Usuário inválido").optional(),
  commission_rate: z.coerce.number().min(0).max(100).default(0),
});
```

Default values (line 67-72):
```tsx
defaultValues: {
  name: "",
  email: "",
  phone: "",
  user_id: undefined,
  commission_rate: 0,
},
```

`onSubmit` (line 75-95):
```tsx
function onSubmit(values: FormValues) {
  mutate(
    {
      name: values.name.trim(),
      email: values.email || undefined,
      phone: values.phone || undefined,
      user_id: values.user_id,
      commission_rate: values.commission_rate,
    },
    // ... rest unchanged
  );
}
```

Add JSX field before the error display (before line 160), after the user_id field:
```tsx
<div className="flex flex-col gap-1.5">
  <Label htmlFor="employee-commission">Comissão padrão (%)</Label>
  <Input
    id="employee-commission"
    type="number"
    inputMode="decimal"
    min={0}
    max={100}
    step={0.01}
    placeholder="0"
    {...register("commission_rate", { valueAsNumber: true })}
  />
  {errors.commission_rate && <p className="text-xs text-destructive">{errors.commission_rate.message}</p>}
  <p className="text-xs text-muted-foreground">Percentual aplicado a todos os serviços executados pelo colaborador.</p>
</div>
```

- [ ] **Step 2: Add commission_rate to edit-employee-dialog.tsx**

Schema (line 25-33):
```tsx
const schema = z.object({
  name: z.string().trim().min(3, "Nome deve ter ao menos 3 caracteres").max(255),
  email: z.string().email("E-mail inválido").optional().or(z.literal("")),
  phone: z
    .string()
    .regex(/^\(?[1-9]{2}\)?\s?[2-9]\d{3,4}-?\d{4}$/, "Telefone inválido")
    .optional()
    .or(z.literal("")),
  commission_rate: z.coerce.number().min(0).max(100),
});
```

Props (line 37-45):
```tsx
type EditEmployeeDialogProps = {
  employee: {
    id: number;
    name: string;
    email: string | null;
    phone: string | null;
    commission_rate: number;
  };
  trigger?: ReactNode;
};
```

`getDefaultValues` (line 47-53):
```tsx
function getDefaultValues(employee: EditEmployeeDialogProps["employee"]): FormValues {
  return {
    name: employee.name,
    email: employee.email ?? "",
    phone: employee.phone ?? "",
    commission_rate: employee.commission_rate ?? 0,
  };
}
```

`onSubmit` (after line 111, inside the function):
```tsx
if (dirtyFields.commission_rate) {
  payload.commission_rate = values.commission_rate;
}
```

Add JSX field after phone field (after line 188, before errors.root):
```tsx
<div className="flex flex-col gap-1.5">
  <Label htmlFor={`edit-employee-commission-${employee.id}`}>Comissão padrão (%)</Label>
  <Input
    id={`edit-employee-commission-${employee.id}`}
    type="number"
    inputMode="decimal"
    min={0}
    max={100}
    step={0.01}
    {...register("commission_rate", { valueAsNumber: true })}
  />
  {errors.commission_rate && <p className="text-xs text-destructive">{errors.commission_rate.message}</p>}
  <p className="text-xs text-muted-foreground">Percentual aplicado a todos os serviços executados pelo colaborador.</p>
</div>
```

- [ ] **Step 3: Add commission_rate to employee-details-content.tsx**

`EmployeeDraft` type (line 23-27):
```tsx
type EmployeeDraft = {
  name: string;
  email: string;
  phone: string;
  commission_rate: number;
};
```

`getInitialDraft` (line 44-50):
```tsx
function getInitialDraft(employee: Employee): EmployeeDraft {
  return {
    name: employee.name,
    email: employee.email ?? "",
    phone: employee.phone ?? "",
    commission_rate: employee.commission_rate ?? 0,
  };
}
```

In view mode, add a commission card after the existing stats (after line 183):
```tsx
<div className="rounded-xl border border-border/60 p-3">
  <p className="text-xs text-muted-foreground">Comissão padrão</p>
  <p className="text-base font-semibold tabular-nums">{employee.commission_rate}%</p>
</div>
```

In edit mode, add commission field after phone input (after line 214):
```tsx
<div className="space-y-1.5">
  <Label htmlFor={`employee-edit-commission-${employee.id}`}>Comissão padrão (%)</Label>
  <Input
    id={`employee-edit-commission-${employee.id}`}
    type="number"
    min={0}
    max={100}
    step={0.01}
    inputMode="decimal"
    value={draft.commission_rate}
    onChange={(event) => setField("commission_rate", Number(event.target.value))}
  />
</div>
```

In `save()` function, add commission to payload (after line 127):
```tsx
if (draft.commission_rate !== initialDraft.commission_rate) payload.commission_rate = draft.commission_rate;
```

- [ ] **Step 4: Run typecheck**

```bash
npx tsc --noEmit 2>&1 | grep -E "employee|Employee" | head -20
```

Fix any remaining type errors.

- [ ] **Step 5: Commit**

```bash
git add features/employees/components/new-employee-dialog.tsx features/employees/components/edit-employee-dialog.tsx features/employees/components/employee-details-content.tsx
git commit -m "feat(ui): add commission_rate field to employee forms and detail"
```

---

### Task 11: Final Type Check and Verification

- [ ] **Step 1: Run full typecheck**

```bash
npx tsc --noEmit
```

Expected: No errors. Fix any remaining issues.

- [ ] **Step 2: Verify all changes**

```bash
git diff --stat origin/staging
```

- [ ] **Step 3: Final commit**

```bash
git add -A
git commit -m "chore: final type check and cleanup"
```
```

---

## Order Summary

```
A1 (Task 6) ──┐
A2 (Task 7) ──┼── Parallel (no deps)
A3 (Task 8) ──┘

B1 (Task 1) ──► B2 (Task 2+3) ──► B3 (Task 4+5) ──► B4 (Task 9+10)

Task 11: Final verification
```
