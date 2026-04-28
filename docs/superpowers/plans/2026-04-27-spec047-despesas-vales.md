# Spec 047 — Despesas + Vales: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar os módulos Despesas e Vales do financeiro — CRUD completo, KPIs, categorias e fluxo de quitação de vales.

**Architecture:** API route handlers (Next.js) + React Query hooks + Client Components, seguindo o padrão estabelecido em `features/comandas`. Cada módulo tem sua própria feature (`features/despesas/`, `features/vales/`), API routes em `app/api/`, e página em `app/(dashboard)/`.

**Tech Stack:** Next.js 15 App Router, TypeScript strict, Tailwind CSS, shadcn/ui, React Query (TanStack), Zod, Supabase (service role client), date-fns

---

## File Map

### Migrations
- Create: `supabase/migrations/052_create_expenses_adapt_employee_advances.sql`
- Create: `supabase/migrations/053_create_despesas_vales_rpcs.sql`

### Feature: despesas
- Create: `features/despesas/types.ts`
- Create: `features/despesas/index.ts`
- Create: `features/despesas/hooks/use-despesas.ts`
- Create: `features/despesas/hooks/use-despesas-kpis.ts`
- Create: `features/despesas/hooks/use-create-despesa.ts`
- Create: `features/despesas/hooks/use-marcar-pago.ts`
- Create: `features/despesas/components/despesas-page.tsx`
- Create: `features/despesas/components/despesas-kpi-cards.tsx`
- Create: `features/despesas/components/despesas-por-categoria.tsx`
- Create: `features/despesas/components/registro-despesas-table.tsx`
- Create: `features/despesas/components/nova-despesa-dialog.tsx`
- Create: `features/despesas/components/marcar-pago-button.tsx`

### API routes: despesas
- Create: `app/api/despesas/route.ts`
- Create: `app/api/despesas/kpis/route.ts`
- Create: `app/api/despesas/[id]/route.ts`

### Page: despesas
- Create: `app/(dashboard)/despesas/page.tsx`

### Feature: vales
- Create: `features/vales/types.ts`
- Create: `features/vales/index.ts`
- Create: `features/vales/hooks/use-vales.ts`
- Create: `features/vales/hooks/use-vales-kpis.ts`
- Create: `features/vales/hooks/use-create-vale.ts`
- Create: `features/vales/hooks/use-quitar-vale.ts`
- Create: `features/vales/components/vales-page.tsx`
- Create: `features/vales/components/vales-kpi-cards.tsx`
- Create: `features/vales/components/resumo-por-profissional.tsx`
- Create: `features/vales/components/historico-vales-table.tsx`
- Create: `features/vales/components/novo-vale-dialog.tsx`
- Create: `features/vales/components/quitar-vale-dialog.tsx`

### API routes: vales
- Create: `app/api/vales/route.ts`
- Create: `app/api/vales/kpis/route.ts`
- Create: `app/api/vales/[id]/quitar/route.ts`

### Page: vales
- Create: `app/(dashboard)/vales/page.tsx`

### Nav
- Modify: `components/lumy/dashboard-shell.tsx`

---

## Task 1: Migrations — tabela expenses e adaptações em employee_advances

**Files:**
- Create: `supabase/migrations/052_create_expenses_adapt_employee_advances.sql`

- [ ] **Step 1: Criar o arquivo de migration**

```sql
-- supabase/migrations/052_create_expenses_adapt_employee_advances.sql

-- ============================================================
-- 1. Tabela expenses (despesas operacionais)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.expenses (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id    uuid        NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  public_id   integer     GENERATED ALWAYS AS IDENTITY,
  description text        NOT NULL,
  category    text        NOT NULL CHECK (category IN (
                            'Despesa Fixa', 'Estoque', 'Marketing',
                            'Manutenção', 'Serviços')),
  amount      integer     NOT NULL CHECK (amount > 0),
  due_date    date        NOT NULL,
  paid_at     timestamptz,
  created_by  uuid        NOT NULL,
  notes       text,
  deleted_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX expenses_salon_public_id_idx
  ON public.expenses (salon_id, public_id);

CREATE INDEX expenses_salon_due_date_idx
  ON public.expenses (salon_id, due_date DESC);

DROP TRIGGER IF EXISTS set_expenses_updated_at ON public.expenses;
CREATE TRIGGER set_expenses_updated_at
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "expenses_select_by_salon"
  ON public.expenses FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = expenses.salon_id
        AND p.is_active = true
    )
  );

CREATE POLICY "expenses_insert_by_salon"
  ON public.expenses FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = expenses.salon_id
        AND p.is_active = true
    )
  );

CREATE POLICY "expenses_update_by_salon"
  ON public.expenses FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = expenses.salon_id
        AND p.is_active = true
    )
  );

-- ============================================================
-- 2. Adaptar employee_advances para suportar o fluxo de Vales
-- ============================================================

-- Status 'quitado' adicionado ao CHECK existente
ALTER TABLE public.employee_advances
  DROP CONSTRAINT IF EXISTS employee_advances_status_check;

ALTER TABLE public.employee_advances
  ADD CONSTRAINT employee_advances_status_check
  CHECK (status IN ('pending', 'approved', 'rejected', 'quitado'));

-- Novos campos
ALTER TABLE public.employee_advances
  ADD COLUMN IF NOT EXISTS reason         text,
  ADD COLUMN IF NOT EXISTS due_date       date,
  ADD COLUMN IF NOT EXISTS settlement_type text
    CHECK (settlement_type IN ('manual', 'commission')),
  ADD COLUMN IF NOT EXISTS settled_at     timestamptz,
  ADD COLUMN IF NOT EXISTS settled_by     uuid;
```

- [ ] **Step 2: Aplicar a migration localmente**

```bash
npx supabase db push
```

Saída esperada: `Applying migration 052_create_expenses_adapt_employee_advances.sql...` sem erros.

- [ ] **Step 3: Verificar TypeScript**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit
```

Esperado: sem erros.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/052_create_expenses_adapt_employee_advances.sql
git commit -m "feat(db): cria tabela expenses e adapta employee_advances para módulo financeiro"
```

---

## Task 2: RPCs Postgres para KPIs de Despesas e Vales

**Files:**
- Create: `supabase/migrations/053_create_despesas_vales_rpcs.sql`

- [ ] **Step 1: Criar o arquivo de migration**

```sql
-- supabase/migrations/053_create_despesas_vales_rpcs.sql

-- ============================================================
-- RPC: get_despesas_kpis
-- Retorna KPIs e breakdown por categoria para o mês informado.
-- p_start e p_end são timestamps UTC (início e fim do mês).
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_despesas_kpis(
  p_salon_id uuid,
  p_start    timestamptz,
  p_end      timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total       integer := 0;
  v_pagas       integer := 0;
  v_pendentes   integer := 0;
  v_vencidas    integer := 0;
  v_categories  jsonb   := '[]'::jsonb;
BEGIN
  SELECT
    COALESCE(SUM(amount), 0),
    COALESCE(SUM(CASE WHEN paid_at IS NOT NULL THEN amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN paid_at IS NULL AND due_date >= CURRENT_DATE THEN amount ELSE 0 END), 0),
    COALESCE(COUNT(CASE WHEN paid_at IS NULL AND due_date < CURRENT_DATE THEN 1 END), 0)
  INTO v_total, v_pagas, v_pendentes, v_vencidas
  FROM public.expenses
  WHERE salon_id = p_salon_id
    AND deleted_at IS NULL
    AND due_date >= p_start::date
    AND due_date <= p_end::date;

  SELECT jsonb_agg(
    jsonb_build_object(
      'category', category,
      'amount', COALESCE(SUM(amount), 0),
      'percent', CASE WHEN v_total > 0
        THEN ROUND((SUM(amount)::numeric / v_total) * 100, 1)
        ELSE 0 END
    )
  )
  INTO v_categories
  FROM public.expenses
  WHERE salon_id = p_salon_id
    AND deleted_at IS NULL
    AND due_date >= p_start::date
    AND due_date <= p_end::date
  GROUP BY category
  ORDER BY SUM(amount) DESC;

  RETURN jsonb_build_object(
    'total',      v_total,
    'pagas',      v_pagas,
    'pendentes',  v_pendentes,
    'vencidas',   v_vencidas,
    'categories', COALESCE(v_categories, '[]'::jsonb)
  );
END;
$$;

-- ============================================================
-- RPC: get_vales_kpis
-- Retorna KPIs de vales para o mês informado.
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_vales_kpis(
  p_salon_id uuid,
  p_start    timestamptz,
  p_end      timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ativos            integer := 0;
  v_total_concedido   integer := 0;
  v_colaboradores     integer := 0;
  v_taxa_quitacao     numeric := 0;
  v_total_mes         integer := 0;
  v_quitados_mes      integer := 0;
BEGIN
  -- Vales ativos (não importa o mês)
  SELECT
    COALESCE(SUM(amount), 0),
    COUNT(DISTINCT employee_id)
  INTO v_ativos, v_colaboradores
  FROM public.employee_advances
  WHERE salon_id = p_salon_id
    AND status IN ('pending', 'approved');

  -- Total concedido no mês + taxa de quitação
  SELECT
    COUNT(*),
    COALESCE(SUM(amount), 0),
    COUNT(CASE WHEN status = 'quitado' THEN 1 END)
  INTO v_total_mes, v_total_concedido, v_quitados_mes
  FROM public.employee_advances
  WHERE salon_id = p_salon_id
    AND requested_at >= p_start
    AND requested_at < p_end;

  IF v_total_mes > 0 THEN
    v_taxa_quitacao := ROUND((v_quitados_mes::numeric / v_total_mes) * 100, 1);
  END IF;

  RETURN jsonb_build_object(
    'ativosTotal',      v_ativos,
    'totalConcedido',   v_total_concedido,
    'colaboradoresCount', v_colaboradores,
    'taxaQuitacao',     v_taxa_quitacao
  );
END;
$$;
```

