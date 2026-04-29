# Spec 049 — Fluxo de Caixa: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar o módulo Fluxo de Caixa do Lumy: KPIs de entradas/saídas/saldo/margem por período, resumo agrupado dinâmico e lista paginada de movimentações com filtros.

**Architecture:** Dual-RPC idêntica ao padrão dos módulos financeiros anteriores — migration SQL com duas RPCs (`get_fluxo_caixa_kpis` + `get_movimentacoes`), duas API routes Next.js, tipos + hooks React Query, componentes Client, duas páginas server component, e atualização da sidebar. Entradas = `payment_records` (status='aprovado'); Saídas = `expenses` (paid_at IS NOT NULL). Vales não entram.

**Tech Stack:** Next.js 15 App Router, TypeScript strict, Tailwind CSS, shadcn/ui (Button, Dialog — sem Select), React Query (TanStack), Zod, Supabase service role client, date-fns

---

## Contexto Crítico para Subagentes

- **Auth pattern:** `getAuthenticatedProfile()` helper — `await createServerClient()` para sessão, `createServiceRoleClient()` (sem await, sync) para DB
- **ALLOWED_ROLES:** `["admin", "receptionist"]` em todas as rotas
- **Next.js 15:** `params` em route handlers com `[id]` é `Promise<{id: string}>` — deve ser awaited. Rotas sem params não precisam.
- **Valores monetários:** sempre integer (centavos) no banco; `new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(centavos / 100)` na UI
- **Mobile responsive obrigatório (AGENTS.md):** tabelas → cards em `md:hidden` / `hidden md:block`, touch targets `min-h-[44px]`, sem overflow horizontal
- **staleTime:** `30_000` em todos os `useQuery`
- **Última migration existente:** `058_fix_vendas_kpis_add_valor_total.sql` → próxima é `059_create_fluxo_caixa_rpcs.sql`
- **dashboard-shell.tsx:** já importa `CreditCard, ShoppingBag, TrendingDown, Wallet` do lucide-react — precisa adicionar `ArrowLeftRight`
- **financeNavItems** atual: Despesas, Vales, Vendas, Pagamentos — adicionar Fluxo de Caixa entre Pagamentos e Despesas
- **período padrão:** mês corrente ao entrar na página
- **groupBy mapping:** semana→'day', mes→'week', trimestre→'month', ano→'month', personalizado→'month'

---

## File Map

### Migrations
- Create: `supabase/migrations/059_create_fluxo_caixa_rpcs.sql`

### API routes
- Create: `app/api/fluxo-caixa/kpis/route.ts`
- Create: `app/api/fluxo-caixa/movimentacoes/route.ts`

### Feature
- Create: `features/fluxo-caixa/types.ts`
- Create: `features/fluxo-caixa/hooks/use-fluxo-caixa-kpis.ts`
- Create: `features/fluxo-caixa/hooks/use-movimentacoes.ts`
- Create: `features/fluxo-caixa/components/fluxo-caixa-kpi-cards.tsx`
- Create: `features/fluxo-caixa/components/resumo-table.tsx`
- Create: `features/fluxo-caixa/components/movimentacoes-recentes.tsx`
- Create: `features/fluxo-caixa/components/movimentacoes-table.tsx`
- Create: `features/fluxo-caixa/components/fluxo-caixa-page.tsx`
- Create: `features/fluxo-caixa/components/movimentacoes-page.tsx`
- Create: `features/fluxo-caixa/index.ts`

### Pages + Nav
- Create: `app/(dashboard)/fluxo-caixa/page.tsx`
- Create: `app/(dashboard)/fluxo-caixa/movimentacoes/page.tsx`
- Modify: `components/lumy/dashboard-shell.tsx`

---

## Task 1: Migration — RPCs get_fluxo_caixa_kpis + get_movimentacoes

**Files:**
- Create: `supabase/migrations/059_create_fluxo_caixa_rpcs.sql`

- [ ] **Step 1: Criar o arquivo de migration**

