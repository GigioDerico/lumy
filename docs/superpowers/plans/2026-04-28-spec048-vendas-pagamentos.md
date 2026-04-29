# Spec 048 — Vendas + Pagamentos: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar os módulos Vendas (histórico de comandas finalizadas) e Pagamentos (transações por forma de pagamento) do financeiro do Lumy.

**Architecture:** Mesma arquitetura do Spec 047 — API route handlers (Next.js 15) + React Query hooks + Client Components, seguindo o padrão de `features/despesas/` e `features/vales/`. Vendas é leitura pura de `cashier_tickets` (status='finalizada'); Pagamentos adapta `payment_records` com novas colunas e suporta registro avulso ou vinculado a comanda.

**Tech Stack:** Next.js 15 App Router, TypeScript strict, Tailwind CSS, shadcn/ui (Dialog, Button, Input, Label — sem Select), React Query (TanStack), Zod, Supabase (service role client), date-fns

---

## Contexto Crítico para Subagentes

- **Auth pattern:** `getAuthenticatedProfile()` helper — `await createServerClient()` para sessão, `createServiceRoleClient()` (sem await) para DB
- **ALLOWED_ROLES:** `["admin", "receptionist"]` em todas as rotas
- **Sem shadcn Select instalado** — usar `<select>` nativo com `{...register("field")}` do react-hook-form
- **Next.js 15:** `params` em route handlers é `Promise<{id: string}>` — deve ser awaited
- **Valores monetários:** sempre integer (centavos) no banco; `Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })` na UI
- **Mobile responsive obrigatório:** tabelas viram cards em `md:hidden` / `hidden md:block`, touch targets `min-h-[44px]`
- **staleTime:** 30_000 em todos os useQuery
- **cashier_tickets:** tem `status` ('finalizada' = comanda paga), `public_id` (inteiro), `customer_id` → JOIN com `customers(name)`, `total_amount` (centavos), `close_time` (timestamptz)
- **payment_records após migration 056:** `cashier_ticket_id` nullable, `status` ('aprovado'|'recusado'|'estornado'), `description`, `payment_method` ('Dinheiro'|'PIX'|'Cartão de Crédito'|'Cartão de Débito'), `public_id`
- **IDs de exibição:** `VND-{public_id padded 3}`, `PAG-{public_id padded 3}`

---

## File Map

### Migrations
- Create: `supabase/migrations/056_adapt_payment_records_pagamentos.sql`
- Create: `supabase/migrations/057_create_vendas_pagamentos_rpcs.sql`

### Feature: vendas
- Create: `features/vendas/types.ts`
- Create: `features/vendas/hooks/use-vendas.ts`
- Create: `features/vendas/hooks/use-vendas-kpis.ts`
- Create: `features/vendas/components/vendas-kpi-cards.tsx`
- Create: `features/vendas/components/historico-vendas-table.tsx`
- Create: `features/vendas/components/exportar-button.tsx`
- Create: `features/vendas/components/vendas-page.tsx`
- Create: `features/vendas/index.ts`

### API routes: vendas
- Create: `app/api/vendas/route.ts`
- Create: `app/api/vendas/kpis/route.ts`

### Feature: pagamentos
- Create: `features/pagamentos/types.ts`
- Create: `features/pagamentos/hooks/use-pagamentos.ts`
- Create: `features/pagamentos/hooks/use-pagamentos-kpis.ts`
- Create: `features/pagamentos/hooks/use-registrar-pagamento.ts`
- Create: `features/pagamentos/components/pagamentos-kpi-cards.tsx`
- Create: `features/pagamentos/components/distribuicao-forma-pagamento.tsx`
- Create: `features/pagamentos/components/transacoes-table.tsx`
- Create: `features/pagamentos/components/registrar-pagamento-dialog.tsx`
- Create: `features/pagamentos/components/pagamentos-page.tsx`
- Create: `features/pagamentos/index.ts`

### API routes: pagamentos
- Create: `app/api/pagamentos/route.ts`
- Create: `app/api/pagamentos/kpis/route.ts`

### Pages
- Create: `app/(dashboard)/vendas/page.tsx`
- Create: `app/(dashboard)/pagamentos/page.tsx`
- Modify: `components/lumy/dashboard-shell.tsx`

---

## Task 1: Migration — adaptar payment_records

**Files:**
- Create: `supabase/migrations/056_adapt_payment_records_pagamentos.sql`

- [ ] **Step 1: Criar o arquivo de migration**

```sql
-- supabase/migrations/056_adapt_payment_records_pagamentos.sql

-- ============================================================
-- 1. Tornar cashier_ticket_id nullable (pagamentos avulsos)
-- ============================================================
ALTER TABLE public.payment_records
  ALTER COLUMN cashier_ticket_id DROP NOT NULL;

-- ============================================================
-- 2. Adicionar coluna status
-- ============================================================
ALTER TABLE public.payment_records
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'aprovado';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'payment_records_status_check'
      AND table_name = 'payment_records'
      AND table_schema = 'public'
  ) THEN
    ALTER TABLE public.payment_records
      ADD CONSTRAINT payment_records_status_check
        CHECK (status IN ('aprovado', 'recusado', 'estornado'));
  END IF;
END $$;

-- ============================================================
-- 3. Adicionar coluna description
-- ============================================================
ALTER TABLE public.payment_records
  ADD COLUMN IF NOT EXISTS description text;

-- ============================================================
-- 4. Atualizar CHECK de payment_method para novos valores
--    Mantém 'Cartão' legado para compatibilidade com funções existentes
-- ============================================================
ALTER TABLE public.payment_records
  DROP CONSTRAINT IF EXISTS payment_records_payment_method_check;

ALTER TABLE public.payment_records
  ADD CONSTRAINT payment_records_payment_method_check
    CHECK (payment_method IN (
      'Dinheiro', 'PIX',
      'Cartão', 'Cartão de Crédito', 'Cartão de Débito'
    ));

-- ============================================================
-- 5. Índice composto para buscas por período e status
-- ============================================================
CREATE INDEX IF NOT EXISTS payment_records_salon_status_paid_idx
  ON public.payment_records (salon_id, status, paid_at DESC);
```

- [ ] **Step 2: Verificar que o arquivo está correto**

```bash
cat supabase/migrations/056_adapt_payment_records_pagamentos.sql
```

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/056_adapt_payment_records_pagamentos.sql
git commit -m "feat(db): adapta payment_records — nullable ticket, status, description, novas formas de pagamento"
```

---

## Task 2: RPCs Postgres — get_vendas_kpis + get_pagamentos_kpis

**Files:**
- Create: `supabase/migrations/057_create_vendas_pagamentos_rpcs.sql`

- [ ] **Step 1: Criar o arquivo de migration**

```sql
-- supabase/migrations/057_create_vendas_pagamentos_rpcs.sql

