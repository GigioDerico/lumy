# Pagamento de Funcionarios Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar tela de pagamento de comissoes de colaboradores com selecao de periodo, fechamento com desconto de vales, e efetivacao de pagamento via despesa.

**Architecture:** Criar modulo `features/employee-payments` com hooks TanStack Query, componentes shadcn/ui, e 4 RPCs no Supabase. A rota `/pagamento` e adicionada ao menu Financeiro. Fechamentos sao atomicos via RPC; pagamento cria despesa em `expenses`.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, React 19, TanStack Query, Tailwind CSS, shadcn/ui Dialog/Table/Checkbox, Supabase RPCs, SQL migrations.

---

## Contexto Critico

- Ler antes de implementar:
  - `AGENTS.md`
  - `lumy-design-system/project/RESPONSIVIDADE.md`
  - `docs/superpowers/specs/2026-05-01-pagamento-funcionarios-design.md`
- Valores monetarios na UI sao em reais; no banco sao em centavos.
- A feature `features/pagamentos` (plural, rota `/pagamentos`) e para pagamentos de clientes e NAO deve ser alterada.
- Esta feature usa rota `/pagamento` (singular) para evitar conflito.
- Migrations devem seguir numeracao sequencial a partir de `072`.
- O campo `closure_id` em `employee_commissions` e nullable; quando preenchido, a comissao esta vinculada a um fechamento.
- Responsividade obrigatoria: mobile 320px, tablet 768px, desktop 1024px+.

## File Map

### Banco de dados

- **Create:** `supabase/migrations/072_create_employee_payment_closures.sql`
  - Tabela `employee_payment_closures` + `employee_payment_closure_vales` + RLS + trigger.
- **Create:** `supabase/migrations/073_add_closure_id_to_commissions.sql`
  - Adiciona `closure_id` em `employee_commissions` + indices.
- **Create:** `supabase/migrations/074_add_folha_pagamento_category.sql`
  - Atualiza constraint de categoria em `expenses`.
- **Create:** `supabase/migrations/075_create_pagamento_rpcs.sql`
  - RPCs: `get_unpaid_commissions`, `close_employee_payment`, `get_employee_payment_closures`, `pay_employee_closure`.

### Frontend

- **Create:** `features/employee-payments/types.ts`
- **Create:** `features/employee-payments/index.ts`
- **Create:** `features/employee-payments/hooks/use-unpaid-commissions.ts`
- **Create:** `features/employee-payments/hooks/use-employee-closures.ts`
- **Create:** `features/employee-payments/hooks/use-close-payment.ts`
- **Create:** `features/employee-payments/hooks/use-pay-closure.ts`
- **Create:** `features/employee-payments/hooks/use-employee-open-vales.ts`
- **Create:** `features/employee-payments/components/employee-payments-page.tsx`
- **Create:** `features/employee-payments/components/comissoes-table.tsx`
- **Create:** `features/employee-payments/components/fechar-pagamento-modal.tsx`
- **Create:** `features/employee-payments/components/fazer-pagamento-modal.tsx`
- **Create:** `features/employee-payments/components/closures-list.tsx`
- **Create:** `features/employee-payments/components/kpi-cards.tsx`
- **Create:** `app/(dashboard)/pagamento/page.tsx`
- **Create:** `app/api/employee-payments/commissions/route.ts`
- **Create:** `app/api/employee-payments/close/route.ts`
- **Create:** `app/api/employee-payments/closures/route.ts`
- **Create:** `app/api/employee-payments/pay/route.ts`
- **Modify:** `components/lumy/dashboard-shell.tsx`
  - Adicionar `Pagamento` no menu Financeiro com rota `/pagamento`.

---

## Task 1: Migrations de Schema

**Files:**
- Create: `supabase/migrations/072_create_employee_payment_closures.sql`
- Create: `supabase/migrations/073_add_closure_id_to_commissions.sql`
- Create: `supabase/migrations/074_add_folha_pagamento_category.sql`

- [ ] **Step 1: Criar migration de closures e vales**

Criar `supabase/migrations/072_create_employee_payment_closures.sql`:

```sql
-- 1. Tabela employee_payment_closures
CREATE TABLE IF NOT EXISTS public.employee_payment_closures (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id               uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  employee_id            uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  public_id              integer GENERATED ALWAYS AS IDENTITY,
  period_from            date NOT NULL,
  period_to              date NOT NULL,
  total_commission_cents integer NOT NULL CHECK (total_commission_cents >= 0),
  total_vales_cents      integer NOT NULL DEFAULT 0 CHECK (total_vales_cents >= 0),
  net_amount_cents       integer NOT NULL,
  status                 text NOT NULL CHECK (status IN ('pending', 'paid')),
  expense_id             uuid REFERENCES public.expenses(id) ON DELETE SET NULL,
  created_by             uuid NOT NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS employee_payment_closures_salon_public_id_idx
  ON public.employee_payment_closures (salon_id, public_id);
CREATE INDEX IF NOT EXISTS employee_payment_closures_salon_employee_status_idx
  ON public.employee_payment_closures (salon_id, employee_id, status);

DROP TRIGGER IF EXISTS set_employee_payment_closures_updated_at ON public.employee_payment_closures;
CREATE TRIGGER set_employee_payment_closures_updated_at
  BEFORE UPDATE ON public.employee_payment_closures
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.employee_payment_closures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "employee_payment_closures_select_by_salon" ON public.employee_payment_closures;
CREATE POLICY "employee_payment_closures_select_by_salon"
  ON public.employee_payment_closures FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid() AND p.salon_id = employee_payment_closures.salon_id AND p.is_active = true
  ));

DROP POLICY IF EXISTS "employee_payment_closures_insert_by_salon" ON public.employee_payment_closures;
CREATE POLICY "employee_payment_closures_insert_by_salon"
  ON public.employee_payment_closures FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid() AND p.salon_id = employee_payment_closures.salon_id AND p.is_active = true
  ));

DROP POLICY IF EXISTS "employee_payment_closures_update_by_salon" ON public.employee_payment_closures;
CREATE POLICY "employee_payment_closures_update_by_salon"
  ON public.employee_payment_closures FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid() AND p.salon_id = employee_payment_closures.salon_id AND p.is_active = true
  ));

-- 2. Tabela employee_payment_closure_vales
CREATE TABLE IF NOT EXISTS public.employee_payment_closure_vales (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  closure_id   uuid NOT NULL REFERENCES public.employee_payment_closures(id) ON DELETE CASCADE,
  vale_id      uuid NOT NULL REFERENCES public.employee_advances(id) ON DELETE RESTRICT,
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS employee_payment_closure_vales_closure_idx
  ON public.employee_payment_closure_vales (closure_id);
CREATE INDEX IF NOT EXISTS employee_payment_closure_vales_vale_idx
  ON public.employee_payment_closure_vales (vale_id);

ALTER TABLE public.employee_payment_closure_vales ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "employee_payment_closure_vales_select_by_salon" ON public.employee_payment_closure_vales;
CREATE POLICY "employee_payment_closure_vales_select_by_salon"
  ON public.employee_payment_closure_vales FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.employee_payment_closures c
    JOIN public.profiles p ON p.salon_id = c.salon_id
    WHERE c.id = employee_payment_closure_vales.closure_id
      AND p.user_id = auth.uid() AND p.is_active = true
  ));

DROP POLICY IF EXISTS "employee_payment_closure_vales_insert_by_salon" ON public.employee_payment_closure_vales;
CREATE POLICY "employee_payment_closure_vales_insert_by_salon"
  ON public.employee_payment_closure_vales FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.employee_payment_closures c
    JOIN public.profiles p ON p.salon_id = c.salon_id
    WHERE c.id = employee_payment_closure_vales.closure_id
      AND p.user_id = auth.uid() AND p.is_active = true
  ));
```