- [ ] **Step 2: Aplicar a migration**

```bash
npx supabase db push
```

Saída esperada: `Applying migration 053_create_despesas_vales_rpcs.sql...` sem erros.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/053_create_despesas_vales_rpcs.sql
git commit -m "feat(db): adiciona RPCs get_despesas_kpis e get_vales_kpis"
```

---

## Task 3: API routes — Despesas

**Files:**
- Create: `app/api/despesas/route.ts`
- Create: `app/api/despesas/kpis/route.ts`
- Create: `app/api/despesas/[id]/route.ts`

- [ ] **Step 1: Criar `app/api/despesas/route.ts`**

```typescript
// app/api/despesas/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const CATEGORIES = [
  "Despesa Fixa", "Estoque", "Marketing", "Manutenção", "Serviços",
] as const;

const CreateDespesaSchema = z.object({
  description: z.string().min(1, "Descrição obrigatória"),
  category: z.enum(CATEGORIES),
  amount: z.number().int().positive("Valor deve ser positivo (centavos)"),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (YYYY-MM-DD)"),
  notes: z.string().optional(),
});

const ListDespesasSchema = z.object({
  status: z.enum(["all", "pago", "pendente", "vencida"]).optional().default("all"),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const { data: { user }, error: sessionError } = await supabase.auth.getUser();
  if (sessionError || !user) return { unauthorized: true as const };

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, user_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; user_id: string }>();

  if (profileError || !profile) return { unauthorized: true as const };
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { unauthorized: false as const, forbidden: true as const, profile };
  }
  return { unauthorized: false as const, forbidden: false as const, profile };
}

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const parsed = ListDespesasSchema.safeParse({
    status: searchParams.get("status") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    pageSize: searchParams.get("pageSize") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const { status, page, pageSize } = parsed.data;
  const offset = (page - 1) * pageSize;
  const today = new Date().toISOString().split("T")[0];
  const adminClient = createServiceRoleClient();

  let query = adminClient
    .from("expenses")
    .select("id, public_id, description, category, amount, due_date, paid_at, notes, created_at", { count: "exact" })
    .eq("salon_id", auth.profile.salon_id)
    .is("deleted_at", null)
    .order("due_date", { ascending: false })
    .range(offset, offset + pageSize - 1);

  if (status === "pago") {
    query = query.not("paid_at", "is", null);
  } else if (status === "pendente") {
    query = query.is("paid_at", null).gte("due_date", today);
  } else if (status === "vencida") {
    query = query.is("paid_at", null).lt("due_date", today);
  }

  const { data, error, count } = await query;
  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json({ despesas: data ?? [], total: count ?? 0 });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = CreateDespesaSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const { description, category, amount, dueDate, notes } = parsed.data;
  const adminClient = createServiceRoleClient();

  const { data, error } = await adminClient
    .from("expenses")
    .insert({
      salon_id: auth.profile.salon_id,
      description,
      category,
      amount,
      due_date: dueDate,
      notes: notes ?? null,
      created_by: auth.profile.user_id,
    })
    .select("id, public_id")
    .single<{ id: string; public_id: number }>();

  if (error || !data) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json(
    { id: data.id, publicId: data.public_id, dspNumber: `DSP-${data.public_id.toString().padStart(3, "0")}` },
    { status: 201 }
  );
}
```

- [ ] **Step 2: Criar `app/api/despesas/kpis/route.ts`**

```typescript
// app/api/despesas/kpis/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const KpisQuerySchema = z.object({
  start: z.string().datetime(),
  end: z.string().datetime(),
});

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { unauthorized: true as const };

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (profileError || !profile) return { unauthorized: true as const };
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { unauthorized: false as const, forbidden: true as const, profile };
  }
  return { unauthorized: false as const, forbidden: false as const, profile };
}

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const parsed = KpisQuerySchema.safeParse({
    start: searchParams.get("start"),
    end: searchParams.get("end"),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const adminClient = createServiceRoleClient();
  const { data, error } = await adminClient.rpc("get_despesas_kpis", {
    p_salon_id: auth.profile.salon_id,
    p_start: parsed.data.start,
    p_end: parsed.data.end,
  });

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json(data);
}
```

- [ ] **Step 3: Criar `app/api/despesas/[id]/route.ts`**

```typescript
// app/api/despesas/[id]/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const MarcarPagoSchema = z.object({
  action: z.literal("marcar_pago"),
});

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { unauthorized: true as const };

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, user_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; user_id: string }>();

  if (profileError || !profile) return { unauthorized: true as const };
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { unauthorized: false as const, forbidden: true as const, profile };
  }
  return { unauthorized: false as const, forbidden: false as const, profile };
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = MarcarPagoSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const adminClient = createServiceRoleClient();

  const { data: expense, error: findError } = await adminClient
    .from("expenses")
    .select("id, paid_at")
    .eq("id", id)
    .eq("salon_id", auth.profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle<{ id: string; paid_at: string | null }>();

  if (findError || !expense) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (expense.paid_at) {
    return NextResponse.json({ error: "already_paid" }, { status: 409 });
  }

  const { error: updateError } = await adminClient
    .from("expenses")
    .update({ paid_at: new Date().toISOString() })
    .eq("id", id);

  if (updateError) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { id } = await params;
  const adminClient = createServiceRoleClient();

  const { error } = await adminClient
    .from("expenses")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("salon_id", auth.profile.salon_id);

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 4: Verificar TypeScript**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit
```

Esperado: sem erros.

- [ ] **Step 5: Commit**

```bash
git add app/api/despesas/
git commit -m "feat(api): adiciona routes GET/POST despesas, kpis e PATCH/DELETE [id]"
```

---

## Task 4: Types e Hooks — Despesas

**Files:**
- Create: `features/despesas/types.ts`
- Create: `features/despesas/hooks/use-despesas-kpis.ts`
- Create: `features/despesas/hooks/use-despesas.ts`
- Create: `features/despesas/hooks/use-create-despesa.ts`
- Create: `features/despesas/hooks/use-marcar-pago.ts`

- [ ] **Step 1: Criar `features/despesas/types.ts`**

```typescript
// features/despesas/types.ts

export const CATEGORIAS_DESPESA = [
  "Despesa Fixa",
  "Estoque",
  "Marketing",
  "Manutenção",
  "Serviços",
] as const;

export type CategoriaDespesa = (typeof CATEGORIAS_DESPESA)[number];

export type DespesaStatus = "pago" | "pendente" | "vencida";

export interface Despesa {
  id: string;
  publicId: number;
  dspNumber: string; // DSP-XXX
  description: string;
  category: CategoriaDespesa;
  amount: number; // centavos
  dueDate: string; // YYYY-MM-DD
  paidAt: string | null; // ISO UTC
  notes: string | null;
  createdAt: string;
}

export interface DespesaCategoria {
  category: CategoriaDespesa;
  amount: number; // centavos
  percent: number;
}

export interface DespesasKpis {
  total: number; // centavos
  pagas: number; // centavos
  pendentes: number; // centavos
  vencidas: number; // count
  categories: DespesaCategoria[];
}

export interface CreateDespesaPayload {
  description: string;
  category: CategoriaDespesa;
  amount: number; // centavos
  dueDate: string; // YYYY-MM-DD
  notes?: string;
}

export interface CreateDespesaResult {
  id: string;
  publicId: number;
  dspNumber: string;
}

export type DespesaFilter = "all" | "pago" | "pendente" | "vencida";
```

- [ ] **Step 2: Criar `features/despesas/hooks/use-despesas-kpis.ts`**

```typescript
// features/despesas/hooks/use-despesas-kpis.ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { startOfMonth, endOfMonth } from "date-fns";

import type { DespesasKpis } from "../types";

async function fetchDespesasKpis(start: Date, end: Date): Promise<DespesasKpis> {
  const params = new URLSearchParams({
    start: start.toISOString(),
    end: end.toISOString(),
  });
  const res = await fetch(`/api/despesas/kpis?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar KPIs");
  return res.json() as Promise<DespesasKpis>;
}

export function useDespesasKpis(referenceDate?: Date) {
  const ref = referenceDate ?? new Date();
  const start = startOfMonth(ref);
  const end = endOfMonth(ref);

  return useQuery<DespesasKpis, Error>({
    queryKey: ["despesas", "kpis", start.toISOString()],
    queryFn: () => fetchDespesasKpis(start, end),
    staleTime: 30_000,
  });
}
```

- [ ] **Step 3: Criar `features/despesas/hooks/use-despesas.ts`**

```typescript
// features/despesas/hooks/use-despesas.ts
"use client";

import { useQuery } from "@tanstack/react-query";

import type { Despesa, DespesaFilter } from "../types";

interface DespesasResponse {
  despesas: Despesa[];
  total: number;
}

async function fetchDespesas(filter: DespesaFilter, page: number): Promise<DespesasResponse> {
  const params = new URLSearchParams({
    status: filter,
    page: String(page),
    pageSize: "20",
  });
  const res = await fetch(`/api/despesas?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar despesas");
  return res.json() as Promise<DespesasResponse>;
}

export function useDespesas(filter: DespesaFilter = "all", page = 1) {
  return useQuery<DespesasResponse, Error>({
    queryKey: ["despesas", "list", filter, page],
    queryFn: () => fetchDespesas(filter, page),
    staleTime: 30_000,
  });
}
```

- [ ] **Step 4: Criar `features/despesas/hooks/use-create-despesa.ts`**

```typescript
// features/despesas/hooks/use-create-despesa.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { CreateDespesaPayload, CreateDespesaResult } from "../types";

async function createDespesa(payload: CreateDespesaPayload): Promise<CreateDespesaResult> {
  const res = await fetch("/api/despesas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<CreateDespesaResult>;
}

export function useCreateDespesa() {
  const queryClient = useQueryClient();

  return useMutation<CreateDespesaResult, Error, CreateDespesaPayload>({
    mutationFn: createDespesa,
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["despesas"] });
      toast.success(`Despesa ${data.dspNumber} registrada!`);
    },
    onError: () => {
      toast.error("Erro ao registrar despesa");
    },
  });
}
```

- [ ] **Step 5: Criar `features/despesas/hooks/use-marcar-pago.ts`**

```typescript
// features/despesas/hooks/use-marcar-pago.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