```sql
-- supabase/migrations/059_create_fluxo_caixa_rpcs.sql

-- ============================================================
-- RPC: get_fluxo_caixa_kpis
-- Retorna KPIs globais do período + resumo agrupado por
-- sub-período (day/week/month conforme p_group_by).
-- Entradas = payment_records (status='aprovado')
-- Saídas   = expenses (paid_at IS NOT NULL)
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_fluxo_caixa_kpis(
  p_salon_id uuid,
  p_start    timestamptz,
  p_end      timestamptz,
  p_group_by text   -- 'day' | 'week' | 'month'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_entradas integer := 0;
  v_saidas   integer := 0;
  v_saldo    integer := 0;
  v_margem   numeric := 0;
  v_resumo   jsonb   := '[]'::jsonb;
BEGIN
  SELECT COALESCE(SUM(amount), 0)
  INTO v_entradas
  FROM public.payment_records
  WHERE salon_id = p_salon_id
    AND status = 'aprovado'
    AND paid_at >= p_start
    AND paid_at < p_end;

  SELECT COALESCE(SUM(amount), 0)
  INTO v_saidas
  FROM public.expenses
  WHERE salon_id = p_salon_id
    AND deleted_at IS NULL
    AND paid_at IS NOT NULL
    AND paid_at >= p_start
    AND paid_at < p_end;

  v_saldo  := v_entradas - v_saidas;
  v_margem := CASE WHEN v_entradas > 0
    THEN ROUND((v_saldo::numeric / v_entradas) * 100, 1)
    ELSE 0
  END;

  IF p_group_by = 'day' THEN
    SELECT COALESCE(jsonb_agg(row_data ORDER BY period_day), '[]'::jsonb)
    INTO v_resumo
    FROM (
      SELECT
        period_day,
        to_char(period_day, 'DD/MM') AS label,
        COALESCE(SUM(CASE WHEN tipo = 'entrada' THEN amount ELSE 0 END), 0) AS entradas,
        COALESCE(SUM(CASE WHEN tipo = 'saida'   THEN amount ELSE 0 END), 0) AS saidas,
        COALESCE(SUM(CASE WHEN tipo = 'entrada' THEN amount ELSE -amount END), 0) AS saldo
      FROM (
        SELECT (paid_at AT TIME ZONE 'UTC')::date AS period_day, amount, 'entrada'::text AS tipo
        FROM public.payment_records
        WHERE salon_id = p_salon_id AND status = 'aprovado'
          AND paid_at >= p_start AND paid_at < p_end
        UNION ALL
        SELECT (paid_at AT TIME ZONE 'UTC')::date AS period_day, amount, 'saida'::text AS tipo
        FROM public.expenses
        WHERE salon_id = p_salon_id AND deleted_at IS NULL AND paid_at IS NOT NULL
          AND paid_at >= p_start AND paid_at < p_end
      ) combined
      GROUP BY period_day
    ) row_data;

  ELSIF p_group_by = 'week' THEN
    SELECT COALESCE(jsonb_agg(row_data ORDER BY week_num), '[]'::jsonb)
    INTO v_resumo
    FROM (
      SELECT
        week_num,
        'Sem ' || week_num AS label,
        COALESCE(SUM(CASE WHEN tipo = 'entrada' THEN amount ELSE 0 END), 0) AS entradas,
        COALESCE(SUM(CASE WHEN tipo = 'saida'   THEN amount ELSE 0 END), 0) AS saidas,
        COALESCE(SUM(CASE WHEN tipo = 'entrada' THEN amount ELSE -amount END), 0) AS saldo
      FROM (
        SELECT
          CEIL(EXTRACT(DAY FROM (paid_at AT TIME ZONE 'UTC')::date) / 7.0)::int AS week_num,
          amount, 'entrada'::text AS tipo
        FROM public.payment_records
        WHERE salon_id = p_salon_id AND status = 'aprovado'
          AND paid_at >= p_start AND paid_at < p_end
        UNION ALL
        SELECT
          CEIL(EXTRACT(DAY FROM (paid_at AT TIME ZONE 'UTC')::date) / 7.0)::int AS week_num,
          amount, 'saida'::text AS tipo
        FROM public.expenses
        WHERE salon_id = p_salon_id AND deleted_at IS NULL AND paid_at IS NOT NULL
          AND paid_at >= p_start AND paid_at < p_end
      ) combined
      GROUP BY week_num
    ) row_data;

  ELSE -- 'month'
    SELECT COALESCE(jsonb_agg(row_data ORDER BY month_num), '[]'::jsonb)
    INTO v_resumo
    FROM (
      SELECT
        month_num,
        (ARRAY['Janeiro','Fevereiro','Março','Abril','Maio','Junho',
               'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'])[month_num] AS label,
        COALESCE(SUM(CASE WHEN tipo = 'entrada' THEN amount ELSE 0 END), 0) AS entradas,
        COALESCE(SUM(CASE WHEN tipo = 'saida'   THEN amount ELSE 0 END), 0) AS saidas,
        COALESCE(SUM(CASE WHEN tipo = 'entrada' THEN amount ELSE -amount END), 0) AS saldo
      FROM (
        SELECT
          EXTRACT(MONTH FROM (paid_at AT TIME ZONE 'UTC')::date)::int AS month_num,
          amount, 'entrada'::text AS tipo
        FROM public.payment_records
        WHERE salon_id = p_salon_id AND status = 'aprovado'
          AND paid_at >= p_start AND paid_at < p_end
        UNION ALL
        SELECT
          EXTRACT(MONTH FROM (paid_at AT TIME ZONE 'UTC')::date)::int AS month_num,
          amount, 'saida'::text AS tipo
        FROM public.expenses
        WHERE salon_id = p_salon_id AND deleted_at IS NULL AND paid_at IS NOT NULL
          AND paid_at >= p_start AND paid_at < p_end
      ) combined
      GROUP BY month_num
    ) row_data;
  END IF;

  RETURN jsonb_build_object(
    'entradas', v_entradas,
    'saidas',   v_saidas,
    'saldo',    v_saldo,
    'margem',   v_margem,
    'resumo',   v_resumo
  );
END;
$$;

-- ============================================================
-- RPC: get_movimentacoes
-- Lista paginada de entradas (payment_records aprovados) e
-- saídas (expenses pagas) combinadas, ordenadas por data DESC.
-- p_tipo: 'entrada' | 'saida' | NULL (todos)
-- p_categoria: 'Receita' | 'Despesa Fixa' | ... | NULL (todas)
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_movimentacoes(
  p_salon_id  uuid,
  p_start     timestamptz,
  p_end       timestamptz,
  p_tipo      text    DEFAULT NULL,
  p_categoria text    DEFAULT NULL,
  p_page      integer DEFAULT 1,
  p_page_size integer DEFAULT 20
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_offset   integer := (GREATEST(p_page, 1) - 1) * p_page_size;
  v_total    bigint  := 0;
  v_entradas integer := 0;
  v_saidas   integer := 0;
  v_data     jsonb   := '[]'::jsonb;
BEGIN
  -- Totais e contagem (sem paginação, com filtros)
  SELECT
    COUNT(*),
    COALESCE(SUM(CASE WHEN tipo = 'entrada' THEN amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN tipo = 'saida'   THEN amount ELSE 0 END), 0)
  INTO v_total, v_entradas, v_saidas
  FROM (
    SELECT 'entrada'::text AS tipo, 'Receita'::text AS categoria, amount
    FROM public.payment_records
    WHERE salon_id = p_salon_id
      AND status = 'aprovado'
      AND paid_at >= p_start AND paid_at < p_end
      AND (p_tipo IS NULL OR p_tipo = 'entrada')
      AND (p_categoria IS NULL OR p_categoria = 'Receita')
    UNION ALL
    SELECT 'saida'::text AS tipo, category AS categoria, amount
    FROM public.expenses
    WHERE salon_id = p_salon_id
      AND deleted_at IS NULL AND paid_at IS NOT NULL
      AND paid_at >= p_start AND paid_at < p_end
      AND (p_tipo IS NULL OR p_tipo = 'saida')
      AND (p_categoria IS NULL OR category = p_categoria)
  ) combined;

  -- Dados paginados
  SELECT COALESCE(jsonb_agg(row_data), '[]'::jsonb)
  INTO v_data
  FROM (
    SELECT
      id::text,
      'entrada'::text AS tipo,
      paid_at AS date,
      COALESCE(
        description,
        CASE WHEN cashier_ticket_id IS NOT NULL THEN 'Pagamento de Comanda' ELSE 'Pagamento Avulso' END
      ) AS descricao,
      'Receita'::text AS categoria,
      amount
    FROM public.payment_records
    WHERE salon_id = p_salon_id
      AND status = 'aprovado'
      AND paid_at >= p_start AND paid_at < p_end
      AND (p_tipo IS NULL OR p_tipo = 'entrada')
      AND (p_categoria IS NULL OR p_categoria = 'Receita')
    UNION ALL
    SELECT
      id::text,
      'saida'::text AS tipo,
      paid_at AS date,
      description AS descricao,
      category AS categoria,
      amount
    FROM public.expenses
    WHERE salon_id = p_salon_id
      AND deleted_at IS NULL AND paid_at IS NOT NULL
      AND paid_at >= p_start AND paid_at < p_end
      AND (p_tipo IS NULL OR p_tipo = 'saida')
      AND (p_categoria IS NULL OR category = p_categoria)
    ORDER BY date DESC
    LIMIT p_page_size
    OFFSET v_offset
  ) row_data;

  RETURN jsonb_build_object(
    'data',     v_data,
    'total',    v_total,
    'entradas', v_entradas,
    'saidas',   v_saidas,
    'saldo',    v_entradas - v_saidas
  );
END;
$$;
```