- [ ] **Step 2: Criar migration de closure_id em commissions**

Criar `supabase/migrations/073_add_closure_id_to_commissions.sql`:

```sql
ALTER TABLE public.employee_commissions
  ADD COLUMN IF NOT EXISTS closure_id uuid REFERENCES public.employee_payment_closures(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS employee_commissions_closure_idx
  ON public.employee_commissions (closure_id);
CREATE INDEX IF NOT EXISTS employee_commissions_unpaid_idx
  ON public.employee_commissions (salon_id, employee_id, created_at DESC)
  WHERE closure_id IS NULL;
```

- [ ] **Step 3: Criar migration de categoria Folha de Pagamento**

Criar `supabase/migrations/074_add_folha_pagamento_category.sql`:

```sql
ALTER TABLE public.expenses
  DROP CONSTRAINT IF EXISTS expenses_category_check;

ALTER TABLE public.expenses
  ADD CONSTRAINT expenses_category_check
  CHECK (category IN ('Despesa Fixa', 'Estoque', 'Marketing', 'Manutenção', 'Serviços', 'Folha de Pagamento'));
```

- [ ] **Step 4: Commit das migrations**

```bash
git add supabase/migrations/072_create_employee_payment_closures.sql supabase/migrations/073_add_closure_id_to_commissions.sql supabase/migrations/074_add_folha_pagamento_category.sql
git commit -m "feat(db): add employee payment closures schema"
```

---

## Task 2: RPCs do Supabase

**Files:**
- Create: `supabase/migrations/075_create_pagamento_rpcs.sql`

- [ ] **Step 1: Criar migration com todos os RPCs**

Criar `supabase/migrations/075_create_pagamento_rpcs.sql`:

```sql
-- ============================================================
-- RPC: get_unpaid_commissions
-- Lista comissoes nao pagas de um colaborador em um periodo.
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_unpaid_commissions(
  p_salon_id uuid,
  p_employee_public_id integer,
  p_from date,
  p_to date
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_employee_id uuid;
  v_commissions jsonb := '[]'::jsonb;
BEGIN
  SELECT e.id INTO v_employee_id
  FROM public.employees e
  WHERE e.salon_id = p_salon_id
    AND e.public_id = p_employee_public_id
    AND e.deleted_at IS NULL;

  IF v_employee_id IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'commission_id', ec.id,
        'ticket_public_id', ct.public_id,
        'service_name', s.name,
        'customer_name', cus.name,
        'commission_cents', ec.amount,
        'date', to_char(DATE(timezone('America/Sao_Paulo', ct.close_time)), 'YYYY-MM-DD')
      )
      ORDER BY ct.close_time DESC
    ),
    '[]'::jsonb
  )
  INTO v_commissions
  FROM public.employee_commissions ec
  JOIN public.cashier_tickets ct
    ON ct.id = ec.cashier_ticket_id AND ct.salon_id = p_salon_id
  JOIN public.cashier_ticket_items cti
    ON cti.id = ec.cashier_ticket_item_id AND cti.salon_id = p_salon_id
  JOIN public.services s
    ON s.id = cti.service_id AND s.salon_id = p_salon_id
  LEFT JOIN public.customers cus
    ON cus.id = ct.customer_id
  WHERE ec.salon_id = p_salon_id
    AND ec.employee_id = v_employee_id
    AND ec.closure_id IS NULL
    AND ec.deleted_at IS NULL
    AND ct.deleted_at IS NULL
    AND ct.is_paid = true
    AND ct.close_time IS NOT NULL
    AND DATE(timezone('America/Sao_Paulo', ct.close_time)) BETWEEN p_from AND p_to;

  RETURN jsonb_build_object('status', 'ok', 'commissions', v_commissions);
END;
$$;

REVOKE ALL ON FUNCTION public.get_unpaid_commissions(uuid, integer, date, date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_unpaid_commissions(uuid, integer, date, date) TO authenticated, service_role;

-- ============================================================
-- RPC: close_employee_payment
-- Fecha pagamento atomicamente: cria closure, vincula comissoes, quita vales.
-- ============================================================
CREATE OR REPLACE FUNCTION public.close_employee_payment(
  p_salon_id uuid,
  p_employee_public_id integer,
  p_from date,
  p_to date,
  p_commission_ids uuid[],
  p_vale_ids uuid[],
  p_created_by uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_employee_id uuid;
  v_total_commission integer := 0;
  v_total_vales integer := 0;
  v_net_amount integer;
  v_closure_id uuid;
  v_closure_public_id integer;
  v_vale_record record;
  v_commission_count integer;
BEGIN
  SELECT e.id INTO v_employee_id
  FROM public.employees e
  WHERE e.salon_id = p_salon_id
    AND e.public_id = p_employee_public_id
    AND e.deleted_at IS NULL;

  IF v_employee_id IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  -- Validar comissoes
  SELECT COUNT(*) INTO v_commission_count
  FROM public.employee_commissions
  WHERE salon_id = p_salon_id
    AND employee_id = v_employee_id
    AND closure_id IS NULL
    AND id = ANY(p_commission_ids);

  IF v_commission_count != array_length(p_commission_ids, 1) THEN
    RETURN jsonb_build_object('status', 'invalid_commissions');
  END IF;

  -- Calcular total de comissoes
  SELECT COALESCE(SUM(amount), 0) INTO v_total_commission
  FROM public.employee_commissions
  WHERE id = ANY(p_commission_ids);

  -- Validar e calcular vales
  IF array_length(p_vale_ids, 1) > 0 THEN
    FOR v_vale_record IN
      SELECT id, amount, status FROM public.employee_advances
      WHERE salon_id = p_salon_id
        AND employee_id = v_employee_id
        AND id = ANY(p_vale_ids)
        AND status IN ('pending', 'approved')
    LOOP
      v_total_vales := v_total_vales + v_vale_record.amount;
    END LOOP;

    IF v_total_vales > v_total_commission THEN
      RETURN jsonb_build_object('status', 'vales_exceed_commission');
    END IF;
  END IF;

  v_net_amount := v_total_commission - v_total_vales;

  -- Criar closure
  INSERT INTO public.employee_payment_closures (
    salon_id, employee_id, period_from, period_to,
    total_commission_cents, total_vales_cents, net_amount_cents,
    status, created_by
  ) VALUES (
    p_salon_id, v_employee_id, p_from, p_to,
    v_total_commission, v_total_vales, v_net_amount,
    'pending', p_created_by
  )
  RETURNING id, public_id INTO v_closure_id, v_closure_public_id;

  -- Vincular comissoes
  UPDATE public.employee_commissions
  SET closure_id = v_closure_id
  WHERE id = ANY(p_commission_ids);

  -- Quitar vales
  IF array_length(p_vale_ids, 1) > 0 THEN
    UPDATE public.employee_advances
    SET status = 'quitado',
        settlement_type = 'commission',
        settled_at = now(),
        settled_by = p_created_by
    WHERE id = ANY(p_vale_ids);

    INSERT INTO public.employee_payment_closure_vales (closure_id, vale_id, amount_cents)
    SELECT v_closure_id, id, amount
    FROM public.employee_advances
    WHERE id = ANY(p_vale_ids);
  END IF;

  RETURN jsonb_build_object(
    'status', 'ok',
    'closure_public_id', v_closure_public_id,
    'net_amount_cents', v_net_amount
  );
END;
$$;

REVOKE ALL ON FUNCTION public.close_employee_payment(uuid, integer, date, date, uuid[], uuid[], uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.close_employee_payment(uuid, integer, date, date, uuid[], uuid[], uuid) TO authenticated, service_role;

-- ============================================================
-- RPC: get_employee_payment_closures
-- Lista fechamentos de um colaborador.
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_employee_payment_closures(
  p_salon_id uuid,
  p_employee_public_id integer,
  p_status text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_employee_id uuid;
  v_closures jsonb := '[]'::jsonb;
BEGIN
  SELECT e.id INTO v_employee_id
  FROM public.employees e
  WHERE e.salon_id = p_salon_id
    AND e.public_id = p_employee_public_id
    AND e.deleted_at IS NULL;

  IF v_employee_id IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'public_id', c.public_id,
        'period_from', to_char(c.period_from, 'YYYY-MM-DD'),
        'period_to', to_char(c.period_to, 'YYYY-MM-DD'),
        'total_commission_cents', c.total_commission_cents,
        'total_vales_cents', c.total_vales_cents,
        'net_amount_cents', c.net_amount_cents,
        'status', c.status,
        'created_at', to_char(c.created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'expense_id', c.expense_id
      )
      ORDER BY c.created_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_closures
  FROM public.employee_payment_closures c
  WHERE c.salon_id = p_salon_id
    AND c.employee_id = v_employee_id
    AND (p_status IS NULL OR p_status = '' OR c.status = p_status);

  RETURN jsonb_build_object('status', 'ok', 'closures', v_closures);
END;
$$;

REVOKE ALL ON FUNCTION public.get_employee_payment_closures(uuid, integer, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_employee_payment_closures(uuid, integer, text) TO authenticated, service_role;

-- ============================================================
-- RPC: pay_employee_closure
-- Paga um fechamento pendente criando despesa.
-- ============================================================
CREATE OR REPLACE FUNCTION public.pay_employee_closure(
  p_salon_id uuid,
  p_closure_public_id integer,
  p_created_by uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_closure record;
  v_employee_name text;
  v_expense_id uuid;
  v_expense_public_id integer;
BEGIN
  SELECT * INTO v_closure
  FROM public.employee_payment_closures
  WHERE salon_id = p_salon_id
    AND public_id = p_closure_public_id;

  IF v_closure IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  IF v_closure.status != 'pending' THEN
    RETURN jsonb_build_object('status', 'already_paid');
  END IF;

  SELECT name INTO v_employee_name
  FROM public.employees
  WHERE id = v_closure.employee_id;

  INSERT INTO public.expenses (
    salon_id, description, category, amount, due_date, created_by
  ) VALUES (
    p_salon_id,
    'Pagamento colaborador: ' || COALESCE(v_employee_name, 'Desconhecido') || ' - Fechamento #' || p_closure_public_id,
    'Folha de Pagamento',
    v_closure.net_amount_cents,
    CURRENT_DATE,
    p_created_by
  )
  RETURNING id, public_id INTO v_expense_id, v_expense_public_id;

  UPDATE public.employee_payment_closures
  SET status = 'paid', expense_id = v_expense_id
  WHERE id = v_closure.id;

  RETURN jsonb_build_object(
    'status', 'ok',
    'expense_public_id', v_expense_public_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.pay_employee_closure(uuid, integer, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.pay_employee_closure(uuid, integer, uuid) TO authenticated, service_role;
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/075_create_pagamento_rpcs.sql
git commit -m "feat(db): add employee payment RPCs"
```