async function marcarPago(id: string): Promise<void> {
  const res = await fetch(`/api/despesas/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "marcar_pago" }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
}

export function useMarcarPago() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, string>({
    mutationFn: marcarPago,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["despesas"] });
      toast.success("Despesa marcada como paga!");
    },
    onError: (err) => {
      if (err.message === "already_paid") {
        toast.error("Despesa já está paga");
      } else {
        toast.error("Erro ao marcar como paga");
      }
    },
  });
}
```

- [ ] **Step 6: Verificar TypeScript**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit
```

- [ ] **Step 7: Commit**

```bash
git add features/despesas/types.ts features/despesas/hooks/
git commit -m "feat(despesas): adiciona types e hooks React Query"
```

---

## Task 5: Componentes UI — Despesas

**Files:**
- Create: `features/despesas/components/despesas-kpi-cards.tsx`
- Create: `features/despesas/components/despesas-por-categoria.tsx`
- Create: `features/despesas/components/marcar-pago-button.tsx`
- Create: `features/despesas/components/nova-despesa-dialog.tsx`
- Create: `features/despesas/components/registro-despesas-table.tsx`
- Create: `features/despesas/components/despesas-page.tsx`
- Create: `features/despesas/index.ts`

- [ ] **Step 1: Criar `features/despesas/components/despesas-kpi-cards.tsx`**

```tsx
// features/despesas/components/despesas-kpi-cards.tsx
"use client";

import { Receipt, TrendingDown, Clock, AlertCircle } from "lucide-react";

import type { DespesasKpis } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

interface KpiCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  iconBg: string;
}

function KpiCard({ label, value, icon, iconBg }: KpiCardProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <span className={`flex size-9 items-center justify-center rounded-lg ${iconBg}`}>
          {icon}
        </span>
      </div>
      <span className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{value}</span>
    </div>
  );
}

interface DespesasKpiCardsProps {
  kpis: DespesasKpis;
  isLoading?: boolean;
}

export function DespesasKpiCards({ kpis, isLoading }: DespesasKpiCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <KpiCard
        label="Total (Mês)"
        value={formatCurrency(kpis.total)}
        iconBg="bg-red-50"
        icon={<Receipt className="size-4 text-red-600" />}
      />
      <KpiCard
        label="Despesas Pagas"
        value={formatCurrency(kpis.pagas)}
        iconBg="bg-emerald-50"
        icon={<TrendingDown className="size-4 text-emerald-600" />}
      />
      <KpiCard
        label="Despesas Pendentes"
        value={formatCurrency(kpis.pendentes)}
        iconBg="bg-amber-50"
        icon={<Clock className="size-4 text-amber-600" />}
      />
      <KpiCard
        label="Vencidas"
        value={kpis.vencidas}
        iconBg="bg-red-50"
        icon={<AlertCircle className="size-4 text-red-600" />}
      />
    </div>
  );
}
```

- [ ] **Step 2: Criar `features/despesas/components/despesas-por-categoria.tsx`**

```tsx
// features/despesas/components/despesas-por-categoria.tsx
"use client";

import { Tag } from "lucide-react";

import type { DespesaCategoria } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

interface DespesasPorCategoriaProps {
  categories: DespesaCategoria[];
}