- [ ] **Step 2: Verificar o arquivo criado**

```bash
cat supabase/migrations/059_create_fluxo_caixa_rpcs.sql | head -20
```

Esperado: começa com o comentário da RPC `get_fluxo_caixa_kpis`.

- [ ] **Step 3: Commitar**

```bash
git add supabase/migrations/059_create_fluxo_caixa_rpcs.sql
git commit -m "feat(db): adiciona RPCs get_fluxo_caixa_kpis e get_movimentacoes"
```

---

## Task 2: API Routes — /api/fluxo-caixa/kpis e /api/fluxo-caixa/movimentacoes

**Files:**
- Create: `app/api/fluxo-caixa/kpis/route.ts`
- Create: `app/api/fluxo-caixa/movimentacoes/route.ts`

- [ ] **Step 1: Criar `app/api/fluxo-caixa/kpis/route.ts`**

```typescript
// app/api/fluxo-caixa/kpis/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const KpisQuerySchema = z.object({
  start:   z.string().datetime(),
  end:     z.string().datetime(),
  groupBy: z.enum(["day", "week", "month"]),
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
  if (auth.forbidden)    return NextResponse.json({ error: "forbidden" },    { status: 403 });

  const { searchParams } = new URL(request.url);
  const parsed = KpisQuerySchema.safeParse({
    start:   searchParams.get("start"),
    end:     searchParams.get("end"),
    groupBy: searchParams.get("groupBy"),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const adminClient = createServiceRoleClient();
  const { data, error } = await adminClient.rpc("get_fluxo_caixa_kpis", {
    p_salon_id: auth.profile.salon_id,
    p_start:    parsed.data.start,
    p_end:      parsed.data.end,
    p_group_by: parsed.data.groupBy,
  });

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json(data);
}
```

- [ ] **Step 2: Criar `app/api/fluxo-caixa/movimentacoes/route.ts`**

```typescript
// app/api/fluxo-caixa/movimentacoes/route.ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;

const CATEGORIAS = ["Receita", "Despesa Fixa", "Estoque", "Marketing", "Manutenção", "Serviços"] as const;

const MovQuerySchema = z.object({
  start:     z.string().datetime(),
  end:       z.string().datetime(),
  tipo:      z.enum(["entrada", "saida"]).optional(),
  categoria: z.enum(CATEGORIAS).optional(),
  page:      z.coerce.number().int().min(1).optional().default(1),
  pageSize:  z.coerce.number().int().min(1).max(100).optional().default(20),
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
  if (auth.forbidden)    return NextResponse.json({ error: "forbidden" },    { status: 403 });

  const { searchParams } = new URL(request.url);
  const parsed = MovQuerySchema.safeParse({
    start:     searchParams.get("start"),
    end:       searchParams.get("end"),
    tipo:      searchParams.get("tipo") ?? undefined,
    categoria: searchParams.get("categoria") ?? undefined,
    page:      searchParams.get("page") ?? undefined,
    pageSize:  searchParams.get("pageSize") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }

  const { start, end, tipo, categoria, page, pageSize } = parsed.data;
  const adminClient = createServiceRoleClient();
  const { data, error } = await adminClient.rpc("get_movimentacoes", {
    p_salon_id:  auth.profile.salon_id,
    p_start:     start,
    p_end:       end,
    p_tipo:      tipo ?? null,
    p_categoria: categoria ?? null,
    p_page:      page,
    p_page_size: pageSize,
  });

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  return NextResponse.json(data);
}
```

- [ ] **Step 3: Verificar TypeScript**

```bash
npx tsc --noEmit 2>&1 | grep "fluxo-caixa"
```

Esperado: sem erros nas rotas criadas.

- [ ] **Step 4: Commitar**

```bash
git add app/api/fluxo-caixa/kpis/route.ts app/api/fluxo-caixa/movimentacoes/route.ts
git commit -m "feat(api): adiciona routes GET fluxo-caixa/kpis e fluxo-caixa/movimentacoes"
```

---

## Task 3: Types + Hooks React Query

**Files:**
- Create: `features/fluxo-caixa/types.ts`
- Create: `features/fluxo-caixa/hooks/use-fluxo-caixa-kpis.ts`
- Create: `features/fluxo-caixa/hooks/use-movimentacoes.ts`

- [ ] **Step 1: Criar `features/fluxo-caixa/types.ts`**

```typescript
// features/fluxo-caixa/types.ts

export type TipoMovimentacao = "entrada" | "saida";

export type GroupBy = "day" | "week" | "month";

export type FluxoCaixaPeriodo = "semana" | "mes" | "trimestre" | "ano" | "personalizado";

export interface ResumoItem {
  label:    string;
  entradas: number;
  saidas:   number;
  saldo:    number;
}

export interface FluxoCaixaKpis {
  entradas: number;
  saidas:   number;
  saldo:    number;
  margem:   number;
  resumo:   ResumoItem[];
}

export interface Movimentacao {
  id:        string;
  tipo:      TipoMovimentacao;
  date:      string;
  descricao: string;
  categoria: string;
  amount:    number;
}

export interface MovimentacoesResult {
  data:     Movimentacao[];
  total:    number;
  entradas: number;
  saidas:   number;
  saldo:    number;
}

export interface MovimentacoesParams {
  start:      string;
  end:        string;
  groupBy:    GroupBy;
  tipo?:      TipoMovimentacao;
  categoria?: string;
  page?:      number;
  pageSize?:  number;
}

export const GROUPBY_MAP: Record<FluxoCaixaPeriodo, GroupBy> = {
  semana:       "day",
  mes:          "week",
  trimestre:    "month",
  ano:          "month",
  personalizado: "month",
};

export const CATEGORIAS_SAIDA = [
  "Despesa Fixa",
  "Estoque",
  "Marketing",
  "Manutenção",
  "Serviços",
] as const;

export const TODAS_CATEGORIAS = ["Receita", ...CATEGORIAS_SAIDA] as const;
```