---

## Task 3: Tipos e Hooks Base

**Files:**
- Create: `features/employee-payments/types.ts`
- Create: `features/employee-payments/index.ts`

- [ ] **Step 1: Criar tipos**

Criar `features/employee-payments/types.ts`:

```ts
export type ClosureStatus = "pending" | "paid";

export interface UnpaidCommission {
  commissionId: string;
  ticketPublicId: number;
  serviceName: string;
  customerName: string | null;
  commissionCents: number;
  date: string;
}

export interface EmployeeClosure {
  publicId: number;
  periodFrom: string;
  periodTo: string;
  totalCommissionCents: number;
  totalValesCents: number;
  netAmountCents: number;
  status: ClosureStatus;
  createdAt: string;
  expenseId: string | null;
}

export interface EmployeePaymentKpis {
  valesEmAberto: number;
  comissaoPeriodo: number;
  totalEmAberto: number;
}

export interface ClosePaymentPayload {
  employeePublicId: number;
  from: string;
  to: string;
  commissionIds: string[];
  valeIds: string[];
}

export interface PayClosurePayload {
  closurePublicId: number;
}
```

- [ ] **Step 2: Criar barrel export**

Criar `features/employee-payments/index.ts`:

```ts
export { EmployeePaymentsPage } from "./components/employee-payments-page";
export { ComissoesTable } from "./components/comissoes-table";
export { FecharPagamentoModal } from "./components/fechar-pagamento-modal";
export { FazerPagamentoModal } from "./components/fazer-pagamento-modal";
export { ClosuresList } from "./components/closures-list";
export { KpiCards } from "./components/kpi-cards";
export { useUnpaidCommissions } from "./hooks/use-unpaid-commissions";
export { useEmployeeClosures } from "./hooks/use-employee-closures";
export { useClosePayment } from "./hooks/use-close-payment";
export { usePayClosure } from "./hooks/use-pay-closure";
export { useEmployeeOpenVales } from "./hooks/use-employee-open-vales";
export type {
  UnpaidCommission,
  EmployeeClosure,
  EmployeePaymentKpis,
  ClosePaymentPayload,
  PayClosurePayload,
  ClosureStatus,
} from "./types";
```

- [ ] **Step 3: Commit**

```bash
git add features/employee-payments/types.ts features/employee-payments/index.ts
git commit -m "feat(employee-payments): add types and barrel export"
```

---

## Task 4: Hooks TanStack Query

**Files:**
- Create: `features/employee-payments/hooks/use-unpaid-commissions.ts`
- Create: `features/employee-payments/hooks/use-employee-closures.ts`
- Create: `features/employee-payments/hooks/use-close-payment.ts`
- Create: `features/employee-payments/hooks/use-pay-closure.ts`
- Create: `features/employee-payments/hooks/use-employee-open-vales.ts`

- [ ] **Step 1: Criar useUnpaidCommissions**

Criar `features/employee-payments/hooks/use-unpaid-commissions.ts`:

```ts
"use client";

import { useQuery } from "@tanstack/react-query";

import type { UnpaidCommission } from "../types";

interface UnpaidCommissionsResponse {
  status: string;
  commissions: UnpaidCommission[];
}

async function fetchUnpaidCommissions(
  employeePublicId: number,
  from: string,
  to: string
): Promise<UnpaidCommissionsResponse> {
  const params = new URLSearchParams({
    employeePublicId: String(employeePublicId),
    from,
    to,
  });
  const res = await fetch(`/api/employee-payments/commissions?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar comissoes");
  return res.json() as Promise<UnpaidCommissionsResponse>;
}