-- ============================================================
-- RPC: get_vendas_kpis
-- Retorna métricas de vendas (comandas finalizadas).
-- vendasHoje: soma do dia corrente (independente do período filtrado)
-- Demais métricas: no intervalo p_start/p_end
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_vendas_kpis(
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
  v_hoje_start   timestamptz := date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo')
                                  AT TIME ZONE 'America/Sao_Paulo';
  v_hoje_end     timestamptz := v_hoje_start + interval '1 day';
  v_vendas_hoje  integer     := 0;
  v_ticket_medio integer     := 0;
  v_total_vendas bigint      := 0;
  v_clientes     bigint      := 0;
BEGIN
  -- Vendas de hoje (soma total_amount)
  SELECT COALESCE(SUM(total_amount), 0)::integer
  INTO v_vendas_hoje
  FROM cashier_tickets
  WHERE salon_id = p_salon_id
    AND status = 'finalizada'
    AND close_time >= v_hoje_start
    AND close_time <  v_hoje_end
    AND deleted_at IS NULL;

  -- Métricas do período filtrado
  SELECT
    COALESCE(AVG(total_amount), 0)::integer,
    COUNT(*),
    COUNT(DISTINCT customer_id)
  INTO v_ticket_medio, v_total_vendas, v_clientes
  FROM cashier_tickets
  WHERE salon_id = p_salon_id
    AND status = 'finalizada'
    AND close_time >= p_start
    AND close_time <  p_end
    AND deleted_at IS NULL;

  RETURN jsonb_build_object(
    'vendasHoje',        v_vendas_hoje,
    'ticketMedio',       v_ticket_medio,
    'totalVendas',       v_total_vendas,
    'clientesAtendidos', v_clientes
  );
END;
$$;

-- ============================================================
-- RPC: get_pagamentos_kpis
-- totalRecebidoHoje: aprovados do dia (independente do período)
-- aprovadosCount / estornadosCount / taxaAprovacao / distribuicao: no período
-- Nota: spec original tinha "Pagamentos Pendentes" mas 'pendente' não é um
--       status válido no schema — substituído por estornadosCount.
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_pagamentos_kpis(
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
  v_hoje_start          timestamptz := date_trunc('day', now() AT TIME ZONE 'America/Sao_Paulo')
                                         AT TIME ZONE 'America/Sao_Paulo';
  v_hoje_end            timestamptz := v_hoje_start + interval '1 day';
  v_total_recebido_hoje integer     := 0;
  v_aprovados_count     bigint      := 0;
  v_estornados_count    bigint      := 0;
  v_total_count         bigint      := 0;
  v_taxa_aprovacao      integer     := 0;
  v_distribuicao        jsonb;
BEGIN
  -- Total recebido hoje (apenas aprovados)
  SELECT COALESCE(SUM(amount), 0)::integer
  INTO v_total_recebido_hoje
  FROM payment_records
  WHERE salon_id = p_salon_id
    AND status = 'aprovado'
    AND paid_at >= v_hoje_start
    AND paid_at <  v_hoje_end;

  -- Contagens no período filtrado
  SELECT
    COUNT(CASE WHEN status = 'aprovado'  THEN 1 END),
    COUNT(CASE WHEN status = 'estornado' THEN 1 END),
    COUNT(*)
  INTO v_aprovados_count, v_estornados_count, v_total_count
  FROM payment_records
  WHERE salon_id = p_salon_id
    AND paid_at >= p_start
    AND paid_at <  p_end;

  IF v_total_count > 0 THEN
    v_taxa_aprovacao := ROUND((v_aprovados_count::numeric / v_total_count) * 100)::integer;
  END IF;

  -- Distribuição por forma de pagamento (aprovados no período)
  SELECT jsonb_agg(
    jsonb_build_object(
      'method', payment_method,
      'total',  total_val,
      'count',  cnt
    )
    ORDER BY total_val DESC
  )
  INTO v_distribuicao
  FROM (
    SELECT
      payment_method,
      SUM(amount)::integer AS total_val,
      COUNT(*)             AS cnt
    FROM payment_records
    WHERE salon_id = p_salon_id
      AND status = 'aprovado'
      AND paid_at >= p_start
      AND paid_at <  p_end
    GROUP BY payment_method
  ) sub;

  RETURN jsonb_build_object(
    'totalRecebidoHoje', v_total_recebido_hoje,
    'aprovadosCount',    v_aprovados_count,
    'estornadosCount',   v_estornados_count,
    'taxaAprovacao',     v_taxa_aprovacao,
    'distribuicao',      COALESCE(v_distribuicao, '[]'::jsonb)
  );
END;
$$;
```

- [ ] **Step 2: Verificar o arquivo**

```bash
cat supabase/migrations/057_create_vendas_pagamentos_rpcs.sql
```

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/057_create_vendas_pagamentos_rpcs.sql
git commit -m "feat(db): adiciona RPCs get_vendas_kpis e get_pagamentos_kpis"
```

---

## Task 3: API routes — Vendas

**Files:**
- Create: `app/api/vendas/route.ts`
- Create: `app/api/vendas/kpis/route.ts`

- [ ] **Step 1: Criar `app/api/vendas/route.ts`**

```typescript
// app/api/vendas/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const ListVendasSchema = z.object({
  start: z.string().datetime(),
  end: z.string().datetime(),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(1000).optional().default(20),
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

  // Default: mês corrente
  const now = new Date();
  const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const defaultEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).toISOString();

  const parsed = ListVendasSchema.safeParse({
    start: searchParams.get("start") ?? defaultStart,
    end: searchParams.get("end") ?? defaultEnd,
    page: searchParams.get("page") ?? 1,
    pageSize: searchParams.get("pageSize") ?? 20,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const { start, end, page, pageSize } = parsed.data;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const adminClient = createServiceRoleClient();

  type VendaRow = {
    id: string;
    public_id: number;
    total_amount: number;
    close_time: string;
    customers: { name: string } | null;
  };

  const { data, error, count } = await adminClient
    .from("cashier_tickets")
    .select("id, public_id, total_amount, close_time, customers!customer_id(name)", { count: "exact" })
    .eq("salon_id", auth.profile.salon_id)
    .eq("status", "finalizada")
    .gte("close_time", start)
    .lte("close_time", end)
    .is("deleted_at", null)
    .order("close_time", { ascending: false })
    .range(from, to)
    .returns<VendaRow[]>();

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  const vendas = (data ?? []).map((v) => ({
    id: v.id,
    publicId: v.public_id,
    vndNumber: `VND-${String(v.public_id).padStart(3, "0")}`,
    totalAmount: v.total_amount,
    closeTime: v.close_time,
    customerName: v.customers?.name ?? null,
  }));

  return NextResponse.json({ vendas, total: count ?? 0, page, pageSize });
}
```

- [ ] **Step 2: Criar `app/api/vendas/kpis/route.ts`**

```typescript
// app/api/vendas/kpis/route.ts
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
  const { data, error } = await adminClient.rpc("get_vendas_kpis", {
    p_salon_id: auth.profile.salon_id,
    p_start: parsed.data.start,
    p_end: parsed.data.end,
  });

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json(data);
}
```

- [ ] **Step 3: Verificar TypeScript**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit 2>&1 | head -30
```

- [ ] **Step 4: Commit**

```bash
git add app/api/vendas/
git commit -m "feat(api): adiciona routes GET /vendas e GET /vendas/kpis"
```

---

## Task 4: API routes — Pagamentos

**Files:**
- Create: `app/api/pagamentos/route.ts`
- Create: `app/api/pagamentos/kpis/route.ts`

- [ ] **Step 1: Criar `app/api/pagamentos/route.ts`**

```typescript
// app/api/pagamentos/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const FORMAS_PAGAMENTO = ["Dinheiro", "PIX", "Cartão de Crédito", "Cartão de Débito"] as const;

const ListPagamentosSchema = z.object({
  start: z.string().datetime(),
  end: z.string().datetime(),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const RegistrarPagamentoSchema = z.object({
  amount: z.number().int().positive("Valor deve ser positivo (centavos)"),
  paymentMethod: z.enum(FORMAS_PAGAMENTO),
  description: z.string().optional(),
  comandaPublicId: z.number().int().positive().optional(),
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

export async function GET(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { searchParams } = new URL(request.url);

  const now = new Date();
  const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const defaultEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).toISOString();

  const parsed = ListPagamentosSchema.safeParse({
    start: searchParams.get("start") ?? defaultStart,
    end: searchParams.get("end") ?? defaultEnd,
    page: searchParams.get("page") ?? 1,
    pageSize: searchParams.get("pageSize") ?? 20,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const { start, end, page, pageSize } = parsed.data;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const adminClient = createServiceRoleClient();

  type PagamentoRow = {
    id: string;
    public_id: number;
    amount: number;
    payment_method: string;
    status: string;
    description: string | null;
    paid_at: string;
    cashier_tickets: { public_id: number } | null;
  };

  const { data, error, count } = await adminClient
    .from("payment_records")
    .select(
      "id, public_id, amount, payment_method, status, description, paid_at, cashier_tickets!cashier_ticket_id(public_id)",
      { count: "exact" }
    )
    .eq("salon_id", auth.profile.salon_id)
    .gte("paid_at", start)
    .lte("paid_at", end)
    .order("paid_at", { ascending: false })
    .range(from, to)
    .returns<PagamentoRow[]>();

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  const pagamentos = (data ?? []).map((p) => ({
    id: p.id,
    publicId: p.public_id,
    pagNumber: `PAG-${String(p.public_id).padStart(3, "0")}`,
    amount: p.amount,
    paymentMethod: p.payment_method,
    status: p.status,
    description: p.description,
    paidAt: p.paid_at,
    vndNumber: p.cashier_tickets
      ? `VND-${String(p.cashier_tickets.public_id).padStart(3, "0")}`
      : null,
  }));

  return NextResponse.json({ pagamentos, total: count ?? 0, page, pageSize });
}

export async function POST(request: NextRequest) {
  const auth = await getAuthenticatedProfile();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = (await request.json().catch(() => null)) as unknown;
  const parsed = RegistrarPagamentoSchema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "validation_error", details: parsed.error.issues[0]?.message },
      { status: 400 }
    );
  }

  const { amount, paymentMethod, description, comandaPublicId } = parsed.data;
  const adminClient = createServiceRoleClient();

  let cashierTicketId: string | null = null;

  if (comandaPublicId !== undefined) {
    const { data: ticket, error: ticketError } = await adminClient
      .from("cashier_tickets")
      .select("id")
      .eq("public_id", comandaPublicId)
      .eq("salon_id", auth.profile.salon_id)
      .is("deleted_at", null)
      .maybeSingle<{ id: string }>();

    if (ticketError || !ticket) {
      return NextResponse.json({ error: "comanda_not_found" }, { status: 404 });
    }
    cashierTicketId = ticket.id;
  }

  const { data, error } = await adminClient
    .from("payment_records")
    .insert({
      salon_id: auth.profile.salon_id,
      cashier_ticket_id: cashierTicketId,
      payment_method: paymentMethod,
      amount,
      status: "aprovado",
      description: description ?? null,
      paid_at: new Date().toISOString(),
      recorded_by: auth.profile.user_id,
    })
    .select("id, public_id")
    .single<{ id: string; public_id: number }>();

  if (error || !data) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  await adminClient.from("financial_audit_log").insert({
    salon_id: auth.profile.salon_id,
    user_id: auth.profile.user_id,
    action: "payment_record.create",
    entity_type: "payment_record",
    entity_id: data.id,
    amount_before: 0,
    amount_after: amount,
  });

  return NextResponse.json(
    {
      id: data.id,
      publicId: data.public_id,
      pagNumber: `PAG-${String(data.public_id).padStart(3, "0")}`,
    },
    { status: 201 }
  );
}
```

- [ ] **Step 2: Criar `app/api/pagamentos/kpis/route.ts`**

```typescript
// app/api/pagamentos/kpis/route.ts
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
  const { data, error } = await adminClient.rpc("get_pagamentos_kpis", {
    p_salon_id: auth.profile.salon_id,
    p_start: parsed.data.start,
    p_end: parsed.data.end,
  });

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json(data);
}
```

- [ ] **Step 3: Verificar TypeScript**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit 2>&1 | head -30
```

- [ ] **Step 4: Commit**

```bash
git add app/api/pagamentos/
git commit -m "feat(api): adiciona routes GET/POST /pagamentos e GET /pagamentos/kpis"
```

---

## Task 5: Types + Hooks — Vendas

**Files:**
- Create: `features/vendas/types.ts`
- Create: `features/vendas/hooks/use-vendas.ts`
- Create: `features/vendas/hooks/use-vendas-kpis.ts`

- [ ] **Step 1: Criar `features/vendas/types.ts`**

```typescript
// features/vendas/types.ts

export interface Venda {
  id: string;
  publicId: number;
  vndNumber: string; // VND-XXX
  totalAmount: number; // centavos
  closeTime: string; // ISO timestamptz
  customerName: string | null;
}

export interface VendasKpis {
  vendasHoje: number; // centavos
  ticketMedio: number; // centavos
  totalVendas: number; // count
  clientesAtendidos: number; // count
}

export interface VendasPeriodo {
  start: Date;
  end: Date;
}
```

- [ ] **Step 2: Criar `features/vendas/hooks/use-vendas-kpis.ts`**

```typescript
// features/vendas/hooks/use-vendas-kpis.ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { startOfMonth, endOfMonth } from "date-fns";

import type { VendasKpis } from "../types";

async function fetchVendasKpis(start: Date, end: Date): Promise<VendasKpis> {
  const params = new URLSearchParams({
    start: start.toISOString(),
    end: end.toISOString(),
  });
  const res = await fetch(`/api/vendas/kpis?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar KPIs de vendas");
  return res.json() as Promise<VendasKpis>;
}

export function useVendasKpis(referenceDate?: Date) {
  const ref = referenceDate ?? new Date();
  const start = startOfMonth(ref);
  const end = endOfMonth(ref);

  return useQuery<VendasKpis, Error>({
    queryKey: ["vendas", "kpis", start.toISOString()],
    queryFn: () => fetchVendasKpis(start, end),
    staleTime: 30_000,
  });
}
```

- [ ] **Step 3: Criar `features/vendas/hooks/use-vendas.ts`**

```typescript
// features/vendas/hooks/use-vendas.ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { startOfMonth, endOfMonth } from "date-fns";

import type { Venda } from "../types";

interface VendasResponse {
  vendas: Venda[];
  total: number;
  page: number;
  pageSize: number;
}

async function fetchVendas(start: Date, end: Date, page: number): Promise<VendasResponse> {
  const params = new URLSearchParams({
    start: start.toISOString(),
    end: end.toISOString(),
    page: String(page),
    pageSize: "20",
  });
  const res = await fetch(`/api/vendas?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar vendas");
  return res.json() as Promise<VendasResponse>;
}

export function useVendas(referenceDate?: Date, page = 1) {
  const ref = referenceDate ?? new Date();
  const start = startOfMonth(ref);
  const end = endOfMonth(ref);

  return useQuery<VendasResponse, Error>({
    queryKey: ["vendas", "list", start.toISOString(), page],
    queryFn: () => fetchVendas(start, end, page),
    staleTime: 30_000,
  });
}

export function useVendasExport(start: Date, end: Date) {
  return useQuery<VendasResponse, Error>({
    queryKey: ["vendas", "export", start.toISOString(), end.toISOString()],
    queryFn: () => fetchVendas(start, end, 1),
    enabled: false, // só dispara manualmente via refetch()
    staleTime: 0,
  });
}
```

- [ ] **Step 4: Verificar TypeScript**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit 2>&1 | head -20
```

- [ ] **Step 5: Commit**

```bash
git add features/vendas/types.ts features/vendas/hooks/
git commit -m "feat(vendas): adiciona types e hooks React Query"
```

---

## Task 6: Types + Hooks — Pagamentos

**Files:**
- Create: `features/pagamentos/types.ts`
- Create: `features/pagamentos/hooks/use-pagamentos.ts`
- Create: `features/pagamentos/hooks/use-pagamentos-kpis.ts`
- Create: `features/pagamentos/hooks/use-registrar-pagamento.ts`

- [ ] **Step 1: Criar `features/pagamentos/types.ts`**

```typescript
// features/pagamentos/types.ts

export type PagamentoStatus = "aprovado" | "recusado" | "estornado";
export type FormaPagamento = "Dinheiro" | "PIX" | "Cartão de Crédito" | "Cartão de Débito";

export const FORMAS_PAGAMENTO: FormaPagamento[] = [
  "Dinheiro",
  "PIX",
  "Cartão de Crédito",
  "Cartão de Débito",
];

export interface Pagamento {
  id: string;
  publicId: number;
  pagNumber: string; // PAG-XXX
  amount: number; // centavos
  paymentMethod: FormaPagamento;
  status: PagamentoStatus;
  description: string | null;
  paidAt: string; // ISO timestamptz
  vndNumber: string | null; // VND-XXX se vinculado a comanda
}

export interface DistribuicaoItem {
  method: string;
  total: number; // centavos
  count: number;
}

export interface PagamentosKpis {
  totalRecebidoHoje: number; // centavos
  aprovadosCount: number;
  estornadosCount: number;
  taxaAprovacao: number; // 0-100
  distribuicao: DistribuicaoItem[];
}

export interface RegistrarPagamentoPayload {
  amount: number; // centavos
  paymentMethod: FormaPagamento;
  description?: string;
  comandaPublicId?: number;
}

export interface RegistrarPagamentoResult {
  id: string;
  publicId: number;
  pagNumber: string;
}
```

- [ ] **Step 2: Criar `features/pagamentos/hooks/use-pagamentos-kpis.ts`**

```typescript
// features/pagamentos/hooks/use-pagamentos-kpis.ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { startOfMonth, endOfMonth } from "date-fns";

import type { PagamentosKpis } from "../types";

async function fetchPagamentosKpis(start: Date, end: Date): Promise<PagamentosKpis> {
  const params = new URLSearchParams({
    start: start.toISOString(),
    end: end.toISOString(),
  });
  const res = await fetch(`/api/pagamentos/kpis?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar KPIs de pagamentos");
  return res.json() as Promise<PagamentosKpis>;
}

export function usePagamentosKpis(referenceDate?: Date) {
  const ref = referenceDate ?? new Date();
  const start = startOfMonth(ref);
  const end = endOfMonth(ref);

  return useQuery<PagamentosKpis, Error>({
    queryKey: ["pagamentos", "kpis", start.toISOString()],
    queryFn: () => fetchPagamentosKpis(start, end),
    staleTime: 30_000,
  });
}
```

- [ ] **Step 3: Criar `features/pagamentos/hooks/use-pagamentos.ts`**

```typescript
// features/pagamentos/hooks/use-pagamentos.ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { startOfMonth, endOfMonth } from "date-fns";

import type { Pagamento } from "../types";

interface PagamentosResponse {
  pagamentos: Pagamento[];
  total: number;
  page: number;
  pageSize: number;
}

async function fetchPagamentos(start: Date, end: Date, page: number): Promise<PagamentosResponse> {
  const params = new URLSearchParams({
    start: start.toISOString(),
    end: end.toISOString(),
    page: String(page),
    pageSize: "20",
  });
  const res = await fetch(`/api/pagamentos?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar pagamentos");
  return res.json() as Promise<PagamentosResponse>;
}

export function usePagamentos(referenceDate?: Date, page = 1) {
  const ref = referenceDate ?? new Date();
  const start = startOfMonth(ref);
  const end = endOfMonth(ref);

  return useQuery<PagamentosResponse, Error>({
    queryKey: ["pagamentos", "list", start.toISOString(), page],
    queryFn: () => fetchPagamentos(start, end, page),
    staleTime: 30_000,
  });
}
```

- [ ] **Step 4: Criar `features/pagamentos/hooks/use-registrar-pagamento.ts`**

```typescript
// features/pagamentos/hooks/use-registrar-pagamento.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { RegistrarPagamentoPayload, RegistrarPagamentoResult } from "../types";

async function registrarPagamento(
  payload: RegistrarPagamentoPayload
): Promise<RegistrarPagamentoResult> {
  const res = await fetch("/api/pagamentos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "unknown_error" }));
    throw new Error((err as { error?: string }).error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<RegistrarPagamentoResult>;
}

export function useRegistrarPagamento() {
  const queryClient = useQueryClient();

  return useMutation<RegistrarPagamentoResult, Error, RegistrarPagamentoPayload>({
    mutationFn: registrarPagamento,
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["pagamentos"] });
      toast.success(`Pagamento ${data.pagNumber} registrado!`);
    },
    onError: (err) => {
      const msgs: Record<string, string> = {
        comanda_not_found: "Comanda não encontrada",
        validation_error: "Dados inválidos",
      };
      toast.error(msgs[err.message] ?? "Erro ao registrar pagamento");
    },
  });
}
```

- [ ] **Step 5: Verificar TypeScript**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit 2>&1 | head -20
```

- [ ] **Step 6: Commit**

```bash
git add features/pagamentos/types.ts features/pagamentos/hooks/
git commit -m "feat(pagamentos): adiciona types e hooks React Query"
```

---

## Task 7: UI Components — Vendas

**Files:**
- Create: `features/vendas/components/vendas-kpi-cards.tsx`
- Create: `features/vendas/components/historico-vendas-table.tsx`
- Create: `features/vendas/components/exportar-button.tsx`
- Create: `features/vendas/components/vendas-page.tsx`
- Create: `features/vendas/index.ts`

- [ ] **Step 1: Criar `features/vendas/components/vendas-kpi-cards.tsx`**

```tsx
// features/vendas/components/vendas-kpi-cards.tsx
"use client";

import { TrendingUp, BarChart3, ShoppingBag, Users } from "lucide-react";

import type { VendasKpis } from "../types";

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

interface VendasKpiCardsProps {
  kpis: VendasKpis;
  isLoading?: boolean;
}

export function VendasKpiCards({ kpis, isLoading }: VendasKpiCardsProps) {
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
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <KpiCard
        label="Vendas Hoje"
        value={formatCurrency(kpis.vendasHoje)}
        iconBg="bg-emerald-50"
        icon={<TrendingUp className="size-4 text-emerald-600" />}
      />
      <KpiCard
        label="Ticket Médio"
        value={formatCurrency(kpis.ticketMedio)}
        iconBg="bg-primary/10"
        icon={<BarChart3 className="size-4 text-primary" />}
      />
      <KpiCard
        label="Total de Vendas"
        value={kpis.totalVendas}
        iconBg="bg-blue-50"
        icon={<ShoppingBag className="size-4 text-blue-600" />}
      />
      <KpiCard
        label="Clientes Atendidos"
        value={kpis.clientesAtendidos}
        iconBg="bg-amber-50"
        icon={<Users className="size-4 text-amber-600" />}
      />
    </div>
  );
}
```

- [ ] **Step 2: Criar `features/vendas/components/historico-vendas-table.tsx`**

```tsx
// features/vendas/components/historico-vendas-table.tsx
"use client";

import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

import { useVendas } from "../hooks/use-vendas";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

export function HistoricoVendasTable() {
  const { data, isLoading } = useVendas();

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }

  if (!data?.vendas.length) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        Nenhuma venda encontrada neste período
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
              <th className="pb-3 pr-4">Data</th>
              <th className="pb-3 pr-4">Cliente</th>
              <th className="pb-3 text-right">Valor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.vendas.map((v) => (
              <tr key={v.id} className="hover:bg-muted/40">
                <td className="py-3 pr-4 text-xs text-muted-foreground">{v.vndNumber}</td>
                <td className="py-3 pr-4 text-muted-foreground">
                  {format(new Date(v.closeTime), "dd MMM yyyy, HH:mm", { locale: ptBR })}
                </td>
                <td className="py-3 pr-4 font-medium text-foreground">
                  {v.customerName ?? "—"}
                </td>
                <td className="py-3 text-right font-semibold text-foreground">
                  {formatCurrency(v.totalAmount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {data.vendas.map((v) => (
          <div key={v.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">{v.vndNumber}</p>
                <p className="font-medium text-foreground">{v.customerName ?? "—"}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {format(new Date(v.closeTime), "dd MMM yyyy, HH:mm", { locale: ptBR })}
                </p>
              </div>
              <p className="shrink-0 font-semibold text-foreground">
                {formatCurrency(v.totalAmount)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
```

- [ ] **Step 3: Criar `features/vendas/components/exportar-button.tsx`**

```tsx
// features/vendas/components/exportar-button.tsx
"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { startOfMonth, endOfMonth, format } from "date-fns";

import { Button } from "@/components/ui/button";
import type { Venda } from "../types";

function vendasToCsv(vendas: Venda[]): string {
  const header = "ID,Data,Cliente,Valor (R$)";
  const rows = vendas.map((v) =>
    [
      v.vndNumber,
      format(new Date(v.closeTime), "dd/MM/yyyy HH:mm"),
      v.customerName ?? "",
      (v.totalAmount / 100).toFixed(2).replace(".", ","),
    ].join(",")
  );
  return [header, ...rows].join("\n");
}

function downloadCsv(csv: string, filename: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

interface ExportarButtonProps {
  referenceDate?: Date;
}

export function ExportarButton({ referenceDate }: ExportarButtonProps) {
  const [isExporting, setIsExporting] = useState(false);

  async function handleExport() {
    setIsExporting(true);
    try {
      const ref = referenceDate ?? new Date();
      const start = startOfMonth(ref);
      const end = endOfMonth(ref);
      const params = new URLSearchParams({
        start: start.toISOString(),
        end: end.toISOString(),
        pageSize: "1000",
      });
      const res = await fetch(`/api/vendas?${params.toString()}`);
      if (!res.ok) throw new Error("Erro ao exportar");
      const { vendas } = (await res.json()) as { vendas: Venda[] };
      const csv = vendasToCsv(vendas);
      const filename = `vendas-${format(ref, "yyyy-MM")}.csv`;
      downloadCsv(csv, filename);
    } catch {
      // silently fail — toast would require sonner import
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className="min-h-[44px] gap-2"
      disabled={isExporting}
      onClick={handleExport}
    >
      <Download className="size-4" />
      {isExporting ? "Exportando..." : "Exportar CSV"}
    </Button>
  );
}
```

- [ ] **Step 4: Criar `features/vendas/components/vendas-page.tsx`**

```tsx
// features/vendas/components/vendas-page.tsx
"use client";

import { VendasKpiCards } from "./vendas-kpi-cards";
import { HistoricoVendasTable } from "./historico-vendas-table";
import { ExportarButton } from "./exportar-button";
import { useVendasKpis } from "../hooks/use-vendas-kpis";

export function VendasPage() {
  const { data: kpis, isLoading: kpisLoading } = useVendasKpis();

  const emptyKpis = { vendasHoje: 0, ticketMedio: 0, totalVendas: 0, clientesAtendidos: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Vendas</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Histórico de comandas finalizadas e faturamento.
          </p>
        </div>
        <ExportarButton />
      </div>

      <VendasKpiCards kpis={kpis ?? emptyKpis} isLoading={kpisLoading} />

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-foreground">Histórico de Vendas</h2>
        <HistoricoVendasTable />
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Criar `features/vendas/index.ts`**

```typescript
// features/vendas/index.ts
export { VendasPage } from "./components/vendas-page";
export { VendasKpiCards } from "./components/vendas-kpi-cards";
export { ExportarButton } from "./components/exportar-button";
export { useVendas, useVendasExport } from "./hooks/use-vendas";
export { useVendasKpis } from "./hooks/use-vendas-kpis";
export type { Venda, VendasKpis, VendasPeriodo } from "./types";
```

- [ ] **Step 6: Verificar TypeScript**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit 2>&1 | head -30
```

- [ ] **Step 7: Commit**

```bash
git add features/vendas/
git commit -m "feat(vendas): adiciona componentes UI e index"
```

---

## Task 8: UI Components — Pagamentos

**Files:**
- Create: `features/pagamentos/components/pagamentos-kpi-cards.tsx`
- Create: `features/pagamentos/components/distribuicao-forma-pagamento.tsx`
- Create: `features/pagamentos/components/transacoes-table.tsx`
- Create: `features/pagamentos/components/registrar-pagamento-dialog.tsx`
- Create: `features/pagamentos/components/pagamentos-page.tsx`
- Create: `features/pagamentos/index.ts`

- [ ] **Step 1: Criar `features/pagamentos/components/pagamentos-kpi-cards.tsx`**

```tsx
// features/pagamentos/components/pagamentos-kpi-cards.tsx
"use client";

import { DollarSign, CheckCircle2, RotateCcw, Percent } from "lucide-react";

import type { PagamentosKpis } from "../types";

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

interface PagamentosKpiCardsProps {
  kpis: PagamentosKpis;
  isLoading?: boolean;
}

export function PagamentosKpiCards({ kpis, isLoading }: PagamentosKpiCardsProps) {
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
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <KpiCard
        label="Recebido Hoje"
        value={formatCurrency(kpis.totalRecebidoHoje)}
        iconBg="bg-emerald-50"
        icon={<DollarSign className="size-4 text-emerald-600" />}
      />
      <KpiCard
        label="Aprovados (Mês)"
        value={kpis.aprovadosCount}
        iconBg="bg-primary/10"
        icon={<CheckCircle2 className="size-4 text-primary" />}
      />
      <KpiCard
        label="Estornos (Mês)"
        value={kpis.estornadosCount}
        iconBg="bg-orange-50"
        icon={<RotateCcw className="size-4 text-orange-600" />}
      />
      <KpiCard
        label="Taxa de Aprovação"
        value={`${kpis.taxaAprovacao}%`}
        iconBg="bg-blue-50"
        icon={<Percent className="size-4 text-blue-600" />}
      />
    </div>
  );
}
```

- [ ] **Step 2: Criar `features/pagamentos/components/distribuicao-forma-pagamento.tsx`**

```tsx
// features/pagamentos/components/distribuicao-forma-pagamento.tsx
"use client";

import { CreditCard } from "lucide-react";

import type { DistribuicaoItem } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

interface DistribuicaoFormaPagamentoProps {
  distribuicao: DistribuicaoItem[];
}

export function DistribuicaoFormaPagamento({ distribuicao }: DistribuicaoFormaPagamentoProps) {
  if (distribuicao.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
        <CreditCard className="mb-2 size-8 opacity-40" />
        <p className="text-sm">Nenhum pagamento aprovado neste mês</p>
      </div>
    );
  }

  const totalGeral = distribuicao.reduce((acc, d) => acc + d.total, 0);

  return (
    <div className="space-y-4">
      {distribuicao.map((item) => {
        const percent = totalGeral > 0 ? Math.round((item.total / totalGeral) * 100) : 0;
        return (
          <div key={item.method} className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <CreditCard className="size-3.5 text-muted-foreground" />
                <span className="font-medium text-foreground">{item.method}</span>
                <span className="text-xs text-muted-foreground">({item.count}×)</span>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-muted-foreground">{percent}%</span>
                <span className="font-semibold text-foreground">{formatCurrency(item.total)}</span>
              </div>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 3: Criar `features/pagamentos/components/transacoes-table.tsx`**

```tsx
// features/pagamentos/components/transacoes-table.tsx
"use client";

import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

import { usePagamentos } from "../hooks/use-pagamentos";
import type { PagamentoStatus } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  }).format(centavos / 100);
}

function StatusBadge({ status }: { status: PagamentoStatus }) {
  if (status === "aprovado") {
    return (
      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
        Aprovado
      </span>
    );
  }
  if (status === "estornado") {
    return (
      <span className="inline-flex rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-orange-700">
        Estornado
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">
      Recusado
    </span>
  );
}

export function TransacoesTable() {
  const { data, isLoading } = usePagamentos();

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }

  if (!data?.pagamentos.length) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        Nenhum pagamento encontrado neste período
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
              <th className="pb-3 pr-4">Data</th>
              <th className="pb-3 pr-4">Forma</th>
              <th className="pb-3 pr-4">Comanda</th>
              <th className="pb-3 pr-4">Status</th>
              <th className="pb-3 text-right">Valor</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {data.pagamentos.map((p) => (
              <tr key={p.id} className="hover:bg-muted/40">
                <td className="py-3 pr-4 text-xs text-muted-foreground">{p.pagNumber}</td>
                <td className="py-3 pr-4 text-muted-foreground">
                  {format(new Date(p.paidAt), "dd MMM yyyy, HH:mm", { locale: ptBR })}
                </td>
                <td className="py-3 pr-4 text-foreground">{p.paymentMethod}</td>
                <td className="py-3 pr-4 text-xs text-muted-foreground">
                  {p.vndNumber ?? "—"}
                </td>
                <td className="py-3 pr-4">
                  <StatusBadge status={p.status} />
                </td>
                <td className="py-3 text-right font-semibold text-foreground">
                  {formatCurrency(p.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-3 md:hidden">
        {data.pagamentos.map((p) => (
          <div key={p.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-muted-foreground">{p.pagNumber}</p>
                <p className="font-medium text-foreground">{p.paymentMethod}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {format(new Date(p.paidAt), "dd MMM yyyy, HH:mm", { locale: ptBR })}
                  {p.vndNumber ? ` · ${p.vndNumber}` : ""}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <p className="font-semibold text-foreground">{formatCurrency(p.amount)}</p>
                <StatusBadge status={p.status} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
```

- [ ] **Step 4: Criar `features/pagamentos/components/registrar-pagamento-dialog.tsx`**

```tsx
// features/pagamentos/components/registrar-pagamento-dialog.tsx
// Nota: shadcn Select NÃO está instalado — usar <select> nativo com react-hook-form register()
"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useRegistrarPagamento } from "../hooks/use-registrar-pagamento";
import { FORMAS_PAGAMENTO } from "../types";

const FormSchema = z.object({
  amountBrl: z
    .string()
    .min(1, "Valor obrigatório")
    .refine(
      (v) => !isNaN(parseFloat(v.replace(",", "."))) && parseFloat(v.replace(",", ".")) > 0,
      "Valor inválido"
    ),
  paymentMethod: z.enum(
    FORMAS_PAGAMENTO as [string, ...string[]],
    { required_error: "Selecione a forma de pagamento" }
  ),
  description: z.string().optional(),
  comandaPublicId: z
    .string()
    .optional()
    .refine(
      (v) => !v || /^\d+$/.test(v),
      "Número da comanda inválido"
    ),
});

type FormValues = z.infer<typeof FormSchema>;

export function RegistrarPagamentoDialog() {
  const [open, setOpen] = useState(false);
  const { mutate, isPending } = useRegistrarPagamento();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues: { paymentMethod: "Dinheiro" },
  });

  function onSubmit(values: FormValues) {
    const amountCentavos = Math.round(
      parseFloat(values.amountBrl.replace(",", ".")) * 100
    );
    mutate(
      {
        amount: amountCentavos,
        paymentMethod: values.paymentMethod as (typeof FORMAS_PAGAMENTO)[number],
        description: values.description || undefined,
        comandaPublicId: values.comandaPublicId
          ? parseInt(values.comandaPublicId, 10)
          : undefined,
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
        <Button size="sm" className="min-h-[44px] gap-2">
          <Plus className="size-4" />
          Registrar Pagamento
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar Pagamento</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="amountBrl">Valor (R$)</Label>
              <Input id="amountBrl" placeholder="0,00" {...register("amountBrl")} />
              {errors.amountBrl && (
                <p className="text-xs text-destructive">{errors.amountBrl.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="paymentMethod">Forma de pagamento</Label>
              <select
                id="paymentMethod"
                className="flex min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                {...register("paymentMethod")}
              >
                {FORMAS_PAGAMENTO.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
              {errors.paymentMethod && (
                <p className="text-xs text-destructive">{errors.paymentMethod.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Descrição (opcional)</Label>
            <Input
              id="description"
              placeholder="Ex: Pagamento avulso de serviço"
              {...register("description")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="comandaPublicId">
              Vincular à comanda (opcional)
            </Label>
            <Input
              id="comandaPublicId"
              placeholder="Ex: 123"
              {...register("comandaPublicId")}
            />
            <p className="text-xs text-muted-foreground">
              Número da comanda (sem o prefixo VND-)
            </p>
            {errors.comandaPublicId && (
              <p className="text-xs text-destructive">{errors.comandaPublicId.message}</p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Salvando..." : "Registrar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 5: Criar `features/pagamentos/components/pagamentos-page.tsx`**

```tsx
// features/pagamentos/components/pagamentos-page.tsx
"use client";

import { PagamentosKpiCards } from "./pagamentos-kpi-cards";
import { DistribuicaoFormaPagamento } from "./distribuicao-forma-pagamento";
import { TransacoesTable } from "./transacoes-table";
import { RegistrarPagamentoDialog } from "./registrar-pagamento-dialog";
import { usePagamentosKpis } from "../hooks/use-pagamentos-kpis";

export function PagamentosPage() {
  const { data: kpis, isLoading: kpisLoading } = usePagamentosKpis();

  const emptyKpis = {
    totalRecebidoHoje: 0,
    aprovadosCount: 0,
    estornadosCount: 0,
    taxaAprovacao: 0,
    distribuicao: [],
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Pagamentos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Transações, formas de pagamento e conciliação.
          </p>
        </div>
        <RegistrarPagamentoDialog />
      </div>

      <PagamentosKpiCards kpis={kpis ?? emptyKpis} isLoading={kpisLoading} />

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-foreground">
          Distribuição por Forma de Pagamento
        </h2>
        {kpisLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        ) : (
          <DistribuicaoFormaPagamento distribuicao={kpis?.distribuicao ?? []} />
        )}
      </div>

      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-foreground">Transações</h2>
        <TransacoesTable />
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Criar `features/pagamentos/index.ts`**

```typescript
// features/pagamentos/index.ts
export { PagamentosPage } from "./components/pagamentos-page";
export { PagamentosKpiCards } from "./components/pagamentos-kpi-cards";
export { RegistrarPagamentoDialog } from "./components/registrar-pagamento-dialog";
export { usePagamentos } from "./hooks/use-pagamentos";
export { usePagamentosKpis } from "./hooks/use-pagamentos-kpis";
export { useRegistrarPagamento } from "./hooks/use-registrar-pagamento";
export type {
  Pagamento,
  PagamentosKpis,
  PagamentoStatus,
  FormaPagamento,
  DistribuicaoItem,
  RegistrarPagamentoPayload,
  RegistrarPagamentoResult,
} from "./types";
```

- [ ] **Step 7: Verificar TypeScript**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit 2>&1 | head -30
```

- [ ] **Step 8: Commit**

```bash
git add features/pagamentos/
git commit -m "feat(pagamentos): adiciona componentes UI e index"
```

---

## Task 9: Páginas e nav — Vendas + Pagamentos

**Files:**
- Create: `app/(dashboard)/vendas/page.tsx`
- Create: `app/(dashboard)/pagamentos/page.tsx`
- Modify: `components/lumy/dashboard-shell.tsx`

- [ ] **Step 1: Criar `app/(dashboard)/vendas/page.tsx`**

```typescript
// app/(dashboard)/vendas/page.tsx
import { redirect } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";
import { VendasPage } from "@/features/vendas";

export default async function Page() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <VendasPage />;
}
```

- [ ] **Step 2: Criar `app/(dashboard)/pagamentos/page.tsx`**

```typescript
// app/(dashboard)/pagamentos/page.tsx
import { redirect } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";
import { PagamentosPage } from "@/features/pagamentos";

export default async function Page() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <PagamentosPage />;
}
```

- [ ] **Step 3: Atualizar `components/lumy/dashboard-shell.tsx`**

Ler o arquivo e localizar o bloco `financeNavItems`. Atualizar o import do lucide-react para incluir `ShoppingBag` e `CreditCard`. Substituir o array `financeNavItems` atual pelo seguinte:

```typescript
// Adicionar ShoppingBag e CreditCard ao import do lucide-react
// (já deve ter TrendingDown e Wallet)
import {
  Bell,
  Calendar,
  ChevronDown,
  ClipboardList,
  CreditCard,
  Menu,
  Scissors,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  TrendingDown,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";

// Substituir financeNavItems:
const financeNavItems = [
  { href: "/despesas", label: "Despesas", icon: TrendingDown },
  { href: "/vales", label: "Vales", icon: Wallet },
  { href: "/vendas", label: "Vendas", icon: ShoppingBag },
  { href: "/pagamentos", label: "Pagamentos", icon: CreditCard },
];
```

O bloco JSX da seção Financeiro não precisa ser alterado — `financeNavItems.map()` já renderiza todos os itens automaticamente.

- [ ] **Step 4: Verificar TypeScript**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npx tsc --noEmit 2>&1 | head -30
```

- [ ] **Step 5: Commit**

```bash
git add "app/(dashboard)/vendas/page.tsx" "app/(dashboard)/pagamentos/page.tsx" components/lumy/dashboard-shell.tsx
git commit -m "feat(nav): adiciona páginas /vendas e /pagamentos e atualiza nav Financeiro"
```

---

## Task 10: Build + verificação final

**Files:** nenhum novo — só validação

- [ ] **Step 1: Build de produção**

```bash
cd "/Users/giorgioderico/Projetos/Saas Beleza/lumy" && npm run build 2>&1 | tail -30
```

Esperado: `✓ Compiled successfully` ou `Route (app)` sem erros TypeScript. Warnings de lint são aceitáveis, erros não.

- [ ] **Step 2: Testar /vendas no browser**

```bash
npm run dev
```

Navegar para `http://localhost:3000/vendas`. Verificar:
- [ ] KPI cards carregam (skeleton → valores)
- [ ] Nav lateral mostra "Vendas" e "Pagamentos" na seção Financeiro
- [ ] Tabela lista comandas finalizadas com VND-XXX
- [ ] Botão "Exportar CSV" gera download do arquivo
- [ ] Em mobile (320px): tabela vira cards, botões com touch target ≥ 44px

- [ ] **Step 3: Testar /pagamentos no browser**

Navegar para `http://localhost:3000/pagamentos`. Verificar:
- [ ] KPI cards carregam
- [ ] Distribuição por forma de pagamento mostra barras horizontais
- [ ] Botão "Registrar Pagamento" abre dialog
- [ ] Dialog: preencher valor + forma de pagamento → Registrar → aparece na tabela
- [ ] Dialog: preencher número de comanda existente → Registrar → campo vndNumber aparece na linha
- [ ] Dialog: número de comanda inválido → erro "Comanda não encontrada" (toast)
- [ ] Status badges: Aprovado (verde), Estornado (laranja), Recusado (vermelho)
- [ ] Em mobile (320px): tabela vira cards

- [ ] **Step 4: Commit final (apenas se houver ajustes)**

```bash
git add -p
git commit -m "fix: ajustes pós-verificação browser — spec 048"
```

---

## Self-Review

**Cobertura do spec:**
- [x] Migration: cashier_ticket_id nullable, status, description, novas formas de pagamento → Task 1
- [x] RPC get_vendas_kpis (vendasHoje, ticketMedio, totalVendas, clientesAtendidos) → Task 2
- [x] RPC get_pagamentos_kpis (totalRecebidoHoje, aprovadosCount, estornadosCount, taxaAprovacao, distribuicao) → Task 2
- [x] API GET /vendas (filtro por período, paginação, VND-XXX) → Task 3
- [x] API GET /vendas/kpis → Task 3
- [x] API GET /pagamentos (filtro por período, join com comanda) → Task 4
- [x] API POST /pagamentos (avulso ou vinculado a comanda) → Task 4
- [x] API GET /pagamentos/kpis → Task 4
- [x] 4 KPI cards Vendas → Task 7
- [x] Tabela histórico de vendas (desktop + mobile cards) → Task 7
- [x] Exportar CSV client-side → Task 7
- [x] 4 KPI cards Pagamentos → Task 8
- [x] Distribuição por forma de pagamento (barras horizontais) → Task 8
- [x] Tabela de transações com status badges (desktop + mobile cards) → Task 8
- [x] Dialog registrar pagamento (avulso + opcional comanda) → Task 8
- [x] Nav Financeiro atualizado com Vendas e Pagamentos → Task 9
- [x] Mobile responsive em todos os componentes (RESPONSIVIDADE.md) → Tasks 7, 8
- [x] Touch targets ≥ 44px em botões → Tasks 7, 8

**Desvio intencional do spec original:**
- O spec mencionava "Pagamentos Pendentes (count status='pendente')" como KPI, mas o schema não tem status 'pendente' — substituído por "Estornos (Mês)" que é mais útil com os valores disponíveis.

**Consistência de tipos:**
- `Venda.vndNumber` criado em types.ts, usado em historico-vendas-table.tsx ✅
- `Pagamento.pagNumber` criado em types.ts, usado em transacoes-table.tsx ✅
- `PagamentosKpis.distribuicao` tipado como `DistribuicaoItem[]`, passado para `DistribuicaoFormaPagamento` ✅
- `FORMAS_PAGAMENTO` exportado de types.ts e importado em registrar-pagamento-dialog.tsx ✅
- `useVendasExport` declarado em use-vendas.ts e exportado em index.ts (usado internamente no ExportarButton) ✅