- [ ] **Step 2: Criar `features/fluxo-caixa/hooks/use-fluxo-caixa-kpis.ts`**

```typescript
// features/fluxo-caixa/hooks/use-fluxo-caixa-kpis.ts
"use client";

import { useQuery } from "@tanstack/react-query";

import type { FluxoCaixaKpis, GroupBy } from "../types";

async function fetchFluxoCaixaKpis(
  start: string,
  end: string,
  groupBy: GroupBy
): Promise<FluxoCaixaKpis> {
  const params = new URLSearchParams({ start, end, groupBy });
  const res = await fetch(`/api/fluxo-caixa/kpis?${params.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar KPIs do fluxo de caixa");
  return res.json() as Promise<FluxoCaixaKpis>;
}

export function useFluxoCaixaKpis(start: string, end: string, groupBy: GroupBy) {
  return useQuery<FluxoCaixaKpis, Error>({
    queryKey: ["fluxo-caixa", "kpis", start, end, groupBy],
    queryFn:  () => fetchFluxoCaixaKpis(start, end, groupBy),
    staleTime: 30_000,
  });
}
```

- [ ] **Step 3: Criar `features/fluxo-caixa/hooks/use-movimentacoes.ts`**

```typescript
// features/fluxo-caixa/hooks/use-movimentacoes.ts
"use client";

import { useQuery } from "@tanstack/react-query";

import type { MovimentacoesResult, MovimentacoesParams } from "../types";

async function fetchMovimentacoes(params: MovimentacoesParams): Promise<MovimentacoesResult> {
  const sp = new URLSearchParams({
    start:    params.start,
    end:      params.end,
    page:     String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 20),
  });
  if (params.tipo)      sp.set("tipo",      params.tipo);
  if (params.categoria) sp.set("categoria", params.categoria);

  const res = await fetch(`/api/fluxo-caixa/movimentacoes?${sp.toString()}`);
  if (!res.ok) throw new Error("Erro ao carregar movimentações");
  return res.json() as Promise<MovimentacoesResult>;
}

export function useMovimentacoes(params: MovimentacoesParams) {
  return useQuery<MovimentacoesResult, Error>({
    queryKey: ["fluxo-caixa", "movimentacoes", params],
    queryFn:  () => fetchMovimentacoes(params),
    staleTime: 30_000,
  });
}
```

- [ ] **Step 4: Verificar TypeScript**

```bash
npx tsc --noEmit 2>&1 | grep "fluxo-caixa"
```

Esperado: sem erros.

- [ ] **Step 5: Commitar**

```bash
git add features/fluxo-caixa/types.ts features/fluxo-caixa/hooks/
git commit -m "feat(fluxo-caixa): adiciona types e hooks React Query"
```

---

## Task 4: Componentes — FluxoCaixaKpiCards + ResumoTable

**Files:**
- Create: `features/fluxo-caixa/components/fluxo-caixa-kpi-cards.tsx`
- Create: `features/fluxo-caixa/components/resumo-table.tsx`

- [ ] **Step 1: Criar `features/fluxo-caixa/components/fluxo-caixa-kpi-cards.tsx`**

```typescript
// features/fluxo-caixa/components/fluxo-caixa-kpi-cards.tsx
"use client";

import { TrendingUp, TrendingDown, ArrowLeftRight, Percent } from "lucide-react";

import type { FluxoCaixaKpis } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

interface KpiCardProps {
  label:   string;
  value:   string;
  iconBg:  string;
  icon:    React.ReactNode;
  valueColor?: string;
}

function KpiCard({ label, value, iconBg, icon, valueColor }: KpiCardProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <span className={`flex size-9 items-center justify-center rounded-lg ${iconBg}`}>
          {icon}
        </span>
      </div>
      <span className={`text-2xl font-bold tracking-tight sm:text-3xl ${valueColor ?? "text-foreground"}`}>
        {value}
      </span>
    </div>
  );
}

interface FluxoCaixaKpiCardsProps {
  kpis:      FluxoCaixaKpis;
  isLoading?: boolean;
}

export function FluxoCaixaKpiCards({ kpis, isLoading }: FluxoCaixaKpiCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    );
  }

  const margemColor = kpis.margem >= 0 ? "text-emerald-600" : "text-red-600";
  const saldoColor  = kpis.saldo  >= 0 ? "text-foreground"  : "text-red-600";

  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      <KpiCard
        label="Saldo (Período)"
        value={formatCurrency(kpis.saldo)}
        valueColor={saldoColor}
        iconBg="bg-violet-50"
        icon={<ArrowLeftRight className="size-4 text-violet-600" />}
      />
      <KpiCard
        label="Entradas"
        value={formatCurrency(kpis.entradas)}
        valueColor="text-emerald-600"
        iconBg="bg-emerald-50"
        icon={<TrendingUp className="size-4 text-emerald-600" />}
      />
      <KpiCard
        label="Saídas"
        value={formatCurrency(kpis.saidas)}
        valueColor="text-red-600"
        iconBg="bg-red-50"
        icon={<TrendingDown className="size-4 text-red-600" />}
      />
      <KpiCard
        label="Margem"
        value={`${kpis.margem.toFixed(1)}%`}
        valueColor={margemColor}
        iconBg="bg-sky-50"
        icon={<Percent className="size-4 text-sky-600" />}
      />
    </div>
  );
}
```

- [ ] **Step 2: Criar `features/fluxo-caixa/components/resumo-table.tsx`**

```typescript
// features/fluxo-caixa/components/resumo-table.tsx
"use client";

import type { ResumoItem } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

interface ResumoTableProps {
  resumo:    ResumoItem[];
  isLoading?: boolean;
}