export function useUnpaidCommissions(employeePublicId: number, from: string, to: string) {
  return useQuery<UnpaidCommissionsResponse, Error>({
    queryKey: ["unpaid-commissions", employeePublicId, from, to],
    queryFn: () => fetchUnpaidCommissions(employeePublicId, from, to),
    enabled: employeePublicId > 0 && Boolean(from) && Boolean(to),
    staleTime: 30_000,
  });
}
```

- [ ] **Step 2: Criar useEmployeeClosures**

Criar `features/employee-payments/hooks/use-employee-closures.ts`:

```ts
"use client";

import { useQuery } from "@tanstack/react-query";

import type { EmployeeClosure } from "../types";

interface EmployeeClosuresResponse {
  status: string;
  closures: EmployeeClosure[];
}

async function fetchEmployeeClosures(
  employeePublicId: number,
  status?: string
): Promise<EmployeeClosuresResponse> {
  const params = new URLSearchParams({ employeePublicId: String(employeePublicId) });
  if (status) params.set("status", status);
  const res = await fetch(`/api/employee-payments/closures?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar fechamentos");
  return res.json() as Promise<EmployeeClosuresResponse>;
}

export function useEmployeeClosures(employeePublicId: number, status?: string) {
  return useQuery<EmployeeClosuresResponse, Error>({
    queryKey: ["employee-closures", employeePublicId, status],
    queryFn: () => fetchEmployeeClosures(employeePublicId, status),
    enabled: employeePublicId > 0,
    staleTime: 30_000,
  });
}
```

- [ ] **Step 3: Criar useClosePayment**

Criar `features/employee-payments/hooks/use-close-payment.ts`:

```ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { ClosePaymentPayload } from "../types";

interface ClosePaymentResponse {
  status: string;
  closurePublicId?: number;
  netAmountCents?: number;
}

async function closePayment(payload: ClosePaymentPayload): Promise<ClosePaymentResponse> {
  const res = await fetch("/api/employee-payments/close", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Erro ao fechar pagamento");
  }
  return res.json() as Promise<ClosePaymentResponse>;
}

export function useClosePayment() {
  const queryClient = useQueryClient();
  return useMutation<ClosePaymentResponse, Error, ClosePaymentPayload>({
    mutationFn: closePayment,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["unpaid-commissions", variables.employeePublicId] });
      queryClient.invalidateQueries({ queryKey: ["employee-closures", variables.employeePublicId] });
      queryClient.invalidateQueries({ queryKey: ["vales", "list"] });
    },
  });
}
```

- [ ] **Step 4: Criar usePayClosure**

Criar `features/employee-payments/hooks/use-pay-closure.ts`:

```ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { PayClosurePayload } from "../types";

interface PayClosureResponse {
  status: string;
  expensePublicId?: number;
}

async function payClosure(payload: PayClosurePayload): Promise<PayClosureResponse> {
  const res = await fetch("/api/employee-payments/pay", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Erro ao efetuar pagamento");
  }
  return res.json() as Promise<PayClosureResponse>;
}

export function usePayClosure() {
  const queryClient = useQueryClient();
  return useMutation<PayClosureResponse, Error, PayClosurePayload>({
    mutationFn: payClosure,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["employee-closures"] });
      queryClient.invalidateQueries({ queryKey: ["despesas"] });
    },
  });
}
```

- [ ] **Step 5: Criar useEmployeeOpenVales**

Criar `features/employee-payments/hooks/use-employee-open-vales.ts`:

```ts
"use client";

import { useQuery } from "@tanstack/react-query";

interface OpenVale {
  id: string;
  publicId: number;
  amount: number;
  reason: string | null;
  requestedAt: string;
}

interface OpenValesResponse {
  vales: OpenVale[];
}

async function fetchOpenVales(employeePublicId: number): Promise<OpenValesResponse> {
  const res = await fetch(`/api/vales?employeePublicId=${employeePublicId}&status=open`);
  if (!res.ok) throw new Error("Erro ao carregar vales");
  return res.json() as Promise<OpenValesResponse>;
}

export function useEmployeeOpenVales(employeePublicId: number) {
  return useQuery<OpenValesResponse, Error>({
    queryKey: ["employee-open-vales", employeePublicId],
    queryFn: () => fetchOpenVales(employeePublicId),
    enabled: employeePublicId > 0,
    staleTime: 30_000,
  });
}
```

- [ ] **Step 6: Commit**

```bash
git add features/employee-payments/hooks
git commit -m "feat(employee-payments): add tanstack query hooks"
```

---

## Task 5: Componentes UI — KPIs e Tabela

**Files:**
- Create: `features/employee-payments/components/kpi-cards.tsx`
- Create: `features/employee-payments/components/comissoes-table.tsx`

- [ ] **Step 1: Criar KpiCards**

Criar `features/employee-payments/components/kpi-cards.tsx`:

```tsx
"use client";

import { CreditCard, TrendingDown, Wallet } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";

function formatCurrency(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

interface KpiCardsProps {
  valesEmAberto: number;
  comissaoPeriodo: number;
  totalEmAberto: number;
  isLoading: boolean;
}

export function KpiCards({ valesEmAberto, comissaoPeriodo, totalEmAberto, isLoading }: KpiCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
    );
  }

  const cards = [
    { title: "Vales em Aberto", value: formatCurrency(valesEmAberto), icon: TrendingDown, tone: "text-amber-600 bg-amber-500/10" },
    { title: "Comissao Periodo", value: formatCurrency(comissaoPeriodo), icon: CreditCard, tone: "text-emerald-600 bg-emerald-500/10" },
    { title: "Total em Aberto", value: formatCurrency(totalEmAberto), icon: Wallet, tone: "text-blue-600 bg-blue-500/10" },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <section key={card.title} className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-muted-foreground">{card.title}</p>
              <span className={`flex size-9 items-center justify-center rounded-full ${card.tone}`}>
                <Icon className="size-4" />
              </span>
            </div>
            <p className="mt-5 text-2xl font-semibold tracking-tight text-foreground">{card.value}</p>
          </section>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Criar ComissoesTable**

Criar `features/employee-payments/components/comissoes-table.tsx`:

```tsx
"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import type { UnpaidCommission } from "../types";

function formatCurrency(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

interface ComissoesTableProps {
  commissions: UnpaidCommission[];
  isLoading: boolean;
  selectedIds: Set<string>;
  onToggleId: (id: string) => void;
  onToggleAll: () => void;
}

export function ComissoesTable({ commissions, isLoading, selectedIds, onToggleId, onToggleAll }: ComissoesTableProps) {
  const allSelected = commissions.length > 0 && commissions.every((c) => selectedIds.has(c.commissionId));
  const someSelected = commissions.some((c) => selectedIds.has(c.commissionId)) && !allSelected;

  if (isLoading) {
    return (
      <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
        <Skeleton className="h-8 w-48 rounded-full" />
        <div className="mt-4 space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex items-center justify-between border-b border-border/60 px-5 py-4 md:px-6">
        <h2 className="text-base font-semibold text-foreground">Comissoes Nao Pagas</h2>
        <span className="text-sm text-muted-foreground">{commissions.length} registros</span>
      </div>

      {commissions.length === 0 ? (
        <div className="p-5 md:p-6">
          <p className="text-center text-sm text-muted-foreground">Nenhuma comissao pendente no periodo.</p>
        </div>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-3 p-5 md:hidden">
            {commissions.map((c) => (
              <article key={c.commissionId} className="rounded-2xl border border-border/60 bg-background/40 p-4">
                <div className="flex items-start gap-3">
                  <Checkbox
                    checked={selectedIds.has(c.commissionId)}
                    onCheckedChange={() => onToggleId(c.commissionId)}
                    className="mt-0.5"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground">{c.serviceName}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">Cliente: {c.customerName || "N/A"}</p>
                    <div className="mt-2 flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{c.date}</span>
                      <span className="font-semibold">{formatCurrency(c.commissionCents)}</span>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Desktop table */}
          <div className="hidden md:block">
            <div className="grid grid-cols-[2.5rem_1fr_1.5fr_1fr_1fr_1fr] items-center gap-4 border-b border-border/60 px-6 py-3 text-xs font-semibold text-muted-foreground">
              <Checkbox checked={allSelected} data-state={someSelected ? "indeterminate" : allSelected ? "checked" : "unchecked"} onCheckedChange={onToggleAll} />
              <span>Servico</span>
              <span>Cliente</span>
              <span>Data</span>
              <span className="text-right">Valor</span>
              <span className="text-right">Ticket ID</span>
            </div>
            <ul className="divide-y divide-border/60">
              {commissions.map((c) => (
                <li key={c.commissionId} className="grid grid-cols-[2.5rem_1fr_1.5fr_1fr_1fr_1fr] items-center gap-4 px-6 py-4">
                  <Checkbox checked={selectedIds.has(c.commissionId)} onCheckedChange={() => onToggleId(c.commissionId)} />
                  <span className="text-sm text-foreground">{c.serviceName}</span>
                  <span className="text-sm text-muted-foreground">{c.customerName || "N/A"}</span>
                  <span className="text-sm text-muted-foreground">{c.date}</span>
                  <span className="text-right text-sm font-semibold">{formatCurrency(c.commissionCents)}</span>
                  <span className="text-right text-sm text-muted-foreground">{c.ticketPublicId}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add features/employee-payments/components/kpi-cards.tsx features/employee-payments/components/comissoes-table.tsx
git commit -m "feat(employee-payments): add KPI cards and commissions table"
```

---

## Task 6: Componentes UI — Modais

**Files:**
- Create: `features/employee-payments/components/fechar-pagamento-modal.tsx`
- Create: `features/employee-payments/components/fazer-pagamento-modal.tsx`

- [ ] **Step 1: Criar FecharPagamentoModal**

Criar `features/employee-payments/components/fechar-pagamento-modal.tsx`:

```tsx
"use client";

import { useState } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import type { ClosePaymentPayload } from "../types";

function formatCurrency(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

interface OpenVale {
  id: string;
  publicId: number;
  amount: number;
  reason: string | null;
}

interface FecharPagamentoModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeName: string;
  employeePublicId: number;
  periodFrom: string;
  periodTo: string;
  totalCommissionCents: number;
  selectedCommissionIds: string[];
  openVales: OpenVale[];
  isLoading: boolean;
  onClose: (payload: ClosePaymentPayload) => void;
}

export function FecharPagamentoModal({
  open,
  onOpenChange,
  employeeName,
  employeePublicId,
  periodFrom,
  periodTo,
  totalCommissionCents,
  selectedCommissionIds,
  openVales,
  isLoading,
  onClose,
}: FecharPagamentoModalProps) {
  const [abaterVales, setAbaterVales] = useState(false);
  const [selectedValeIds, setSelectedValeIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");

  const totalVales = openVales
    .filter((v) => selectedValeIds.has(v.id))
    .reduce((sum, v) => sum + v.amount, 0);

  const netAmount = totalCommissionCents - totalVales;

  function toggleVale(id: string) {
    setSelectedValeIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setError("");
  }

  function handleSubmit() {
    if (selectedCommissionIds.length === 0) {
      setError("Selecione pelo menos uma comissao.");
      return;
    }
    if (totalVales > totalCommissionCents) {
      setError("Vales nao podem exceder comissao.");
      return;
    }

    onClose({
      employeePublicId,
      from: periodFrom,
      to: periodTo,
      commissionIds: selectedCommissionIds,
      valeIds: Array.from(selectedValeIds),
    });
    setSelectedValeIds(new Set());
    setAbaterVales(false);
    setError("");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] max-w-[calc(100vw-1rem)] flex-col rounded-2xl p-0 sm:max-w-lg">
        <DialogHeader className="border-b border-border/60 px-5 py-4">
          <DialogTitle className="text-base">Fechar Pagamento</DialogTitle>
          <p className="text-sm text-muted-foreground">Colaborador: {employeeName}</p>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="space-y-4">
            <div className="rounded-2xl border border-border/60 bg-background/40 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Total de Comissao</p>
              <p className="mt-1 text-xl font-semibold">{formatCurrency(totalCommissionCents)}</p>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">Vai abater algum vale?</p>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="abater"
                    checked={!abaterVales}
                    onChange={() => { setAbaterVales(false); setSelectedValeIds(new Set()); setError(""); }}
                    className="size-4"
                  />
                  Nao
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="abater"
                    checked={abaterVales}
                    onChange={() => setAbaterVales(true)}
                    className="size-4"
                  />
                  Sim
                </label>
              </div>
            </div>

            {abaterVales && (
              <div className="space-y-2">
                {isLoading ? (
                  <p className="text-sm text-muted-foreground">Carregando vales...</p>
                ) : openVales.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum vale em aberto.</p>
                ) : (
                  openVales.map((vale) => (
                    <label key={vale.id} className="flex items-center gap-3 rounded-xl border border-border/60 bg-background/40 p-3">
                      <Checkbox checked={selectedValeIds.has(vale.id)} onCheckedChange={() => toggleVale(vale.id)} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">{formatCurrency(vale.amount)}</p>
                        <p className="text-xs text-muted-foreground">{vale.reason || "Sem motivo"}</p>
                      </div>
                    </label>
                  ))
                )}
                {selectedValeIds.size > 0 && (
                  <p className="text-sm font-semibold text-foreground">
                    Total vales: {formatCurrency(totalVales)}
                  </p>
                )}
              </div>
            )}

            <div className="rounded-2xl border border-border/60 bg-primary/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Valor Liquido</p>
              <p className="mt-1 text-xl font-semibold text-primary">{formatCurrency(netAmount)}</p>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-border/60 bg-card px-5 py-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" className="min-h-[44px] rounded-full" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="button" className="min-h-[44px] rounded-full" onClick={handleSubmit}>
            Fechar Valores
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 2: Criar FazerPagamentoModal**

Criar `features/employee-payments/components/fazer-pagamento-modal.tsx`:

```tsx
"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PayClosurePayload } from "../types";

function formatCurrency(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

interface FazerPagamentoModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  closurePublicId: number;
  employeeName: string;
  netAmountCents: number;
  periodFrom: string;
  periodTo: string;
  isLoading: boolean;
  onPay: (payload: PayClosurePayload) => void;
}

export function FazerPagamentoModal({
  open,
  onOpenChange,
  closurePublicId,
  employeeName,
  netAmountCents,
  periodFrom,
  periodTo,
  isLoading,
  onPay,
}: FazerPagamentoModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] max-w-[calc(100vw-1rem)] flex-col rounded-2xl p-0 sm:max-w-md">
        <DialogHeader className="border-b border-border/60 px-5 py-4">
          <DialogTitle className="text-base">Fazer Pagamento</DialogTitle>
          <p className="text-sm text-muted-foreground">Colaborador: {employeeName}</p>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="space-y-4">
            <div className="rounded-2xl border border-border/60 bg-background/40 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Periodo</p>
              <p className="mt-1 text-sm">{periodFrom} a {periodTo}</p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-primary/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">Valor a Pagar</p>
              <p className="mt-1 text-2xl font-semibold text-primary">{formatCurrency(netAmountCents)}</p>
            </div>
            <p className="text-sm text-muted-foreground">
              Ao confirmar, sera criada uma despesa em &quot;Folha de Pagamento&quot; vinculada a este fechamento.
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-border/60 bg-card px-5 py-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" className="min-h-[44px] rounded-full" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            type="button"
            className="min-h-[44px] rounded-full"
            disabled={isLoading}
            onClick={() => onPay({ closurePublicId })}
          >
            {isLoading ? "Processando..." : "Confirmar Pagamento"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add features/employee-payments/components/fechar-pagamento-modal.tsx features/employee-payments/components/fazer-pagamento-modal.tsx
git commit -m "feat(employee-payments): add close and pay modals"
```

---

## Task 7: Componente ClosuresList e Pagina Principal

**Files:**
- Create: `features/employee-payments/components/closures-list.tsx`
- Create: `features/employee-payments/components/employee-payments-page.tsx`

- [ ] **Step 1: Criar ClosuresList**

Criar `features/employee-payments/components/closures-list.tsx`:

```tsx
"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { EmployeeClosure } from "../types";

function formatCurrency(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

interface ClosuresListProps {
  closures: EmployeeClosure[];
  isLoading: boolean;
  onPay: (closure: EmployeeClosure) => void;
}

export function ClosuresList({ closures, isLoading, onPay }: ClosuresListProps) {
  if (isLoading) {
    return (
      <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
        <Skeleton className="h-8 w-48 rounded-full" />
        <div className="mt-4 space-y-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="border-b border-border/60 px-5 py-4 md:px-6">
        <h2 className="text-base font-semibold text-foreground">Fechamentos</h2>
      </div>

      {closures.length === 0 ? (
        <div className="p-5 md:p-6">
          <p className="text-center text-sm text-muted-foreground">Nenhum fechamento encontrado.</p>
        </div>
      ) : (
        <>
          <div className="space-y-3 p-5 md:hidden">
            {closures.map((c) => (
              <article key={c.publicId} className="rounded-2xl border border-border/60 bg-background/40 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">#{c.publicId}</span>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    c.status === "paid" ? "bg-emerald-500/10 text-emerald-700" : "bg-amber-500/10 text-amber-700"
                  }`}>
                    {c.status === "paid" ? "Pago" : "Pendente"}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{c.periodFrom} a {c.periodTo}</p>
                <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Comissao</p>
                    <p className="font-semibold">{formatCurrency(c.totalCommissionCents)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Vales</p>
                    <p className="font-semibold">{formatCurrency(c.totalValesCents)}</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-dashed border-border pt-3">
                  <span className="text-sm text-muted-foreground">Liquido</span>
                  <span className="font-semibold">{formatCurrency(c.netAmountCents)}</span>
                </div>
                {c.status === "pending" && (
                  <Button type="button" className="mt-3 min-h-[44px] w-full rounded-full" onClick={() => onPay(c)}>
                    Pagar
                  </Button>
                )}
              </article>
            ))}
          </div>

          <div className="hidden md:block">
            <div className="grid grid-cols-[0.6fr_1fr_1fr_1fr_1fr_0.8fr] items-center gap-4 border-b border-border/60 px-6 py-3 text-xs font-semibold text-muted-foreground">
              <span>Periodo</span>
              <span>Comissao</span>
              <span>Vales</span>
              <span>Liquido</span>
              <span>Status</span>
              <span className="text-right">Acoes</span>
            </div>
            <ul className="divide-y divide-border/60">
              {closures.map((c) => (
                <li key={c.publicId} className="grid grid-cols-[0.6fr_1fr_1fr_1fr_1fr_0.8fr] items-center gap-4 px-6 py-4">
                  <span className="text-sm text-muted-foreground">{c.periodFrom} a {c.periodTo}</span>
                  <span className="text-sm">{formatCurrency(c.totalCommissionCents)}</span>
                  <span className="text-sm">{formatCurrency(c.totalValesCents)}</span>
                  <span className="text-sm font-semibold">{formatCurrency(c.netAmountCents)}</span>
                  <span className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${
                    c.status === "paid" ? "bg-emerald-500/10 text-emerald-700" : "bg-amber-500/10 text-amber-700"
                  }`}>
                    {c.status === "paid" ? "Pago" : "Pendente"}
                  </span>
                  <div className="flex justify-end">
                    {c.status === "pending" ? (
                      <Button type="button" size="sm" className="min-h-[44px] rounded-full" onClick={() => onPay(c)}>
                        Pagar
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">Pago</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}
```

- [ ] **Step 2: Criar EmployeePaymentsPage**

Criar `features/employee-payments/components/employee-payments-page.tsx`:

```tsx
"use client";

import { useState, useMemo } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useEmployees } from "@/features/employees/hooks/use-employees";

import { ClosuresList } from "./closures-list";
import { ComissoesTable } from "./comissoes-table";
import { FecharPagamentoModal } from "./fechar-pagamento-modal";
import { FazerPagamentoModal } from "./fazer-pagamento-modal";
import { KpiCards } from "./kpi-cards";
import { useClosePayment } from "../hooks/use-close-payment";
import { useEmployeeClosures } from "../hooks/use-employee-closures";
import { useEmployeeOpenVales } from "../hooks/use-employee-open-vales";
import { usePayClosure } from "../hooks/use-pay-closure";
import { useUnpaidCommissions } from "../hooks/use-unpaid-commissions";
import type { EmployeeClosure } from "../types";

function formatDateInput(date: Date): string {
  return date.toISOString().split("T")[0];
}

function getMonthBounds(): { from: string; to: string } {
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return { from: formatDateInput(firstDay), to: formatDateInput(lastDay) };
}

export function EmployeePaymentsPage() {
  const { data: employeesData } = useEmployees();
  const employees = employeesData?.employees ?? [];

  const [selectedEmployeePublicId, setSelectedEmployeePublicId] = useState<number>(0);
  const [periodFrom, setPeriodFrom] = useState(getMonthBounds().from);
  const [periodTo, setPeriodTo] = useState(getMonthBounds().to);
  const [selectedCommissionIds, setSelectedCommissionIds] = useState<Set<string>>(new Set());
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedClosure, setSelectedClosure] = useState<EmployeeClosure | null>(null);

  const commissionsQuery = useUnpaidCommissions(selectedEmployeePublicId, periodFrom, periodTo);
  const closuresQuery = useEmployeeClosures(selectedEmployeePublicId);
  const valesQuery = useEmployeeOpenVales(selectedEmployeePublicId);
  const closePayment = useClosePayment();
  const payClosure = usePayClosure();

  const commissions = commissionsQuery.data?.commissions ?? [];
  const closures = closuresQuery.data?.closures ?? [];

  const selectedCommissions = commissions.filter((c) => selectedCommissionIds.has(c.commissionId));
  const totalSelectedCents = selectedCommissions.reduce((sum, c) => sum + c.commissionCents, 0);

  const valesEmAberto = useMemo(() => {
    return (valesQuery.data?.vales ?? []).reduce((sum, v) => sum + v.amount, 0);
  }, [valesQuery.data]);

  const comissaoPeriodo = useMemo(() => {
    return commissions.reduce((sum, c) => sum + c.commissionCents, 0);
  }, [commissions]);

  const totalEmAberto = comissaoPeriodo - valesEmAberto;

  const selectedEmployee = employees.find((e) => e.publicId === selectedEmployeePublicId);

  function toggleCommissionId(id: string) {
    setSelectedCommissionIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllCommissions() {
    const allIds = new Set(commissions.map((c) => c.commissionId));
    const allSelected = commissions.every((c) => selectedCommissionIds.has(c.commissionId));
    setSelectedCommissionIds(allSelected ? new Set() : allIds);
  }

  function handleClosePayment(payload: { employeePublicId: number; from: string; to: string; commissionIds: string[]; valeIds: string[] }) {
    closePayment.mutate(payload, {
      onSuccess: (data) => {
        toast.success(`Fechamento #${data.closurePublicId} criado. Valor liquido: R$ ${(data.netAmountCents ?? 0) / 100}`);
        setCloseModalOpen(false);
        setSelectedCommissionIds(new Set());
      },
      onError: (err) => {
        toast.error(err.message);
      },
    });
  }

  function handlePayClosure(payload: { closurePublicId: number }) {
    payClosure.mutate(payload, {
      onSuccess: (data) => {
        toast.success(`Pagamento efetuado. Despesa #${data.expensePublicId} criada.`);
        setPayModalOpen(false);
        setSelectedClosure(null);
      },
      onError: (err) => {
        toast.error(err.message);
      },
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Pagamento</h1>
        <p className="mt-1 text-sm text-muted-foreground">Fechamento e pagamento de comissoes de colaboradores.</p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="mb-1 block text-sm font-medium">Colaborador</label>
          <select
            value={selectedEmployeePublicId}
            onChange={(e) => {
              setSelectedEmployeePublicId(Number(e.target.value));
              setSelectedCommissionIds(new Set());
            }}
            className="min-h-[44px] w-full rounded-xl border border-border bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
          >
            <option value={0}>Selecione um colaborador</option>
            {employees.map((emp) => (
              <option key={emp.publicId} value={emp.publicId}>{emp.name}</option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <div>
            <label className="mb-1 block text-sm font-medium">De</label>
            <input
              type="date"
              value={periodFrom}
              onChange={(e) => setPeriodFrom(e.target.value)}
              className="min-h-[44px] rounded-xl border border-border bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Ate</label>
            <input
              type="date"
              value={periodTo}
              onChange={(e) => setPeriodTo(e.target.value)}
              className="min-h-[44px] rounded-xl border border-border bg-card px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/20"
            />
          </div>
        </div>
      </div>

      <KpiCards
        valesEmAberto={valesEmAberto}
        comissaoPeriodo={comissaoPeriodo}
        totalEmAberto={totalEmAberto}
        isLoading={commissionsQuery.isLoading || valesQuery.isLoading}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-muted-foreground">
          {selectedCommissionIds.size > 0 && (
            <span className="font-semibold text-foreground">
              {selectedCommissionIds.size} selecionado(s) — Total: {(totalSelectedCents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            className="min-h-[44px] rounded-full"
            disabled={selectedCommissionIds.size === 0 || closePayment.isPending}
            onClick={() => setCloseModalOpen(true)}
          >
            Fechar Pagamento
          </Button>
        </div>
      </div>

      <ComissoesTable
        commissions={commissions}
        isLoading={commissionsQuery.isLoading}
        selectedIds={selectedCommissionIds}
        onToggleId={toggleCommissionId}
        onToggleAll={toggleAllCommissions}
      />

      <ClosuresList
        closures={closures}
        isLoading={closuresQuery.isLoading}
        onPay={(closure) => {
          setSelectedClosure(closure);
          setPayModalOpen(true);
        }}
      />

      <FecharPagamentoModal
        open={closeModalOpen}
        onOpenChange={setCloseModalOpen}
        employeeName={selectedEmployee?.name ?? ""}
        employeePublicId={selectedEmployeePublicId}
        periodFrom={periodFrom}
        periodTo={periodTo}
        totalCommissionCents={totalSelectedCents}
        selectedCommissionIds={Array.from(selectedCommissionIds)}
        openVales={(valesQuery.data?.vales ?? []).map((v) => ({
          id: v.id,
          publicId: v.publicId,
          amount: v.amount,
          reason: v.reason,
        }))}
        isLoading={valesQuery.isLoading}
        onClose={handleClosePayment}
      />

      {selectedClosure && (
        <FazerPagamentoModal
          open={payModalOpen}
          onOpenChange={setPayModalOpen}
          closurePublicId={selectedClosure.publicId}
          employeeName={selectedEmployee?.name ?? ""}
          netAmountCents={selectedClosure.netAmountCents}
          periodFrom={selectedClosure.periodFrom}
          periodTo={selectedClosure.periodTo}
          isLoading={payClosure.isPending}
          onPay={handlePayClosure}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add features/employee-payments/components/closures-list.tsx features/employee-payments/components/employee-payments-page.tsx
git commit -m "feat(employee-payments): add closures list and main page"
```

---

## Task 8: API Routes

**Files:**
- Create: `app/api/employee-payments/commissions/route.ts`
- Create: `app/api/employee-payments/close/route.ts`
- Create: `app/api/employee-payments/closures/route.ts`
- Create: `app/api/employee-payments/pay/route.ts`

- [ ] **Step 1: Criar API de comissoes**

Criar `app/api/employee-payments/commissions/route.ts`:

```ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const QuerySchema = z.object({
  employeePublicId: z.coerce.number().int().positive(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const admin = createServiceRoleClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("role, salon_id")
      .eq("user_id", user.id)
      .maybeSingle<{ role: string; salon_id: string }>();

    if (!profile || profile.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });

    const searchParams = request.nextUrl.searchParams;
    const parsed = QuerySchema.safeParse({
      employeePublicId: searchParams.get("employeePublicId"),
      from: searchParams.get("from"),
      to: searchParams.get("to"),
    });

    if (!parsed.success) return NextResponse.json({ error: "validation_error" }, { status: 400 });

    const { data, error } = await admin.rpc("get_unpaid_commissions", {
      p_salon_id: profile.salon_id,
      p_employee_public_id: parsed.data.employeePublicId,
      p_from: parsed.data.from,
      p_to: parsed.data.to,
    });

    if (error) {
      console.error("[GET /api/employee-payments/commissions] RPC error:", error);
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[GET /api/employee-payments/commissions] UNCAUGHT:", err);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
```

- [ ] **Step 2: Criar API de fechamento**

Criar `app/api/employee-payments/close/route.ts`:

```ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const CloseSchema = z.object({
  employeePublicId: z.number().int().positive(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  commissionIds: z.array(z.string().uuid()).min(1),
  valeIds: z.array(z.string().uuid()).default([]),
});

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const admin = createServiceRoleClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("role, salon_id, user_id")
      .eq("user_id", user.id)
      .maybeSingle<{ role: string; salon_id: string; user_id: string }>();

    if (!profile || profile.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });

    const body = await request.json().catch(() => null);
    const parsed = CloseSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "validation_error" }, { status: 400 });

    const { data, error } = await admin.rpc("close_employee_payment", {
      p_salon_id: profile.salon_id,
      p_employee_public_id: parsed.data.employeePublicId,
      p_from: parsed.data.from,
      p_to: parsed.data.to,
      p_commission_ids: parsed.data.commissionIds,
      p_vale_ids: parsed.data.valeIds,
      p_created_by: profile.user_id,
    });

    if (error) {
      console.error("[POST /api/employee-payments/close] RPC error:", error);
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (data.status === "vales_exceed_commission") {
      return NextResponse.json({ error: "vales_exceed_commission" }, { status: 422 });
    }
    if (data.status === "invalid_commissions") {
      return NextResponse.json({ error: "invalid_commissions" }, { status: 422 });
    }
    if (data.status === "not_found") {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[POST /api/employee-payments/close] UNCAUGHT:", err);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
```

- [ ] **Step 3: Criar API de listagem de closures**

Criar `app/api/employee-payments/closures/route.ts`:

```ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const QuerySchema = z.object({
  employeePublicId: z.coerce.number().int().positive(),
  status: z.enum(["pending", "paid"]).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const admin = createServiceRoleClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("role, salon_id")
      .eq("user_id", user.id)
      .maybeSingle<{ role: string; salon_id: string }>();

    if (!profile || profile.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });

    const searchParams = request.nextUrl.searchParams;
    const parsed = QuerySchema.safeParse({
      employeePublicId: searchParams.get("employeePublicId"),
      status: searchParams.get("status") || undefined,
    });

    if (!parsed.success) return NextResponse.json({ error: "validation_error" }, { status: 400 });

    const { data, error } = await admin.rpc("get_employee_payment_closures", {
      p_salon_id: profile.salon_id,
      p_employee_public_id: parsed.data.employeePublicId,
      p_status: parsed.data.status ?? null,
    });

    if (error) {
      console.error("[GET /api/employee-payments/closures] RPC error:", error);
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[GET /api/employee-payments/closures] UNCAUGHT:", err);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
```

- [ ] **Step 4: Criar API de pagamento**

Criar `app/api/employee-payments/pay/route.ts`:

```ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const PaySchema = z.object({
  closurePublicId: z.number().int().positive(),
});

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const admin = createServiceRoleClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("role, salon_id, user_id")
      .eq("user_id", user.id)
      .maybeSingle<{ role: string; salon_id: string; user_id: string }>();

    if (!profile || profile.role !== "admin") return NextResponse.json({ error: "forbidden" }, { status: 403 });

    const body = await request.json().catch(() => null);
    const parsed = PaySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "validation_error" }, { status: 400 });

    const { data, error } = await admin.rpc("pay_employee_closure", {
      p_salon_id: profile.salon_id,
      p_closure_public_id: parsed.data.closurePublicId,
      p_created_by: profile.user_id,
    });

    if (error) {
      console.error("[POST /api/employee-payments/pay] RPC error:", error);
      return NextResponse.json({ error: "internal_error" }, { status: 500 });
    }

    if (data.status === "already_paid") {
      return NextResponse.json({ error: "already_paid" }, { status: 409 });
    }
    if (data.status === "not_found") {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[POST /api/employee-payments/pay] UNCAUGHT:", err);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
```

- [ ] **Step 5: Commit**

```bash
git add app/api/employee-payments
git commit -m "feat(api): add employee payment routes"
```

---

## Task 9: Rota e Navegacao

**Files:**
- Create: `app/(dashboard)/pagamento/page.tsx`
- Modify: `components/lumy/dashboard-shell.tsx`

- [ ] **Step 1: Criar rota no App Router**

Criar `app/(dashboard)/pagamento/page.tsx`:

```tsx
import { EmployeePaymentsPage } from "@/features/employee-payments";

export default function PagamentoRoutePage() {
  return <EmployeePaymentsPage />;
}
```

- [ ] **Step 2: Adicionar no menu Financeiro**

Em `components/lumy/dashboard-shell.tsx`, adicionar `{ href: "/pagamento", label: "Pagamento", icon: CreditCard }` ao array `financeNavItems`:

```tsx
const financeNavItems = [
  { href: "/vendas",        label: "Vendas",        icon: ShoppingBag    },
  { href: "/pagamento",     label: "Pagamento",     icon: CreditCard     },
  { href: "/fluxo-caixa",   label: "Fluxo de Caixa", icon: ArrowLeftRight },
  { href: "/despesas",      label: "Despesas",      icon: TrendingDown   },
  { href: "/vales",         label: "Vales",         icon: Wallet         },
];
```

- [ ] **Step 3: Commit**

```bash
git add app/'(dashboard)'/pagamento/page.tsx components/lumy/dashboard-shell.tsx
git commit -m "feat(routes): add /pagamento route and sidebar item"
```

---

## Task 10: Verificacao Final

**Files:** Review all created/modified files.

- [ ] **Step 1: Rodar lint**

```bash
npm run lint
```

Expected: sem erros nos arquivos criados.

- [ ] **Step 2: Rodar build**

```bash
npm run build
```

Expected: build do Next termina com sucesso.

- [ ] **Step 3: Validar responsividade**

- Mobile 320px: dropdown e date pickers empilhados, KPIs em coluna, tabela vira cards.
- Tablet 768px: KPIs em 3 colunas, tabela com scroll horizontal se necessario.
- Desktop 1024px+: sidebar completa, tabela com todas colunas, modais centralizados.
- Touch targets >= 44px em todos os botoes e inputs.

- [ ] **Step 4: Commit de ajustes finais (se houver)**

```bash
git add .
git commit -m "fix(employee-payments): final adjustments and responsiveness"
```

---

## Acceptance Checklist

- [ ] Tabela lista comissoes nao pagas por colaborador e periodo.
- [ ] Checkboxes permitem selecionar individualmente ou todos.
- [ ] Modal de fechamento mostra total e permite abater vales.
- [ ] Fechamento atomico via RPC: comissoes vinculadas, vales quitados, closure criado.
- [ ] Lista de fechamentos mostra pendentes e pagos.
- [ ] Botao "Pagar" cria despesa com categoria "Folha de Pagamento".
- [ ] Responsivo em 320px, 768px, 1024px+.
- [ ] `npm run lint` passa.
- [ ] `npm run build` passa.

## Self-Review

- **Spec coverage:** Todas as secoes da spec estao cobertas nas Tasks 1-10.
- **Placeholder scan:** Sem TBD, TODO ou passos sem codigo.
- **Type consistency:** `closure_id`, `employee_payment_closures`, `employee_payment_closure_vales`, `Folha de Pagamento` usados consistentemente.
- **Route conflict:** `/pagamento` (singular) evita conflito com `/pagamentos` (plural) existente.