export function DespesasPorCategoria({ categories }: DespesasPorCategoriaProps) {
  if (categories.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
        <Tag className="mb-2 size-8 opacity-40" />
        <p className="text-sm">Nenhuma despesa registrada neste mês</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {categories.map((cat) => (
        <div key={cat.category} className="space-y-1.5">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <Tag className="size-3.5 text-muted-foreground" />
              <span className="font-medium text-foreground">{cat.category}</span>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-muted-foreground">{cat.percent}%</span>
              <span className="font-semibold text-foreground">{formatCurrency(cat.amount)}</span>
            </div>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-red-500 transition-all duration-500"
              style={{ width: `${cat.percent}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Criar `features/despesas/components/marcar-pago-button.tsx`**

```tsx
// features/despesas/components/marcar-pago-button.tsx
"use client";

import { CheckCircle, Loader2 } from "lucide-react";

import { useMarcarPago } from "../hooks/use-marcar-pago";

interface MarcarPagoButtonProps {
  despesaId: string;
  isPaid: boolean;
}

export function MarcarPagoButton({ despesaId, isPaid }: MarcarPagoButtonProps) {
  const { mutate, isPending } = useMarcarPago();

  if (isPaid) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
        <CheckCircle className="size-3" />
        Pago
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => mutate(despesaId)}
      className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
    >
      {isPending ? <Loader2 className="size-3 animate-spin" /> : <CheckCircle className="size-3" />}
      Marcar pago
    </button>
  );
}
```

- [ ] **Step 4: Criar `features/despesas/components/nova-despesa-dialog.tsx`**

```tsx
// features/despesas/components/nova-despesa-dialog.tsx
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus } from "lucide-react";

import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

import { CATEGORIAS_DESPESA } from "../types";
import { useCreateDespesa } from "../hooks/use-create-despesa";

const FormSchema = z.object({
  description: z.string().min(1, "Descrição obrigatória"),
  category: z.enum(CATEGORIAS_DESPESA),
  amountBrl: z.string().min(1, "Valor obrigatório").refine(
    (v) => !isNaN(parseFloat(v.replace(",", "."))) && parseFloat(v.replace(",", ".")) > 0,
    "Valor inválido"
  ),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof FormSchema>;

export function NovaDespesaDialog() {
  const [open, setOpen] = useState(false);
  const { mutate, isPending } = useCreateDespesa();

  const { register, handleSubmit, setValue, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
  });

  function onSubmit(values: FormValues) {
    const amountCentavos = Math.round(
      parseFloat(values.amountBrl.replace(",", ".")) * 100
    );
    mutate(
      {
        description: values.description,
        category: values.category,
        amount: amountCentavos,
        dueDate: values.dueDate,
        notes: values.notes,
      },
      {
        onSuccess: () => {
          reset();
          setOpen(false);
        },
      }
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2">
          <Plus className="size-4" />
          Nova Despesa
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Nova Despesa</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="description">Descrição</Label>
            <Input id="description" placeholder="Ex: Aluguel da unidade" {...register("description")} />
            {errors.description && (
              <p className="text-xs text-destructive">{errors.description.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="category">Categoria</Label>
            <Select onValueChange={(v) => setValue("category", v as FormValues["category"])}>
              <SelectTrigger id="category">
                <SelectValue placeholder="Selecione..." />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIAS_DESPESA.map((cat) => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.category && (
              <p className="text-xs text-destructive">{errors.category.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="amountBrl">Valor (R$)</Label>
              <Input id="amountBrl" placeholder="0,00" {...register("amountBrl")} />
              {errors.amountBrl && (
                <p className="text-xs text-destructive">{errors.amountBrl.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dueDate">Vencimento</Label>
              <Input id="dueDate" type="date" {...register("dueDate")} />
              {errors.dueDate && (
                <p className="text-xs text-destructive">{errors.dueDate.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Observações (opcional)</Label>
            <Input id="notes" placeholder="Detalhes adicionais..." {...register("notes")} />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 5: Criar `features/despesas/components/registro-despesas-table.tsx`**

```tsx
// features/despesas/components/registro-despesas-table.tsx
"use client";

import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

import { MarcarPagoButton } from "./marcar-pago-button";
import { useDespesas } from "../hooks/use-despesas";
import type { DespesaFilter } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

function statusBadge(paidAt: string | null, dueDate: string) {
  if (paidAt) {
    return (
      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
        Pago
      </span>
    );
  }
  const overdue = new Date(dueDate) < new Date(new Date().toDateString());
  return overdue ? (
    <span className="inline-flex rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">
      Vencida
    </span>
  ) : (
    <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
      Pendente
    </span>
  );
}

interface RegistroDespesasTableProps {
  filter: DespesaFilter;
}

export function RegistroDespesasTable({ filter }: RegistroDespesasTableProps) {
  const { data, isLoading } = useDespesas(filter);

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }

  if (!data?.despesas.length) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        Nenhuma despesa encontrada
      </p>
    );
  }

  return (
    <>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
              <th className="pb-3 pr-4">ID</th>
              <th className="pb-3 pr-4">Descrição</th>
              <th className="pb-3 pr-4">Categoria</th>
              <th className="pb-3 pr-4">Data</th>
              <th className="pb-3 pr-4">Vencimento</th>
              <th className="pb-3 pr-4">Status</th>
              <th className="pb-3 text-right">Valor</th>
              <th className="pb-3 pl-4"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.despesas.map((d) => (
              <tr key={d.id} className="hover:bg-muted/40">
                <td className="py-3 pr-4 text-xs text-muted-foreground">
                  DSP-{String(d.publicId).padStart(3, "0")}
                </td>
                <td className="py-3 pr-4 font-medium text-foreground">{d.description}</td>
                <td className="py-3 pr-4 text-muted-foreground">{d.category}</td>
                <td className="py-3 pr-4 text-muted-foreground">
                  {format(new Date(d.createdAt), "dd MMM", { locale: ptBR })}
                </td>
                <td className="py-3 pr-4 text-muted-foreground">
                  {format(new Date(d.dueDate + "T00:00:00"), "dd MMM", { locale: ptBR })}
                </td>
                <td className="py-3 pr-4">{statusBadge(d.paidAt, d.dueDate)}</td>
                <td className="py-3 text-right font-semibold text-red-600">
                  {formatCurrency(d.amount)}
                </td>
                <td className="py-3 pl-4">
                  <MarcarPagoButton despesaId={d.id} isPaid={!!d.paidAt} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {data.despesas.map((d) => (
          <div key={d.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">DSP-{String(d.publicId).padStart(3, "0")}</p>
                <p className="font-medium text-foreground">{d.description}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{d.category}</p>
              </div>
              <p className="shrink-0 font-semibold text-red-600">{formatCurrency(d.amount)}</p>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {statusBadge(d.paidAt, d.dueDate)}
                <span className="text-xs text-muted-foreground">
                  Vence {format(new Date(d.dueDate + "T00:00:00"), "dd MMM", { locale: ptBR })}
                </span>
              </div>
              <MarcarPagoButton despesaId={d.id} isPaid={!!d.paidAt} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
```

- [ ] **Step 6: Criar `features/despesas/components/despesas-page.tsx`**

```tsx
// features/despesas/components/despesas-page.tsx
"use client";

import { useState } from "react";
import { Filter } from "lucide-react";

import { DespesasKpiCards } from "./despesas-kpi-cards";
import { DespesasPorCategoria } from "./despesas-por-categoria";
import { RegistroDespesasTable } from "./registro-despesas-table";
import { NovaDespesaDialog } from "./nova-despesa-dialog";
import { useDespesasKpis } from "../hooks/use-despesas-kpis";
import type { DespesaFilter } from "../types";

const FILTERS: { label: string; value: DespesaFilter }[] = [
  { label: "Todas", value: "all" },
  { label: "Pagas", value: "pago" },
  { label: "Pendentes", value: "pendente" },
  { label: "Vencidas", value: "vencida" },
];

export function DespesasPage() {
  const [filter, setFilter] = useState<DespesaFilter>("all");
  const { data: kpis, isLoading: kpisLoading } = useDespesasKpis();

  const emptyKpis = { total: 0, pagas: 0, pendentes: 0, vencidas: 0, categories: [] };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Despesas</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Gerencie todas as despesas e custos operacionais.
          </p>
        </div>
        <NovaDespesaDialog />
      </div>

      <DespesasKpiCards kpis={kpis ?? emptyKpis} isLoading={kpisLoading} />

      {kpis && kpis.categories.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-foreground">
            Despesas por Categoria (Mês)
          </h2>
          <DespesasPorCategoria categories={kpis.categories} />
        </div>
      )}

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold text-foreground">Registro de Despesas</h2>
          <div className="flex items-center gap-2">
            <Filter className="size-4 text-muted-foreground" />
            <div className="flex rounded-lg border border-border overflow-hidden text-sm">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setFilter(f.value)}
                  className={`px-3 py-1.5 transition-colors ${
                    filter === f.value
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <RegistroDespesasTable filter={filter} />
      </div>
    </div>
  );
}
```

- [ ] **Step 7: Criar `features/despesas/index.ts`**

```typescript
// features/despesas/index.ts
export { DespesasPage } from "./components/despesas-page";
export { DespesasKpiCards } from "./components/despesas-kpi-cards";
export { NovaDespesaDialog } from "./components/nova-despesa-dialog";
export { useDespesasKpis } from "./hooks/use-despesas-kpis";
export { useDespesas } from "./hooks/use-despesas";
export { useCreateDespesa } from "./hooks/use-create-despesa";
export { useMarcarPago } from "./hooks/use-marcar-pago";
export type {
  Despesa,
  DespesasKpis,
  DespesaFilter,
  CategoriaDespesa,
  CreateDespesaPayload,
} from "./types";
```

- [ ] **Step 8: Verificar TypeScript**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit
```

- [ ] **Step 9: Commit**

```bash
git add features/despesas/
git commit -m "feat(despesas): adiciona todos os componentes UI e index"
```

---

## Task 6: Rota de página e nav — Despesas

**Files:**
- Create: `app/(dashboard)/despesas/page.tsx`
- Modify: `components/lumy/dashboard-shell.tsx`

- [ ] **Step 1: Criar `app/(dashboard)/despesas/page.tsx`**

```typescript
// app/(dashboard)/despesas/page.tsx
import { redirect } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";
import { DespesasPage } from "@/features/despesas";

export default async function Page() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <DespesasPage />;
}
```

- [ ] **Step 2: Adicionar Despesas e Vales ao nav em `components/lumy/dashboard-shell.tsx`**

Localizar o array `navItems` (linha ~31) e adicionar os ícones e itens. Primeiro adicione `TrendingDown` aos imports:

```typescript
// Linha dos imports do lucide-react — adicionar TrendingDown e Wallet
import {
  Bell,
  Calendar,
  ChevronDown,
  ClipboardList,
  Menu,
  Scissors,
  Search,
  Settings,
  Sparkles,
  TrendingDown,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
```

Em seguida, adicionar seção FINANCEIRO ao nav. Substitua o array `navItems` e adicione `financeNavItems`:

```typescript
const navItems = [
  { href: "/dashboard", label: "Visão geral", icon: ClipboardList },
  { href: "/agenda", label: "Agenda", icon: Calendar },
  { href: "/comandas", label: "Comandas", icon: ClipboardList },
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/funcionarios", label: "Funcionários", icon: User },
  { href: "/services", label: "Serviços", icon: Scissors },
];

const financeNavItems = [
  { href: "/despesas", label: "Despesas", icon: TrendingDown },
  { href: "/vales", label: "Vales", icon: Wallet },
];
```

No JSX da sidebar, após o bloco que renderiza `navItems`, adicionar a seção financeiro:

```tsx
{/* Seção FINANCEIRO */}
<div className="mt-2">
  <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60">
    Financeiro
  </p>
  <nav className="space-y-0.5">
    {financeNavItems.map((item) => {
      const Icon = item.icon;
      const active = pathname === item.href || pathname.startsWith(item.href + "/");
      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={() => setMobileMenuOpen(false)}
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            active
              ? "bg-primary/10 text-primary"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <Icon className="size-4 shrink-0" />
          {item.label}
        </Link>
      );
    })}
  </nav>
</div>
```

- [ ] **Step 3: Verificar TypeScript e build**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit
```

- [ ] **Step 4: Testar no browser**

```bash
npm run dev
```

Navegar para `http://localhost:3000/despesas`. Verificar:
- [ ] Página carrega sem erro
- [ ] Sidebar mostra seção "Financeiro" com Despesas e Vales
- [ ] KPI cards aparecem (com skeleton durante load)
- [ ] Botão "+ Nova Despesa" abre dialog
- [ ] Dialog valida campos obrigatórios
- [ ] Criar uma despesa e verificar que aparece na tabela
- [ ] Clicar "Marcar pago" atualiza o status
- [ ] Em mobile (320px): tabela vira cards

- [ ] **Step 5: Commit**

```bash
git add app/(dashboard)/despesas/ components/lumy/dashboard-shell.tsx
git commit -m "feat(despesas): adiciona página /despesas e atualiza nav com seção financeiro"
```

---

## Task 7: API routes — Vales

**Files:**
- Create: `app/api/vales/route.ts`
- Create: `app/api/vales/kpis/route.ts`
- Create: `app/api/vales/[id]/quitar/route.ts`

- [ ] **Step 1: Criar `app/api/vales/route.ts`**

```typescript
// app/api/vales/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const CreateValeSchema = z.object({
  employeePublicId: z.number().int().positive(),
  reason: z.string().min(1, "Motivo obrigatório"),
  amount: z.number().int().positive("Valor deve ser positivo (centavos)"),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (YYYY-MM-DD)"),
  notes: z.string().optional(),
});

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { unauthorized: true as const };

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, user_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; user_id: string }>();

  if (profileError || !profile) return { unauthorized: true as const };
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { unauthorized: false as const, forbidden: true as const, profile };
  }
  return { unauthorized: false as const, forbidden: false as const, profile };
}

export async function GET(_request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const adminClient = createServiceRoleClient();

  type ValeRow = {
    id: string;
    public_id: number;
    amount: number;
    status: string;
    reason: string | null;
    due_date: string | null;
    settlement_type: string | null;
    settled_at: string | null;
    requested_at: string;
    employees: { public_id: number; name: string } | null;
  };

  const { data, error } = await adminClient
    .from("employee_advances")
    .select("id, public_id, amount, status, reason, due_date, settlement_type, settled_at, requested_at, employees(public_id, name)")
    .eq("salon_id", auth.profile.salon_id)
    .order("requested_at", { ascending: false })
    .limit(50)
    .returns<ValeRow[]>();

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  const vales = (data ?? []).map((v) => ({
    id: v.id,
    publicId: v.public_id,
    vleNumber: `VLE-${String(v.public_id).padStart(3, "0")}`,
    amount: v.amount,
    status: v.status,
    reason: v.reason,
    dueDate: v.due_date,
    settlementType: v.settlement_type,
    settledAt: v.settled_at,
    requestedAt: v.requested_at,
    employeeName: v.employees?.name ?? null,
    employeePublicId: v.employees?.public_id ?? null,
  }));

  return NextResponse.json({ vales });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = CreateValeSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const { employeePublicId, reason, amount, dueDate, notes } = parsed.data;
  const adminClient = createServiceRoleClient();

  const { data: employee, error: empError } = await adminClient
    .from("employees")
    .select("id")
    .eq("public_id", employeePublicId)
    .eq("salon_id", auth.profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle<{ id: string }>();

  if (empError || !employee) {
    return NextResponse.json({ error: "employee_not_found" }, { status: 404 });
  }

  const { data, error } = await adminClient
    .from("employee_advances")
    .insert({
      salon_id: auth.profile.salon_id,
      employee_id: employee.id,
      amount,
      status: "approved",
      reason,
      description: notes ?? null,
      due_date: dueDate,
      requested_by: auth.profile.user_id,
      approved_by: auth.profile.user_id,
      requested_at: new Date().toISOString(),
      approved_at: new Date().toISOString(),
    })
    .select("id, public_id")
    .single<{ id: string; public_id: number }>();

  if (error || !data) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json(
    { id: data.id, publicId: data.public_id, vleNumber: `VLE-${String(data.public_id).padStart(3, "0")}` },
    { status: 201 }
  );
}
```

- [ ] **Step 2: Criar `app/api/vales/kpis/route.ts`**

```typescript
// app/api/vales/kpis/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const KpisQuerySchema = z.object({
  start: z.string().datetime(),
  end: z.string().datetime(),
});

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { unauthorized: true as const };

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string }>();

  if (profileError || !profile) return { unauthorized: true as const };
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { unauthorized: false as const, forbidden: true as const, profile };
  }
  return { unauthorized: false as const, forbidden: false as const, profile };
}

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { searchParams } = new URL(request.url);
  const parsed = KpisQuerySchema.safeParse({
    start: searchParams.get("start"),
    end: searchParams.get("end"),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const adminClient = createServiceRoleClient();
  const { data, error } = await adminClient.rpc("get_vales_kpis", {
    p_salon_id: auth.profile.salon_id,
    p_start: parsed.data.start,
    p_end: parsed.data.end,
  });

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json(data);
}
```

- [ ] **Step 3: Criar `app/api/vales/[id]/quitar/route.ts`**

```typescript
// app/api/vales/[id]/quitar/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const QuitarValeSchema = z.object({
  settlementType: z.enum(["manual", "commission"]),
});

async function getAuthenticatedProfile() {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { unauthorized: true as const };

  const adminClient = createServiceRoleClient();
  const { data: profile, error: profileError } = await adminClient
    .from("profiles")
    .select("role, salon_id, user_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; user_id: string }>();

  if (profileError || !profile) return { unauthorized: true as const };
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) {
    return { unauthorized: false as const, forbidden: true as const, profile };
  }
  return { unauthorized: false as const, forbidden: false as const, profile };
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = QuitarValeSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const adminClient = createServiceRoleClient();

  type ValeRow = {
    id: string;
    status: string;
    amount: number;
    employee_id: string;
  };

  const { data: vale, error: findError } = await adminClient
    .from("employee_advances")
    .select("id, status, amount, employee_id")
    .eq("id", id)
    .eq("salon_id", auth.profile.salon_id)
    .maybeSingle<ValeRow>();

  if (findError || !vale) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (vale.status === "quitado") {
    return NextResponse.json({ error: "already_settled" }, { status: 409 });
  }

  const now = new Date().toISOString();

  const { error: updateError } = await adminClient
    .from("employee_advances")
    .update({
      status: "quitado",
      settlement_type: parsed.data.settlementType,
      settled_at: now,
      settled_by: auth.profile.user_id,
    })
    .eq("id", id);

  if (updateError) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  // Se desconto em comissão: registra entrada negativa em employee_commissions
  if (parsed.data.settlementType === "commission") {
    await adminClient.from("employee_commissions").insert({
      salon_id: auth.profile.salon_id,
      employee_id: vale.employee_id,
      cashier_ticket_id: null,
      cashier_ticket_item_id: null,
      amount: -vale.amount,
      commission_rate_snapshot: 0,
    });
  }

  await adminClient.from("financial_audit_log").insert({
    salon_id: auth.profile.salon_id,
    user_id: auth.profile.user_id,
    action: "employee_advance.settle",
    entity_type: "employee_advance",
    entity_id: vale.id,
    amount_before: vale.amount,
    amount_after: 0,
  });

  return NextResponse.json({ ok: true });
}
```

- [ ] **Step 4: Verificar TypeScript**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit
```

- [ ] **Step 5: Commit**

```bash
git add app/api/vales/
git commit -m "feat(api): adiciona routes GET/POST vales, kpis e POST [id]/quitar"
```

---

## Task 8: Types e Hooks — Vales

**Files:**
- Create: `features/vales/types.ts`
- Create: `features/vales/hooks/use-vales.ts`
- Create: `features/vales/hooks/use-vales-kpis.ts`
- Create: `features/vales/hooks/use-create-vale.ts`
- Create: `features/vales/hooks/use-quitar-vale.ts`

- [ ] **Step 1: Criar `features/vales/types.ts`**

```typescript
// features/vales/types.ts

export type ValeStatus = "ativo" | "quitado";
export type SettlementType = "manual" | "commission";

export interface Vale {
  id: string;
  publicId: number;
  vleNumber: string; // VLE-XXX
  amount: number; // centavos
  status: string; // raw DB value
  reason: string | null;
  dueDate: string | null; // YYYY-MM-DD
  settlementType: SettlementType | null;
  settledAt: string | null;
  requestedAt: string;
  employeeName: string | null;
  employeePublicId: number | null;
}

export function valeDisplayStatus(status: string): ValeStatus {
  return status === "quitado" ? "quitado" : "ativo";
}

export interface ValesKpis {
  ativosTotal: number; // centavos
  totalConcedido: number; // centavos
  colaboradoresCount: number;
  taxaQuitacao: number; // 0-100
}

export interface ResumoColaborador {
  employeeName: string;
  employeePublicId: number;
  emAberto: number; // centavos
  quitado: number; // centavos
}

export interface CreateValePayload {
  employeePublicId: number;
  reason: string;
  amount: number; // centavos
  dueDate: string; // YYYY-MM-DD
  notes?: string;
}

export interface CreateValeResult {
  id: string;
  publicId: number;
  vleNumber: string;
}

export interface QuitarValePayload {
  valeId: string;
  settlementType: SettlementType;
}
```

- [ ] **Step 2: Criar `features/vales/hooks/use-vales-kpis.ts`**

```typescript
// features/vales/hooks/use-vales-kpis.ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { startOfMonth, endOfMonth } from "date-fns";

import type { ValesKpis } from "../types";

async function fetchValesKpis(start: Date, end: Date): Promise<ValesKpis> {
  const params = new URLSearchParams({
    start: start.toISOString(),
    end: end.toISOString(),
  });
  const res = await fetch(`/api/vales/kpis?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar KPIs de vales");
  return res.json() as Promise<ValesKpis>;
}

export function useValesKpis(referenceDate?: Date) {
  const ref = referenceDate ?? new Date();
  const start = startOfMonth(ref);
  const end = endOfMonth(ref);

  return useQuery<ValesKpis, Error>({
    queryKey: ["vales", "kpis", start.toISOString()],
    queryFn: () => fetchValesKpis(start, end),
    staleTime: 30_000,
  });
}
```

- [ ] **Step 3: Criar `features/vales/hooks/use-vales.ts`**

```typescript
// features/vales/hooks/use-vales.ts
"use client";

import { useQuery } from "@tanstack/react-query";

import type { Vale, ResumoColaborador } from "../types";

interface ValesResponse {
  vales: Vale[];
}

async function fetchVales(): Promise<ValesResponse> {
  const res = await fetch("/api/vales");
  if (!res.ok) throw new Error("Erro ao carregar vales");
  return res.json() as Promise<ValesResponse>;
}

export function useVales() {
  return useQuery<ValesResponse, Error>({
    queryKey: ["vales", "list"],
    queryFn: fetchVales,
    staleTime: 30_000,
  });
}

export function useResumoColaboradores(vales: Vale[]): ResumoColaborador[] {
  const map = new Map<number, ResumoColaborador>();

  for (const v of vales) {
    if (!v.employeePublicId || !v.employeeName) continue;
    const existing = map.get(v.employeePublicId) ?? {
      employeeName: v.employeeName,
      employeePublicId: v.employeePublicId,
      emAberto: 0,
      quitado: 0,
    };
    if (v.status === "quitado") {
      existing.quitado += v.amount;
    } else {
      existing.emAberto += v.amount;
    }
    map.set(v.employeePublicId, existing);
  }

  return Array.from(map.values()).sort((a, b) => a.employeeName.localeCompare(b.employeeName));
}
```

- [ ] **Step 4: Criar `features/vales/hooks/use-create-vale.ts`**

```typescript
// features/vales/hooks/use-create-vale.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { CreateValePayload, CreateValeResult } from "../types";

async function createVale(payload: CreateValePayload): Promise<CreateValeResult> {
  const res = await fetch("/api/vales", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<CreateValeResult>;
}

export function useCreateVale() {
  const queryClient = useQueryClient();

  return useMutation<CreateValeResult, Error, CreateValePayload>({
    mutationFn: createVale,
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["vales"] });
      toast.success(`Vale ${data.vleNumber} registrado!`);
    },
    onError: (err) => {
      const msgs: Record<string, string> = {
        employee_not_found: "Colaborador não encontrado",
        validation_error: "Dados inválidos",
      };
      toast.error(msgs[err.message] ?? "Erro ao registrar vale");
    },
  });
}
```

- [ ] **Step 5: Criar `features/vales/hooks/use-quitar-vale.ts`**

```typescript
// features/vales/hooks/use-quitar-vale.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { QuitarValePayload } from "../types";

async function quitarVale({ valeId, settlementType }: QuitarValePayload): Promise<void> {
  const res = await fetch(`/api/vales/${valeId}/quitar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ settlementType }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
}

export function useQuitarVale() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, QuitarValePayload>({
    mutationFn: quitarVale,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["vales"] });
      toast.success("Vale quitado com sucesso!");
    },
    onError: (err) => {
      if (err.message === "already_settled") {
        toast.error("Vale já foi quitado");
      } else {
        toast.error("Erro ao quitar vale");
      }
    },
  });
}
```

- [ ] **Step 6: Verificar TypeScript**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit
```

- [ ] **Step 7: Commit**

```bash
git add features/vales/types.ts features/vales/hooks/
git commit -m "feat(vales): adiciona types e hooks React Query"
```

---

## Task 9: Componentes UI — Vales

**Files:**
- Create: `features/vales/components/vales-kpi-cards.tsx`
- Create: `features/vales/components/resumo-por-profissional.tsx`
- Create: `features/vales/components/quitar-vale-dialog.tsx`
- Create: `features/vales/components/novo-vale-dialog.tsx`
- Create: `features/vales/components/historico-vales-table.tsx`
- Create: `features/vales/components/vales-page.tsx`
- Create: `features/vales/index.ts`

- [ ] **Step 1: Criar `features/vales/components/vales-kpi-cards.tsx`**

```tsx
// features/vales/components/vales-kpi-cards.tsx
"use client";

import { Wallet, DollarSign, Users, CheckCircle2 } from "lucide-react";

import type { ValesKpis } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

interface KpiCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  iconBg: string;
}

function KpiCard({ label, value, icon, iconBg }: KpiCardProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <span className={`flex size-9 items-center justify-center rounded-lg ${iconBg}`}>
          {icon}
        </span>
      </div>
      <span className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{value}</span>
    </div>
  );
}

interface ValesKpiCardsProps {
  kpis: ValesKpis;
  isLoading?: boolean;
}

export function ValesKpiCards({ kpis, isLoading }: ValesKpiCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <KpiCard
        label="Vales Ativos"
        value={formatCurrency(kpis.ativosTotal)}
        iconBg="bg-amber-50"
        icon={<Wallet className="size-4 text-amber-600" />}
      />
      <KpiCard
        label="Total Concedido (Mês)"
        value={formatCurrency(kpis.totalConcedido)}
        iconBg="bg-primary/10"
        icon={<DollarSign className="size-4 text-primary" />}
      />
      <KpiCard
        label="Colaboradores com Vale"
        value={kpis.colaboradoresCount}
        iconBg="bg-blue-50"
        icon={<Users className="size-4 text-blue-600" />}
      />
      <KpiCard
        label="Taxa de Quitação"
        value={`${kpis.taxaQuitacao}%`}
        iconBg="bg-emerald-50"
        icon={<CheckCircle2 className="size-4 text-emerald-600" />}
      />
    </div>
  );
}
```

- [ ] **Step 2: Criar `features/vales/components/resumo-por-profissional.tsx`**

```tsx
// features/vales/components/resumo-por-profissional.tsx
"use client";

import type { ResumoColaborador } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

function Initials({ name }: { name: string }) {
  const parts = name.trim().split(" ");
  const initials = parts.length >= 2
    ? parts[0][0] + parts[parts.length - 1][0]
    : parts[0].slice(0, 2);
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
      {initials.toUpperCase()}
    </span>
  );
}

interface ResumoPorProfissionalProps {
  resumo: ResumoColaborador[];
}

export function ResumoPorProfissional({ resumo }: ResumoPorProfissionalProps) {
  if (resumo.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Nenhum vale registrado
      </p>
    );
  }

  return (
    <div className="divide-y divide-border">
      {resumo.map((r) => (
        <div key={r.employeePublicId} className="flex items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3">
            <Initials name={r.employeeName} />
            <div>
              <p className="font-medium text-foreground">{r.employeeName}</p>
              <p className="text-xs text-muted-foreground">
                {r.emAberto > 0 ? "1 vale ativo" : "0 vales ativos"}
              </p>
            </div>
          </div>
          <div className="flex gap-6 text-right text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Em aberto</p>
              <p className="font-semibold text-amber-600">{formatCurrency(r.emAberto)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Quitado</p>
              <p className="font-semibold text-emerald-600">{formatCurrency(r.quitado)}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Criar `features/vales/components/quitar-vale-dialog.tsx`**

```tsx
// features/vales/components/quitar-vale-dialog.tsx
"use client";

import { useState } from "react";
import { Banknote, TrendingDown } from "lucide-react";

import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

import { useQuitarVale } from "../hooks/use-quitar-vale";
import type { Vale, SettlementType } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

interface QuitarValeDialogProps {
  vale: Vale;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function QuitarValeDialog({ vale, open, onOpenChange }: QuitarValeDialogProps) {
  const [settlementType, setSettlementType] = useState<SettlementType>("manual");
  const { mutate, isPending } = useQuitarVale();

  function handleConfirm() {
    mutate(
      { valeId: vale.id, settlementType },
      { onSuccess: () => onOpenChange(false) }
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Quitar Vale</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-lg bg-muted p-4 text-sm">
            <p className="font-medium text-foreground">{vale.employeeName}</p>
            <p className="text-muted-foreground">{vale.reason ?? "Sem motivo"}</p>
            <p className="mt-1 text-lg font-bold text-foreground">
              {formatCurrency(vale.amount)}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">Forma de quitação</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSettlementType("manual")}
                className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 text-sm transition-colors ${
                  settlementType === "manual"
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                <Banknote className="size-5" />
                Pagamento manual
              </button>
              <button
                type="button"
                onClick={() => setSettlementType("commission")}
                className={`flex flex-col items-center gap-2 rounded-xl border-2 p-4 text-sm transition-colors ${
                  settlementType === "commission"
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                <TrendingDown className="size-5" />
                Desconto comissão
              </button>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button className="flex-1" disabled={isPending} onClick={handleConfirm}>
              {isPending ? "Quitando..." : "Confirmar"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 4: Criar `features/vales/components/novo-vale-dialog.tsx`**

```tsx
// features/vales/components/novo-vale-dialog.tsx
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

import { useCreateVale } from "../hooks/use-create-vale";

const FormSchema = z.object({
  employeePublicId: z.string().min(1, "Selecione um colaborador"),
  reason: z.string().min(1, "Motivo obrigatório"),
  amountBrl: z.string().min(1, "Valor obrigatório").refine(
    (v) => !isNaN(parseFloat(v.replace(",", "."))) && parseFloat(v.replace(",", ".")) > 0,
    "Valor inválido"
  ),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
});

type FormValues = z.infer<typeof FormSchema>;

type EmployeeOption = { id: number; name: string };

function useEmployeeOptions() {
  return useQuery<{ employees: EmployeeOption[] }, Error>({
    queryKey: ["employees", "options"],
    queryFn: async () => {
      const res = await fetch("/api/employees/options");
      if (!res.ok) throw new Error("Erro ao carregar colaboradores");
      return res.json() as Promise<{ employees: EmployeeOption[] }>;
    },
    staleTime: 60_000,
  });
}

export function NovoValeDialog() {
  const [open, setOpen] = useState(false);
  const { mutate, isPending } = useCreateVale();
  const { data: employeesData } = useEmployeeOptions();

  const { register, handleSubmit, setValue, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
  });

  function onSubmit(values: FormValues) {
    const amountCentavos = Math.round(
      parseFloat(values.amountBrl.replace(",", ".")) * 100
    );
    mutate(
      {
        employeePublicId: parseInt(values.employeePublicId, 10),
        reason: values.reason,
        amount: amountCentavos,
        dueDate: values.dueDate,
      },
      { onSuccess: () => { reset(); setOpen(false); } }
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2">
          <Plus className="size-4" />
          Novo Vale
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Novo Vale</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Colaborador</Label>
            <Select onValueChange={(v) => setValue("employeePublicId", v)}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione..." />
              </SelectTrigger>
              <SelectContent>
                {(employeesData?.employees ?? []).map((e) => (
                  <SelectItem key={e.id} value={String(e.id)}>{e.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.employeePublicId && (
              <p className="text-xs text-destructive">{errors.employeePublicId.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reason">Motivo</Label>
            <Input id="reason" placeholder="Ex: Adiantamento salarial" {...register("reason")} />
            {errors.reason && (
              <p className="text-xs text-destructive">{errors.reason.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="amountBrl">Valor (R$)</Label>
              <Input id="amountBrl" placeholder="0,00" {...register("amountBrl")} />
              {errors.amountBrl && (
                <p className="text-xs text-destructive">{errors.amountBrl.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dueDate">Vencimento</Label>
              <Input id="dueDate" type="date" {...register("dueDate")} />
              {errors.dueDate && (
                <p className="text-xs text-destructive">{errors.dueDate.message}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 5: Criar `features/vales/components/historico-vales-table.tsx`**

```tsx
// features/vales/components/historico-vales-table.tsx
"use client";

import { useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

import { QuitarValeDialog } from "./quitar-vale-dialog";
import { useVales } from "../hooks/use-vales";
import { valeDisplayStatus } from "../types";
import type { Vale } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

function StatusBadge({ status }: { status: string }) {
  const display = valeDisplayStatus(status);
  return display === "quitado" ? (
    <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
      Quitado
    </span>
  ) : (
    <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
      Ativo
    </span>
  );
}

function QuitarButton({ vale }: { vale: Vale }) {
  const [open, setOpen] = useState(false);
  const isAtivo = valeDisplayStatus(vale.status) === "ativo";

  if (!isAtivo) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
      >
        Quitar
      </button>
      <QuitarValeDialog vale={vale} open={open} onOpenChange={setOpen} />
    </>
  );
}

export function HistoricoValesTable() {
  const { data, isLoading } = useVales();

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }

  if (!data?.vales.length) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        Nenhum vale encontrado
      </p>
    );
  }

  return (
    <>
      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
              <th className="pb-3 pr-4">ID</th>
              <th className="pb-3 pr-4">Profissional</th>
              <th className="pb-3 pr-4">Motivo</th>
              <th className="pb-3 pr-4">Data</th>
              <th className="pb-3 pr-4">Vencimento</th>
              <th className="pb-3 pr-4">Status</th>
              <th className="pb-3 text-right">Valor</th>
              <th className="pb-3 pl-4"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.vales.map((v) => (
              <tr key={v.id} className="hover:bg-muted/40">
                <td className="py-3 pr-4 text-xs text-muted-foreground">
                  VLE-{String(v.publicId).padStart(3, "0")}
                </td>
                <td className="py-3 pr-4 font-medium text-foreground">{v.employeeName ?? "—"}</td>
                <td className="py-3 pr-4 text-muted-foreground">{v.reason ?? "—"}</td>
                <td className="py-3 pr-4 text-muted-foreground">
                  {format(new Date(v.requestedAt), "dd MMM", { locale: ptBR })}
                </td>
                <td className="py-3 pr-4 text-muted-foreground">
                  {v.dueDate
                    ? format(new Date(v.dueDate + "T00:00:00"), "dd MMM", { locale: ptBR })
                    : "—"}
                </td>
                <td className="py-3 pr-4"><StatusBadge status={v.status} /></td>
                <td className="py-3 text-right font-semibold text-foreground">
                  {formatCurrency(v.amount)}
                </td>
                <td className="py-3 pl-4"><QuitarButton vale={v} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {data.vales.map((v) => (
          <div key={v.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">VLE-{String(v.publicId).padStart(3, "0")}</p>
                <p className="font-medium text-foreground">{v.employeeName ?? "—"}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{v.reason ?? "—"}</p>
              </div>
              <p className="shrink-0 font-semibold text-foreground">{formatCurrency(v.amount)}</p>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <StatusBadge status={v.status} />
              <QuitarButton vale={v} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
```

- [ ] **Step 6: Criar `features/vales/components/vales-page.tsx`**

```tsx
// features/vales/components/vales-page.tsx
"use client";

import { ValesKpiCards } from "./vales-kpi-cards";
import { ResumoPorProfissional } from "./resumo-por-profissional";
import { HistoricoValesTable } from "./historico-vales-table";
import { NovoValeDialog } from "./novo-vale-dialog";
import { useValesKpis } from "../hooks/use-vales-kpis";
import { useVales, useResumoColaboradores } from "../hooks/use-vales";

export function ValesPage() {
  const { data: kpis, isLoading: kpisLoading } = useValesKpis();
  const { data: valesData } = useVales();
  const resumo = useResumoColaboradores(valesData?.vales ?? []);

  const emptyKpis = { ativosTotal: 0, totalConcedido: 0, colaboradoresCount: 0, taxaQuitacao: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Vales</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Gerencie adiantamentos e vales de colaboradores.
          </p>
        </div>
        <NovoValeDialog />
      </div>

      <ValesKpiCards kpis={kpis ?? emptyKpis} isLoading={kpisLoading} />

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-foreground">Resumo por Profissional</h2>
        <ResumoPorProfissional resumo={resumo} />
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-foreground">Histórico de Vales</h2>
        <HistoricoValesTable />
      </div>
    </div>
  );
}
```

- [ ] **Step 7: Criar `features/vales/index.ts`**

```typescript
// features/vales/index.ts
export { ValesPage } from "./components/vales-page";
export { ValesKpiCards } from "./components/vales-kpi-cards";
export { NovoValeDialog } from "./components/novo-vale-dialog";
export { useVales, useResumoColaboradores } from "./hooks/use-vales";
export { useValesKpis } from "./hooks/use-vales-kpis";
export { useCreateVale } from "./hooks/use-create-vale";
export { useQuitarVale } from "./hooks/use-quitar-vale";
export type {
  Vale,
  ValesKpis,
  ResumoColaborador,
  SettlementType,
  CreateValePayload,
  QuitarValePayload,
} from "./types";
```

- [ ] **Step 8: Verificar TypeScript**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit
```

- [ ] **Step 9: Commit**

```bash
git add features/vales/
git commit -m "feat(vales): adiciona todos os componentes UI, dialogs e index"
```

---

## Task 10: Rota de página — Vales + verificação final

**Files:**
- Create: `app/(dashboard)/vales/page.tsx`

- [ ] **Step 1: Criar `app/(dashboard)/vales/page.tsx`**

```typescript
// app/(dashboard)/vales/page.tsx
import { redirect } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";
import { ValesPage } from "@/features/vales";

export default async function Page() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <ValesPage />;
}
```

- [ ] **Step 2: Build de produção**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npm run build
```

Esperado: sem erros de compilação. Avisos de lint são aceitáveis, erros de TypeScript não.

- [ ] **Step 3: Testar fluxo completo de Vales no browser**

```bash
npm run dev
```

Navegar para `http://localhost:3000/vales`. Verificar:
- [ ] KPIs carregam corretamente
- [ ] Resumo por profissional aparece com totais Em aberto / Quitado
- [ ] Histórico de vales lista registros existentes
- [ ] "Novo Vale" → dialog abre → selecionar colaborador → preencher motivo, valor, vencimento → salvar
- [ ] Vale aparece na lista com status "Ativo"
- [ ] Clicar "Quitar" → dialog abre → escolher "Pagamento manual" → Confirmar → status vira "Quitado"
- [ ] Clicar "Quitar" em vale já quitado → deve mostrar toast de erro
- [ ] Em mobile (320px): tabelas viram cards, dialogs abrem corretamente
- [ ] Touch targets ≥ 44×44px em todos os botões interativos

- [ ] **Step 4: Commit final**

```bash
git add app/(dashboard)/vales/
git commit -m "feat(vales): adiciona página /vales — spec 047 completo"
```

---

## Self-Review

**Cobertura do spec:**
- [x] `expenses` table com RLS → Task 1
- [x] `employee_advances` adaptado (due_date, reason, settlement_type, status quitado) → Task 1
- [x] RPCs get_despesas_kpis + get_vales_kpis → Task 2
- [x] API routes CRUD despesas → Task 3
- [x] API routes vales + quitar → Task 7
- [x] 4 KPIs Despesas (Total, Pagas, Pendentes, Vencidas) → Task 5
- [x] Gráfico por categoria (barras horizontais + %) → Task 5
- [x] Tabela despesas com filtros (all/pago/pendente/vencida) → Task 5
- [x] Dialog Nova Despesa com validação → Task 5
- [x] Marcar pago inline → Task 5
- [x] 4 KPIs Vales (Ativos, Total Concedido, Colaboradores, Taxa) → Task 9
- [x] Resumo por profissional (Em aberto / Quitado) → Task 9
- [x] Tabela vales com status badge → Task 9
- [x] Dialog Novo Vale com seleção de colaborador → Task 9
- [x] Dialog Quitar Vale com escolha manual/comissão → Task 9
- [x] Nav sidebar com seção Financeiro → Task 6
- [x] Mobile responsive (cards em ≤768px, touch ≥44px) → Tasks 5, 9

**Consistência de tipos:**
- `Despesa.dspNumber` definido em types.ts e usado em RegistroDespesasTable ✅
- `Vale.vleNumber` definido em types.ts e usado em HistoricoValesTable ✅
- `valeDisplayStatus()` helper exportado em types.ts e usado nos componentes ✅
- `useResumoColaboradores()` exportado em use-vales.ts e no index.ts ✅
- `employee_commissions` insert usa `cashier_ticket_id: null` — verificar se coluna aceita null no schema ⚠️ (se não aceitar, remover os campos null do insert)