export function ResumoTable({ resumo, isLoading }: ResumoTableProps) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }

  if (resumo.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">Nenhum dado para o período.</p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
            <th className="pb-2 pr-4">Período</th>
            <th className="pb-2 pr-4 text-right text-emerald-600">Entradas</th>
            <th className="pb-2 pr-4 text-right text-red-600">Saídas</th>
            <th className="pb-2 text-right">Saldo</th>
          </tr>
        </thead>
        <tbody>
          {resumo.map((item) => (
            <tr key={item.label} className="border-b border-border last:border-0">
              <td className="py-3 pr-4 font-medium text-foreground">{item.label}</td>
              <td className="py-3 pr-4 text-right font-semibold text-emerald-600">
                {formatCurrency(item.entradas)}
              </td>
              <td className="py-3 pr-4 text-right font-semibold text-red-600">
                {formatCurrency(item.saidas)}
              </td>
              <td className={`py-3 text-right font-semibold ${item.saldo >= 0 ? "text-foreground" : "text-red-600"}`}>
                {formatCurrency(item.saldo)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
```

- [ ] **Step 3: Verificar TypeScript**

```bash
npx tsc --noEmit 2>&1 | grep "fluxo-caixa"
```

Esperado: sem erros.

- [ ] **Step 4: Commitar**

```bash
git add features/fluxo-caixa/components/fluxo-caixa-kpi-cards.tsx features/fluxo-caixa/components/resumo-table.tsx
git commit -m "feat(fluxo-caixa): adiciona FluxoCaixaKpiCards e ResumoTable"
```

---

## Task 5: Componente — MovimentacoesRecentes

**Files:**
- Create: `features/fluxo-caixa/components/movimentacoes-recentes.tsx`

- [ ] **Step 1: Criar o componente**

```typescript
// features/fluxo-caixa/components/movimentacoes-recentes.tsx
"use client";

import Link from "next/link";

import { useMovimentacoes } from "../hooks/use-movimentacoes";
import type { Movimentacao, MovimentacoesParams } from "../types";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

function formatDate(isoDate: string) {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(isoDate));
}

const CATEGORIA_COLOR: Record<string, string> = {
  Receita:       "bg-emerald-50 text-emerald-700",
  "Despesa Fixa": "bg-gray-100 text-gray-700",
  Estoque:       "bg-amber-50 text-amber-700",
  Marketing:     "bg-violet-50 text-violet-700",
  "Manutenção":  "bg-orange-50 text-orange-700",
  Serviços:      "bg-sky-50 text-sky-700",
};

function MovimentacaoRow({ mov }: { mov: Movimentacao }) {
  const isEntrada = mov.tipo === "entrada";
  const catColor  = CATEGORIA_COLOR[mov.categoria] ?? "bg-gray-100 text-gray-700";

  return (
    <>
      {/* Desktop */}
      <tr className="hidden border-b border-border last:border-0 md:table-row">
        <td className="py-3 pr-4 text-sm text-muted-foreground whitespace-nowrap">
          {formatDate(mov.date)}
        </td>
        <td className="py-3 pr-4 text-sm font-medium text-foreground">{mov.descricao}</td>
        <td className="py-3 pr-4">
          <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium ${catColor}`}>
            {mov.categoria}
          </span>
        </td>
        <td className="py-3 pr-4">
          <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${
            isEntrada ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
          }`}>
            {isEntrada ? "↗ Entrada" : "↙ Saída"}
          </span>
        </td>
        <td className={`py-3 text-right text-sm font-semibold ${isEntrada ? "text-emerald-600" : "text-red-600"}`}>
          {isEntrada ? "+" : "−"} {formatCurrency(mov.amount)}
        </td>
      </tr>
      {/* Mobile */}
      <li className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-0 md:hidden">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">{mov.descricao}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {formatDate(mov.date)} ·{" "}
            <span className={`inline-block rounded px-1.5 py-0.5 ${catColor}`}>{mov.categoria}</span>
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className={`text-sm font-bold ${isEntrada ? "text-emerald-600" : "text-red-600"}`}>
            {isEntrada ? "+" : "−"} {formatCurrency(mov.amount)}
          </p>
          <span className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-xs font-medium ${
            isEntrada ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
          }`}>
            {isEntrada ? "↗ Entrada" : "↙ Saída"}
          </span>
        </div>
      </li>
    </>
  );
}

interface MovimentacoesRecentesProps {
  params: Pick<MovimentacoesParams, "start" | "end">;
}

export function MovimentacoesRecentes({ params }: MovimentacoesRecentesProps) {
  const { data, isLoading } = useMovimentacoes({
    start:    params.start,
    end:      params.end,
    groupBy:  "month",
    pageSize: 6,
  });

  const movimentacoes = data?.data ?? [];

  return (
    <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold text-foreground">Movimentações Recentes</h2>
        <Link
          href="/fluxo-caixa/movimentacoes"
          className="text-sm font-medium text-primary hover:underline"
        >
          Ver todas
        </Link>
      </div>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      )}

      {!isLoading && movimentacoes.length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhuma movimentação no período.</p>
      )}

      {!isLoading && movimentacoes.length > 0 && (
        <>
          {/* Desktop */}
          <table className="hidden w-full md:table">
            <thead>
              <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
                <th className="pb-2 pr-4">Data</th>
                <th className="pb-2 pr-4">Descrição</th>
                <th className="pb-2 pr-4">Categoria</th>
                <th className="pb-2 pr-4">Tipo</th>
                <th className="pb-2 text-right">Valor</th>
              </tr>
            </thead>
            <tbody>
              {movimentacoes.map((mov) => (
                <MovimentacaoRow key={mov.id} mov={mov} />
              ))}
            </tbody>
          </table>
          {/* Mobile */}
          <ul className="md:hidden">
            {movimentacoes.map((mov) => (
              <MovimentacaoRow key={mov.id} mov={mov} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verificar TypeScript**

```bash
npx tsc --noEmit 2>&1 | grep "fluxo-caixa"
```

Esperado: sem erros.

- [ ] **Step 3: Commitar**

```bash
git add features/fluxo-caixa/components/movimentacoes-recentes.tsx
git commit -m "feat(fluxo-caixa): adiciona MovimentacoesRecentes"
```

---

## Task 6: Componente — MovimentacoesTable (página /movimentacoes)

**Files:**
- Create: `features/fluxo-caixa/components/movimentacoes-table.tsx`

- [ ] **Step 1: Criar o componente**

```typescript
// features/fluxo-caixa/components/movimentacoes-table.tsx
"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { useMovimentacoes } from "../hooks/use-movimentacoes";
import type { Movimentacao, MovimentacoesParams, TipoMovimentacao } from "../types";
import { TODAS_CATEGORIAS } from "../types";

const PAGE_SIZE = 20;

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(centavos / 100);
}

function formatDate(isoDate: string) {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(isoDate));
}

const CATEGORIA_COLOR: Record<string, string> = {
  Receita:       "bg-emerald-50 text-emerald-700",
  "Despesa Fixa": "bg-gray-100 text-gray-700",
  Estoque:       "bg-amber-50 text-amber-700",
  Marketing:     "bg-violet-50 text-violet-700",
  "Manutenção":  "bg-orange-50 text-orange-700",
  Serviços:      "bg-sky-50 text-sky-700",
};

function MovRow({ mov }: { mov: Movimentacao }) {
  const isEntrada = mov.tipo === "entrada";
  const catColor  = CATEGORIA_COLOR[mov.categoria] ?? "bg-gray-100 text-gray-700";

  return (
    <>
      {/* Desktop */}
      <tr className="hidden border-b border-border last:border-0 md:table-row">
        <td className="py-3 pr-4 text-sm text-muted-foreground whitespace-nowrap">{formatDate(mov.date)}</td>
        <td className="py-3 pr-4 text-sm font-medium text-foreground">{mov.descricao}</td>
        <td className="py-3 pr-4">
          <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium ${catColor}`}>
            {mov.categoria}
          </span>
        </td>
        <td className="py-3 pr-4">
          <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${
            isEntrada ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
          }`}>
            {isEntrada ? "↗ Entrada" : "↙ Saída"}
          </span>
        </td>
        <td className={`py-3 text-right text-sm font-semibold ${isEntrada ? "text-emerald-600" : "text-red-600"}`}>
          {isEntrada ? "+" : "−"} {formatCurrency(mov.amount)}
        </td>
      </tr>
      {/* Mobile */}
      <li className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-0 md:hidden">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-foreground">{mov.descricao}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {formatDate(mov.date)} ·{" "}
            <span className={`inline-block rounded px-1.5 py-0.5 ${catColor}`}>{mov.categoria}</span>
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className={`text-sm font-bold ${isEntrada ? "text-emerald-600" : "text-red-600"}`}>
            {isEntrada ? "+" : "−"} {formatCurrency(mov.amount)}
          </p>
          <span className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-xs font-medium ${
            isEntrada ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
          }`}>
            {isEntrada ? "↗ Entrada" : "↙ Saída"}
          </span>
        </div>
      </li>
    </>
  );
}

interface MovimentacoesTableProps {
  start: string;
  end:   string;
}

export function MovimentacoesTable({ start, end }: MovimentacoesTableProps) {
  const [tipo,      setTipo]      = useState<TipoMovimentacao | undefined>(undefined);
  const [categoria, setCategoria] = useState<string | undefined>(undefined);
  const [page,      setPage]      = useState(1);

  const params: MovimentacoesParams = {
    start,
    end,
    groupBy: "month",
    tipo,
    categoria,
    page,
    pageSize: PAGE_SIZE,
  };

  const { data, isLoading } = useMovimentacoes(params);

  const movimentacoes = data?.data ?? [];
  const total         = data?.total ?? 0;
  const totalPages    = Math.max(1, Math.ceil(total / PAGE_SIZE));

  function handleTipoChange(next: TipoMovimentacao | undefined) {
    setTipo(next);
    setCategoria(undefined);
    setPage(1);
  }

  function handleCategoriaChange(next: string) {
    setCategoria(next === "todas" ? undefined : next);
    setPage(1);
  }

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Toggle tipo */}
        <div className="flex overflow-hidden rounded-lg border border-border text-sm">
          {(
            [
              { label: "Todos",    value: undefined },
              { label: "Entradas", value: "entrada" as TipoMovimentacao },
              { label: "Saídas",   value: "saida"   as TipoMovimentacao },
            ] as const
          ).map((opt) => (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => handleTipoChange(opt.value)}
              className={`min-h-[44px] px-3 py-1.5 transition-colors ${
                tipo === opt.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Dropdown categoria */}
        <select
          value={categoria ?? "todas"}
          onChange={(e) => handleCategoriaChange(e.target.value)}
          className="min-h-[44px] rounded-lg border border-border bg-card px-3 py-1.5 text-sm text-foreground"
        >
          <option value="todas">Todas as categorias</option>
          {TODAS_CATEGORIAS.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
      </div>

      {/* Totalizador */}
      {data && (
        <div className="flex flex-wrap gap-4 rounded-xl border border-border bg-card px-5 py-3 text-sm">
          <span className="text-muted-foreground">
            <span className="font-semibold text-emerald-600">{formatCurrency(data.entradas)}</span> entradas
          </span>
          <span className="text-muted-foreground">
            <span className="font-semibold text-red-600">{formatCurrency(data.saidas)}</span> saídas
          </span>
          <span className="text-muted-foreground">
            Saldo: <span className={`font-semibold ${data.saldo >= 0 ? "text-foreground" : "text-red-600"}`}>
              {formatCurrency(data.saldo)}
            </span>
          </span>
          <span className="ml-auto text-muted-foreground">{total} registros</span>
        </div>
      )}

      {/* Tabela */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        {isLoading && (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        )}

        {!isLoading && movimentacoes.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhuma movimentação encontrada.</p>
        )}

        {!isLoading && movimentacoes.length > 0 && (
          <>
            <table className="hidden w-full md:table">
              <thead>
                <tr className="border-b border-border text-left text-xs font-medium text-muted-foreground">
                  <th className="pb-2 pr-4">Data</th>
                  <th className="pb-2 pr-4">Descrição</th>
                  <th className="pb-2 pr-4">Categoria</th>
                  <th className="pb-2 pr-4">Tipo</th>
                  <th className="pb-2 text-right">Valor</th>
                </tr>
              </thead>
              <tbody>
                {movimentacoes.map((mov) => (
                  <MovRow key={mov.id} mov={mov} />
                ))}
              </tbody>
            </table>
            <ul className="md:hidden">
              {movimentacoes.map((mov) => (
                <MovRow key={mov.id} mov={mov} />
              ))}
            </ul>
          </>
        )}
      </div>

      {/* Paginação */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} de {total}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-card disabled:opacity-40"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-card disabled:opacity-40"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verificar TypeScript**

```bash
npx tsc --noEmit 2>&1 | grep "fluxo-caixa"
```

Esperado: sem erros.

- [ ] **Step 3: Commitar**

```bash
git add features/fluxo-caixa/components/movimentacoes-table.tsx
git commit -m "feat(fluxo-caixa): adiciona MovimentacoesTable com filtros e paginação"
```

---

## Task 7: Componentes de Página — FluxoCaixaPage + MovimentacoesPage + index.ts

**Files:**
- Create: `features/fluxo-caixa/components/fluxo-caixa-page.tsx`
- Create: `features/fluxo-caixa/components/movimentacoes-page.tsx`
- Create: `features/fluxo-caixa/index.ts`

- [ ] **Step 1: Criar `features/fluxo-caixa/components/fluxo-caixa-page.tsx`**

```typescript
// features/fluxo-caixa/components/fluxo-caixa-page.tsx
"use client";

import { useState } from "react";
import {
  startOfWeek, endOfWeek,
  startOfMonth, endOfMonth,
  startOfQuarter, endOfQuarter,
  startOfYear, endOfYear,
} from "date-fns";

import { FluxoCaixaKpiCards }    from "./fluxo-caixa-kpi-cards";
import { ResumoTable }           from "./resumo-table";
import { MovimentacoesRecentes } from "./movimentacoes-recentes";
import { useFluxoCaixaKpis }     from "../hooks/use-fluxo-caixa-kpis";
import { GROUPBY_MAP }           from "../types";
import type { FluxoCaixaPeriodo, FluxoCaixaKpis } from "../types";

const PERIODOS: { label: string; value: FluxoCaixaPeriodo }[] = [
  { label: "Semana",    value: "semana"    },
  { label: "Mês",      value: "mes"       },
  { label: "Trimestre",value: "trimestre" },
  { label: "Ano",      value: "ano"       },
  { label: "Personalizado", value: "personalizado" },
];

function getDateRange(
  periodo: FluxoCaixaPeriodo,
  ref: Date,
  customStart?: string,
  customEnd?: string,
): { start: Date; end: Date } {
  switch (periodo) {
    case "semana":     return { start: startOfWeek(ref, { weekStartsOn: 1 }), end: endOfWeek(ref, { weekStartsOn: 1 }) };
    case "mes":        return { start: startOfMonth(ref),   end: endOfMonth(ref)   };
    case "trimestre":  return { start: startOfQuarter(ref), end: endOfQuarter(ref) };
    case "ano":        return { start: startOfYear(ref),    end: endOfYear(ref)    };
    case "personalizado": {
      const s = customStart ? new Date(customStart) : startOfMonth(ref);
      const e = customEnd   ? new Date(customEnd)   : endOfMonth(ref);
      return { start: s, end: e };
    }
  }
}

const EMPTY_KPIS: FluxoCaixaKpis = { entradas: 0, saidas: 0, saldo: 0, margem: 0, resumo: [] };

export function FluxoCaixaPage() {
  const [periodo,     setPeriodo]     = useState<FluxoCaixaPeriodo>("mes");
  const [ref]                         = useState<Date>(new Date());
  const [customStart, setCustomStart] = useState<string>("");
  const [customEnd,   setCustomEnd]   = useState<string>("");

  const { start, end } = getDateRange(periodo, ref, customStart, customEnd);
  const groupBy        = GROUPBY_MAP[periodo];

  const { data: kpis, isLoading } = useFluxoCaixaKpis(
    start.toISOString(),
    end.toISOString(),
    groupBy,
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Fluxo de Caixa</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Acompanhe entradas e saídas financeiras.
          </p>
        </div>

        {/* Seletor de período */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex overflow-hidden rounded-lg border border-border text-sm">
            {PERIODOS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPeriodo(p.value)}
                className={`min-h-[44px] px-3 py-1.5 transition-colors ${
                  periodo === p.value
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {periodo === "personalizado" && (
            <div className="flex items-center gap-2 text-sm">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="min-h-[44px] rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
              />
              <span className="text-muted-foreground">até</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="min-h-[44px] rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
              />
            </div>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <FluxoCaixaKpiCards kpis={kpis ?? EMPTY_KPIS} isLoading={isLoading} />

      {/* Resumo por sub-período */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-foreground">Resumo por Período</h2>
        <ResumoTable resumo={kpis?.resumo ?? []} isLoading={isLoading} />
      </div>

      {/* Movimentações Recentes */}
      <MovimentacoesRecentes
        params={{ start: start.toISOString(), end: end.toISOString() }}
      />
    </div>
  );
}
```

- [ ] **Step 2: Criar `features/fluxo-caixa/components/movimentacoes-page.tsx`**

```typescript
// features/fluxo-caixa/components/movimentacoes-page.tsx
"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  startOfWeek, endOfWeek,
  startOfMonth, endOfMonth,
  startOfQuarter, endOfQuarter,
  startOfYear, endOfYear,
} from "date-fns";

import { MovimentacoesTable } from "./movimentacoes-table";
import type { FluxoCaixaPeriodo } from "../types";

const PERIODOS: { label: string; value: FluxoCaixaPeriodo }[] = [
  { label: "Semana",       value: "semana"        },
  { label: "Mês",         value: "mes"           },
  { label: "Trimestre",   value: "trimestre"     },
  { label: "Ano",         value: "ano"           },
  { label: "Personalizado", value: "personalizado" },
];

function getDateRange(
  periodo: FluxoCaixaPeriodo,
  ref: Date,
  customStart?: string,
  customEnd?: string,
): { start: Date; end: Date } {
  switch (periodo) {
    case "semana":     return { start: startOfWeek(ref, { weekStartsOn: 1 }), end: endOfWeek(ref, { weekStartsOn: 1 }) };
    case "mes":        return { start: startOfMonth(ref),   end: endOfMonth(ref)   };
    case "trimestre":  return { start: startOfQuarter(ref), end: endOfQuarter(ref) };
    case "ano":        return { start: startOfYear(ref),    end: endOfYear(ref)    };
    case "personalizado": {
      const s = customStart ? new Date(customStart) : startOfMonth(ref);
      const e = customEnd   ? new Date(customEnd)   : endOfMonth(ref);
      return { start: s, end: e };
    }
  }
}

export function MovimentacoesPage() {
  const [periodo,     setPeriodo]     = useState<FluxoCaixaPeriodo>("mes");
  const [ref]                         = useState<Date>(new Date());
  const [customStart, setCustomStart] = useState<string>("");
  const [customEnd,   setCustomEnd]   = useState<string>("");

  const { start, end } = getDateRange(periodo, ref, customStart, customEnd);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href="/fluxo-caixa"
            className="mb-1 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            <ArrowLeft className="size-3" /> Fluxo de Caixa
          </Link>
          <h1 className="text-2xl font-bold text-foreground">Todas as Movimentações</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Histórico completo de entradas e saídas.
          </p>
        </div>

        {/* Seletor de período */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex overflow-hidden rounded-lg border border-border text-sm">
            {PERIODOS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPeriodo(p.value)}
                className={`min-h-[44px] px-3 py-1.5 transition-colors ${
                  periodo === p.value
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {periodo === "personalizado" && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="min-h-[44px] rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
              />
              <span className="text-sm text-muted-foreground">até</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="min-h-[44px] rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
              />
            </div>
          )}
        </div>
      </div>

      <MovimentacoesTable start={start.toISOString()} end={end.toISOString()} />
    </div>
  );
}
```

- [ ] **Step 3: Criar `features/fluxo-caixa/index.ts`**

```typescript
// features/fluxo-caixa/index.ts
export { FluxoCaixaPage }    from "./components/fluxo-caixa-page";
export { MovimentacoesPage } from "./components/movimentacoes-page";
export { useFluxoCaixaKpis } from "./hooks/use-fluxo-caixa-kpis";
export { useMovimentacoes }  from "./hooks/use-movimentacoes";
export type {
  FluxoCaixaKpis,
  FluxoCaixaPeriodo,
  GroupBy,
  Movimentacao,
  MovimentacoesParams,
  MovimentacoesResult,
  ResumoItem,
  TipoMovimentacao,
} from "./types";
```

- [ ] **Step 4: Verificar TypeScript**

```bash
npx tsc --noEmit 2>&1 | grep "fluxo-caixa"
```

Esperado: sem erros.

- [ ] **Step 5: Commitar**

```bash
git add features/fluxo-caixa/components/fluxo-caixa-page.tsx \
        features/fluxo-caixa/components/movimentacoes-page.tsx \
        features/fluxo-caixa/index.ts
git commit -m "feat(fluxo-caixa): adiciona FluxoCaixaPage, MovimentacoesPage e index"
```

---

## Task 8: Páginas Next.js + Atualização da Nav

**Files:**
- Create: `app/(dashboard)/fluxo-caixa/page.tsx`
- Create: `app/(dashboard)/fluxo-caixa/movimentacoes/page.tsx`
- Modify: `components/lumy/dashboard-shell.tsx`

- [ ] **Step 1: Criar `app/(dashboard)/fluxo-caixa/page.tsx`**

```typescript
// app/(dashboard)/fluxo-caixa/page.tsx
import { redirect } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";
import { FluxoCaixaPage } from "@/features/fluxo-caixa";

export default async function Page() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <FluxoCaixaPage />;
}
```

- [ ] **Step 2: Criar `app/(dashboard)/fluxo-caixa/movimentacoes/page.tsx`**

```typescript
// app/(dashboard)/fluxo-caixa/movimentacoes/page.tsx
import { redirect } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";
import { MovimentacoesPage } from "@/features/fluxo-caixa";

export default async function Page() {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return <MovimentacoesPage />;
}
```

- [ ] **Step 3: Atualizar `components/lumy/dashboard-shell.tsx`**

Adicionar `ArrowLeftRight` ao import do lucide-react. O arquivo já importa `CreditCard, ShoppingBag, TrendingDown, Wallet` — adicione `ArrowLeftRight` na mesma linha.

Localizar a linha de import atual (linha ~11):
```typescript
import {
  // ... outros ícones ...
  CreditCard,
  // ...
  ShoppingBag,
  // ...
  TrendingDown,
  // ...
  Wallet,
  // ...
} from "lucide-react";
```

Adicionar `ArrowLeftRight` ao import.

Localizar `financeNavItems` (linha ~48):
```typescript
const financeNavItems = [
  { href: "/despesas",   label: "Despesas",   icon: TrendingDown },
  { href: "/vales",      label: "Vales",      icon: Wallet       },
  { href: "/vendas",     label: "Vendas",     icon: ShoppingBag  },
  { href: "/pagamentos", label: "Pagamentos", icon: CreditCard   },
];
```

Substituir por:
```typescript
const financeNavItems = [
  { href: "/vendas",        label: "Vendas",        icon: ShoppingBag    },
  { href: "/pagamentos",    label: "Pagamentos",    icon: CreditCard     },
  { href: "/fluxo-caixa",  label: "Fluxo de Caixa", icon: ArrowLeftRight },
  { href: "/despesas",     label: "Despesas",     icon: TrendingDown   },
  { href: "/vales",        label: "Vales",        icon: Wallet         },
];
```

- [ ] **Step 4: Verificar TypeScript e build**

```bash
npx tsc --noEmit 2>&1 | grep -E "error|fluxo"
```

Esperado: sem erros.

- [ ] **Step 5: Commitar**

```bash
git add app/(dashboard)/fluxo-caixa/ components/lumy/dashboard-shell.tsx
git commit -m "feat(fluxo-caixa): adiciona páginas /fluxo-caixa e /fluxo-caixa/movimentacoes e atualiza nav"
```

---

## Task 9: Build Final + Verificação no Browser

**Files:** nenhum — apenas verificação

- [ ] **Step 1: Rodar build completo**

```bash
npm run build 2>&1 | tail -30
```

Esperado: `✓ Compiled successfully` ou similar. Zero erros de TypeScript ou módulos faltando.

- [ ] **Step 2: Iniciar o servidor de desenvolvimento**

```bash
npm run dev
```

- [ ] **Step 3: Verificar página /fluxo-caixa**

Abrir `http://localhost:3000/fluxo-caixa` e confirmar:

- [ ] 4 KPI cards renderizam (Saldo, Entradas, Saídas, Margem)
- [ ] Skeleton de loading aparece e some após carregar
- [ ] Seletor de período Semana / Mês / Trimestre / Ano / Personalizado funciona
- [ ] Tabela de Resumo atualiza ao mudar período
- [ ] Movimentações Recentes lista as últimas 6 entradas/saídas
- [ ] Botão "Ver todas" navega para `/fluxo-caixa/movimentacoes`
- [ ] Sidebar mostra "Fluxo de Caixa" com ícone ArrowLeftRight entre Pagamentos e Despesas

- [ ] **Step 4: Verificar página /fluxo-caixa/movimentacoes**

- [ ] Toggle Todos / Entradas / Saídas filtra corretamente
- [ ] Dropdown de Categoria filtra corretamente
- [ ] Totalizador atualiza ao mudar filtros
- [ ] Paginação funciona (Anterior / Próximo)
- [ ] Botão "← Fluxo de Caixa" volta para a página principal
- [ ] Responsivo: cards no mobile (320px), tabela no desktop (1024px+)
- [ ] Touch targets ≥ 44×44px em todos os botões
- [ ] Sem overflow horizontal em nenhum breakpoint

- [ ] **Step 5: Commitar resultado**

```bash
git add -A
git commit -m "feat(fluxo-caixa): build e verificação final — spec 049 completo"
```
