# Ajustes Mobile PWA Funcionarias Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajustar o PWA mobile para comandas sem dona, servicos com executor por item, ganhos com previsao/filtro, solicitacao de vale e edicao de perfil com foto.

**Architecture:** O app principal continua dono do fechamento de comandas e da aprovacao de vales. O mobile ganha APIs dedicadas para listar comandas, adicionar servicos com executor igual ao funcionario logado, consultar ganhos e solicitar vales. Comissoes passam a usar `cashier_ticket_items.executor_employee_id`, mantendo `employee_id` como compatibilidade para dados legados.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Supabase Auth/Database/Storage, Zod, TanStack Query, Tailwind CSS, SQL migrations.

---

## Pre-flight Obrigatorio

- Ler antes de implementar:
  - `node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md`
  - `node_modules/next/dist/docs/01-app/02-guides/forms.md`
  - `lumy-design-system/project/RESPONSIVIDADE.md`
- Nao usar browser/visual automation para estas funcoes, por preferencia explicita do usuario.
- Preservar alteracoes pre-existentes nao relacionadas no working tree:
  - `app/api/cashier/close/route.ts`
  - `app/api/cashier/open/route.ts`
  - arquivos nao rastreados de skills/plugins.
- Antes de cada commit, conferir `git diff --check` e `git status --short`.

## File Structure

### Banco e funcoes SQL

- Modify: `supabase/migrations/034_create_close_cashier_ticket_fn.sql`
  - Gerar comissao usando `COALESCE(cti.executor_employee_id, cti.employee_id)`.
- Create: `supabase/migrations/20260430_mobile_pwa_adjustments.sql`
  - Adicionar `cashier_ticket_items.executor_employee_id`.
  - Adicionar `employees.avatar_url`.
  - Adicionar auditoria em `employee_advances` para solicitacao/aprovacao/rejeicao mobile.
  - Criar bucket `profile-photos` se a tabela Storage estiver acessivel via migration.
  - Criar indices para executor, avatar e vales pendentes.

### Helpers server-side testaveis

- Create: `features/mobile/server/session.ts`
  - Helper para pegar sessao mobile + funcionario ativo.
- Create: `features/mobile/server/earnings.ts`
  - Period parsing, range em America/Sao_Paulo, agregacao de ganhos, previsao futura.
- Create: `features/mobile/server/earnings.test.ts`
  - Testes com `node:assert` via `tsx`.
- Create: `features/mobile/server/profile.ts`
  - Validacao de perfil, senha, foto e geracao de path do avatar.
- Create: `features/mobile/server/profile.test.ts`
  - Testes puros de validacao/path.

### APIs mobile

- Create: `app/api/mobile/comandas/route.ts`
  - Lista todas as comandas do salao exceto canceladas.
- Create: `app/api/mobile/comandas/[id]/route.ts`
  - Detalhe seguro da comanda.
- Create: `app/api/mobile/comandas/[id]/items/route.ts`
  - Adiciona servico ativo com `executor_employee_id` da funcionaria logada.
- Modify: `app/api/mobile/ganhos/route.ts`
  - Aceitar `today`, `week`, `month`, `custom`, `start`, `end`; retornar realizado + previsao.
- Create: `app/api/mobile/vales/route.ts`
  - Criar `employee_advances.status = 'pending'` para a funcionaria logada.
- Create: `app/api/mobile/perfil/route.ts`
  - Atualizar nome/telefone em `employees` e sincronizar `profiles`.
- Create: `app/api/mobile/perfil/password/route.ts`
  - Trocar senha via Supabase Auth.
- Create: `app/api/mobile/perfil/photo/route.ts`
  - Validar imagem, subir para Storage e gravar `employees.avatar_url`.

### APIs app principal

- Modify: `app/api/comandas/[id]/items/route.ts`
  - Continuar exigindo profissional no desktop, mas gravar `executor_employee_id` e `employee_id` por compatibilidade.
  - Rejeitar `cancelada` e `finalizada`.
- Modify: `app/api/comandas/[id]/route.ts`
  - Ler e escrever executor por item.
- Modify: `app/api/comandas/[id]/status/route.ts`
  - Bloquear `professional` fechando/reabrindo comanda; admin/receptionist mantem fluxo.
- Modify: `app/api/vales/route.ts`
  - Listar `pending`, `approved`, `rejected`, `quitado` com campos de auditoria.
- Create: `app/api/vales/[id]/review/route.ts`
  - Aprovar/reprovar vale pendente.
- Modify: `app/api/vales/kpis/route.ts`
  - KPIs devem tratar ativo como `approved`; `pending` separado; `rejected` fora de ativos.

### Mobile UI

- Modify: `lib/mobile/auth.ts`
  - Incluir `employee.avatarUrl`.
- Modify: `app/mobile/(app)/comandas/page.tsx`
  - Usar API/helper mobile para todas comandas, remover criar nova se fora do escopo operacional.
- Modify: `app/mobile/(app)/comandas/[id]/page.tsx`
  - Mostrar executor do item e painel de adicionar servico.
- Replace: `app/mobile/(app)/comandas/[id]/_components/item-actions.tsx`
  - Remover fechamento; virar componente `AddServicePanel` ou criar arquivo novo.
- Create: `app/mobile/(app)/comandas/[id]/_components/add-service-panel.tsx`
  - Lista servicos ativos e chama API mobile.
- Modify: `app/mobile/(app)/ganhos/page.tsx`
  - Filtros Hoje/Semana/Mes/Personalizado, previsao, botao solicitar vale.
- Create: `app/mobile/(app)/ganhos/_components/period-filter.tsx`
- Create: `app/mobile/(app)/ganhos/_components/request-vale-dialog.tsx`
- Modify: `app/mobile/(app)/perfil/page.tsx`
  - Form de nome/telefone/senha/foto.
- Create: `app/mobile/(app)/perfil/_components/profile-form.tsx`
- Create: `app/mobile/(app)/perfil/_components/profile-photo-form.tsx`

### App principal UI

- Modify: `features/comandas/components/comanda-detail-dialog.tsx`
  - Campo executor segue obrigatorio; textos deixam claro que executor recebe comissao.
- Modify: `features/vales/types.ts`
  - Status reais: `pending`, `approved`, `rejected`, `quitado`.
- Modify: `features/vales/components/historico-vales-table.tsx`
  - Badge por status, cards mobile, botoes Aprovar/Reprovar em pendentes.
- Create: `features/vales/components/review-vale-dialog.tsx`
  - Dialog de aprovar/reprovar com motivo de rejeicao opcional/obrigatorio ao reprovar.
- Modify: `features/vales/components/vales-kpi-cards.tsx`
  - Mostrar pendentes se API devolver.
- Modify: `features/vales/hooks/use-vales.ts`
  - Invalidar lista/KPIs apos review.
- Create: `features/vales/hooks/use-review-vale.ts`

---

### Task 1: Migration de Dados e Comissao por Executor

**Files:**
- Create: `supabase/migrations/20260430_mobile_pwa_adjustments.sql`
- Modify: `supabase/migrations/034_create_close_cashier_ticket_fn.sql`

- [ ] **Step 1: Criar migration de schema**

Adicionar o arquivo `supabase/migrations/20260430_mobile_pwa_adjustments.sql` com este conteudo:

```sql
-- Ajustes Mobile PWA Funcionarias

ALTER TABLE public.cashier_ticket_items
  ADD COLUMN IF NOT EXISTS executor_employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL;

UPDATE public.cashier_ticket_items
SET executor_employee_id = employee_id
WHERE executor_employee_id IS NULL
  AND employee_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS cti_executor_employee_idx
  ON public.cashier_ticket_items (executor_employee_id)
  WHERE deleted_at IS NULL;

ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS avatar_url text;

ALTER TABLE public.employee_advances
  ADD COLUMN IF NOT EXISTS requested_by_employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_by_user_id uuid,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS rejection_reason text;

CREATE INDEX IF NOT EXISTS employee_advances_pending_idx
  ON public.employee_advances (salon_id, status, requested_at DESC)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS employee_advances_requested_by_employee_idx
  ON public.employee_advances (requested_by_employee_id, requested_at DESC)
  WHERE requested_by_employee_id IS NOT NULL;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'profile-photos',
  'profile-photos',
  true,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;
```

- [ ] **Step 2: Atualizar funcao de fechamento para usar executor**

Em `supabase/migrations/034_create_close_cashier_ticket_fn.sql`, trocar o trecho do insert em `employee_commissions` para:

```sql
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
    ROUND((COALESCE(cti.price, 0)::numeric * COALESCE(s.commission_rate, 0)::numeric / 100.0))::integer,
    COALESCE(s.commission_rate, 0)::numeric(5,2)
  FROM public.cashier_ticket_items cti
  LEFT JOIN public.services s ON s.id = cti.service_id
  WHERE cti.cashier_ticket_id = p_ticket_id
    AND cti.salon_id = p_salon_id
    AND cti.deleted_at IS NULL
    AND COALESCE(cti.executor_employee_id, cti.employee_id) IS NOT NULL;
```

- [ ] **Step 3: Verificar migration localmente**

Run:

```bash
supabase db push --local
```

Expected: migrations aplicadas sem erro. Se Supabase local nao estiver ativo, registrar no resultado e validar pelo menos sintaxe SQL por revisao manual.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260430_mobile_pwa_adjustments.sql supabase/migrations/034_create_close_cashier_ticket_fn.sql
git commit -m "feat: add mobile executor schema"
```

---

### Task 2: Helpers Server-Side para Mobile

**Files:**
- Create: `features/mobile/server/session.ts`
- Create: `features/mobile/server/earnings.ts`
- Create: `features/mobile/server/earnings.test.ts`
- Create: `features/mobile/server/profile.ts`
- Create: `features/mobile/server/profile.test.ts`

- [ ] **Step 1: Criar helper de sessao mobile**

Criar `features/mobile/server/session.ts`:

```ts
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

export type MobileEmployeeSession = {
  userId: string;
  email: string;
  role: string;
  salonId: string;
  employeeId: string;
  employeePublicId: number;
  employeeName: string;
};

export async function getRequiredMobileEmployeeSession(): Promise<
  | { ok: true; session: MobileEmployeeSession }
  | { ok: false; status: 401 | 403; error: "unauthorized" | "employee_not_linked" }
> {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { ok: false, status: 401, error: "unauthorized" };

  const admin = createServiceRoleClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role, salon_id, is_active")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; is_active: boolean }>();

  if (!profile || !profile.is_active) return { ok: false, status: 401, error: "unauthorized" };

  const { data: employee } = await admin
    .from("employees")
    .select("id, public_id, name")
    .eq("user_id", user.id)
    .eq("salon_id", profile.salon_id)
    .is("deleted_at", null)
    .maybeSingle<{ id: string; public_id: number; name: string }>();

  if (!employee) return { ok: false, status: 403, error: "employee_not_linked" };

  return {
    ok: true,
    session: {
      userId: user.id,
      email: user.email ?? "",
      role: profile.role,
      salonId: profile.salon_id,
      employeeId: employee.id,
      employeePublicId: Number(employee.public_id),
      employeeName: employee.name,
    },
  };
}
```

- [ ] **Step 2: Escrever testes puros de ganhos**

Criar `features/mobile/server/earnings.test.ts`:

```ts
import assert from "node:assert/strict";
import {
  buildEarningsSummary,
  getMobilePeriodRange,
  parseMobileGanhosQuery,
} from "./earnings";

const fixedNow = new Date("2026-04-30T15:00:00.000Z");

assert.deepEqual(parseMobileGanhosQuery(new URLSearchParams("period=today")), {
  period: "today",
  start: null,
  end: null,
});

assert.deepEqual(parseMobileGanhosQuery(new URLSearchParams("period=custom&start=2026-04-01&end=2026-04-10")), {
  period: "custom",
  start: "2026-04-01",
  end: "2026-04-10",
});

assert.throws(
  () => parseMobileGanhosQuery(new URLSearchParams("period=custom&start=2026-04-10&end=2026-04-01")),
  /invalid_period/
);

const week = getMobilePeriodRange({ period: "week", start: null, end: null }, fixedNow);
assert.equal(week.from.toISOString(), "2026-04-27T03:00:00.000Z");
assert.equal(week.to.toISOString(), "2026-05-04T03:00:00.000Z");

const summary = buildEarningsSummary({
  commissions: [
    { amount: 1000, created_at: "2026-04-28T13:00:00.000Z", serviceName: "Corte" },
    { amount: 2500, created_at: "2026-04-28T14:00:00.000Z", serviceName: "Cor" },
  ],
  forecastItems: [
    { estimatedAmount: 1500, start_time: "2026-05-01T13:00:00.000Z", serviceName: "Escova" },
  ],
});

assert.equal(summary.realizedTotal, 3500);
assert.equal(summary.forecastTotal, 5000);
assert.equal(summary.attendances, 2);
assert.equal(summary.byDay[0]?.date, "2026-04-28");
assert.equal(summary.topServico?.name, "Corte");

console.log("earnings helpers ok");
```

- [ ] **Step 3: Implementar helpers de ganhos ate testes passarem**

Criar `features/mobile/server/earnings.ts`:

```ts
export type MobilePeriod = "today" | "week" | "month" | "custom";

export type ParsedMobileGanhosQuery = {
  period: MobilePeriod;
  start: string | null;
  end: string | null;
};

export type CommissionInput = {
  amount: number;
  created_at: string;
  serviceName: string;
};

export type ForecastInput = {
  estimatedAmount: number;
  start_time: string;
  serviceName: string;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseMobileGanhosQuery(params: URLSearchParams): ParsedMobileGanhosQuery {
  const rawPeriod = params.get("period") ?? "week";
  if (!["today", "week", "month", "custom"].includes(rawPeriod)) {
    throw new Error("invalid_period");
  }

  const period = rawPeriod as MobilePeriod;
  const start = params.get("start");
  const end = params.get("end");

  if (period !== "custom") return { period, start: null, end: null };
  if (!start || !end || !DATE_RE.test(start) || !DATE_RE.test(end) || start > end) {
    throw new Error("invalid_period");
  }

  return { period, start, end };
}

function getSpDate(now: Date) {
  return now.toLocaleDateString("sv", { timeZone: "America/Sao_Paulo" });
}

function fromSpDate(date: string) {
  return new Date(`${date}T00:00:00-03:00`);
}

export function getMobilePeriodRange(query: ParsedMobileGanhosQuery, now = new Date()) {
  if (query.period === "custom") {
    const from = fromSpDate(query.start!);
    const to = fromSpDate(query.end!);
    to.setUTCDate(to.getUTCDate() + 1);
    return { from, to };
  }

  const today = getSpDate(now);
  const from = fromSpDate(today);

  if (query.period === "today") {
    const to = new Date(from.getTime() + 24 * 60 * 60 * 1000);
    return { from, to };
  }

  const spNow = new Date(now.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));

  if (query.period === "week") {
    const day = spNow.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const monday = new Date(spNow);
    monday.setDate(spNow.getDate() + mondayOffset);
    const weekStart = fromSpDate(monday.toLocaleDateString("sv"));
    const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
    return { from: weekStart, to: weekEnd };
  }

  const monthStart = fromSpDate(`${spNow.getFullYear()}-${String(spNow.getMonth() + 1).padStart(2, "0")}-01`);
  const monthEnd = new Date(monthStart);
  monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1);
  return { from: monthStart, to: monthEnd };
}

export function buildEarningsSummary(input: { commissions: CommissionInput[]; forecastItems: ForecastInput[] }) {
  const realizedTotal = input.commissions.reduce((sum, row) => sum + row.amount, 0);
  const estimatedFutureTotal = input.forecastItems.reduce((sum, row) => sum + row.estimatedAmount, 0);
  const byDayMap = new Map<string, { attendances: number; total: number }>();
  const services = new Map<string, number>();

  for (const row of input.commissions) {
    const date = new Date(row.created_at).toLocaleDateString("sv", { timeZone: "America/Sao_Paulo" });
    const current = byDayMap.get(date) ?? { attendances: 0, total: 0 };
    byDayMap.set(date, { attendances: current.attendances + 1, total: current.total + row.amount });
    services.set(row.serviceName, (services.get(row.serviceName) ?? 0) + 1);
  }

  let topServico: { name: string; count: number } | null = null;
  for (const [name, count] of services) {
    if (!topServico || count > topServico.count) topServico = { name, count };
  }

  return {
    realizedTotal,
    estimatedFutureTotal,
    forecastTotal: realizedTotal + estimatedFutureTotal,
    attendances: input.commissions.length,
    ticketMedio: input.commissions.length > 0 ? Math.round(realizedTotal / input.commissions.length) : 0,
    topServico,
    byDay: Array.from(byDayMap.entries())
      .map(([date, values]) => ({ date, ...values }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  };
}
```

- [ ] **Step 4: Testar helpers de ganhos**

Run:

```bash
npx tsx features/mobile/server/earnings.test.ts
```

Expected:

```text
earnings helpers ok
```

- [ ] **Step 5: Criar testes de perfil**

Criar `features/mobile/server/profile.test.ts`:

```ts
import assert from "node:assert/strict";
import { buildAvatarPath, validateProfilePhoto, validateProfileUpdate } from "./profile";

assert.deepEqual(validateProfileUpdate({ name: " Ana ", phone: " (11) 99999-0000 " }), {
  name: "Ana",
  phone: "(11) 99999-0000",
});

assert.throws(() => validateProfileUpdate({ name: "", phone: "" }), /name_required/);

assert.equal(validateProfilePhoto({ size: 1_000_000, type: "image/webp" }).ok, true);
assert.deepEqual(validateProfilePhoto({ size: 3_000_000, type: "image/png" }), {
  ok: false,
  error: "file_too_large",
});
assert.deepEqual(validateProfilePhoto({ size: 1000, type: "image/gif" }), {
  ok: false,
  error: "invalid_file_type",
});

assert.equal(
  buildAvatarPath({ salonId: "salon-a", employeeId: "emp-b", extension: "png" }),
  "salon-a/employees/emp-b/avatar.png"
);

console.log("profile helpers ok");
```

- [ ] **Step 6: Implementar helpers de perfil**

Criar `features/mobile/server/profile.ts`:

```ts
export function validateProfileUpdate(input: { name: unknown; phone: unknown }) {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  if (name.length < 2) throw new Error("name_required");
  if (phone.length > 30) throw new Error("phone_too_long");
  return { name, phone: phone || null };
}

export function validateProfilePhoto(file: { size: number; type: string }):
  | { ok: true }
  | { ok: false; error: "file_too_large" | "invalid_file_type" } {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return { ok: false, error: "invalid_file_type" };
  }
  if (file.size > 2 * 1024 * 1024) return { ok: false, error: "file_too_large" };
  return { ok: true };
}

export function extensionFromMime(type: string) {
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  return "jpg";
}

export function buildAvatarPath(input: { salonId: string; employeeId: string; extension: string }) {
  return `${input.salonId}/employees/${input.employeeId}/avatar.${input.extension}`;
}
```

- [ ] **Step 7: Testar helpers de perfil**

Run:

```bash
npx tsx features/mobile/server/profile.test.ts
```

Expected:

```text
profile helpers ok
```

- [ ] **Step 8: Commit**

```bash
git add features/mobile/server/session.ts features/mobile/server/earnings.ts features/mobile/server/earnings.test.ts features/mobile/server/profile.ts features/mobile/server/profile.test.ts
git commit -m "feat: add mobile server helpers"
```

---

### Task 3: APIs Mobile de Comandas e Servicos

**Files:**
- Create: `app/api/mobile/comandas/route.ts`
- Create: `app/api/mobile/comandas/[id]/route.ts`
- Create: `app/api/mobile/comandas/[id]/items/route.ts`
- Modify: `app/api/comandas/[id]/items/route.ts`
- Modify: `app/api/comandas/[id]/route.ts`
- Modify: `app/api/comandas/[id]/status/route.ts`

- [ ] **Step 1: Criar API mobile para lista de comandas**

Criar `app/api/mobile/comandas/route.ts` com GET que usa `getRequiredMobileEmployeeSession`, `createServiceRoleClient`, consulta `cashier_tickets` por `salon_id`, `.neq("status", "cancelada")`, `.is("deleted_at", null)`, ordena `open_time desc`, inclui itens/servicos/executor e retorna:

```ts
return NextResponse.json({
  comandas: rows.map((ticket) => ({
    id: ticket.id,
    publicId: ticket.public_id,
    cmdNumber: `CMD-${String(ticket.public_id).padStart(4, "0")}`,
    customerName: ticket.customers?.name ?? "Cliente não informado",
    status: ticket.status,
    totalAmount: ticket.total_amount,
    openTime: ticket.open_time,
    services: ticket.cashier_ticket_items.map((item) => item.services?.name ?? "Serviço"),
  })),
});
```

Select esperado:

```ts
.select(`
  id, public_id, status, open_time, total_amount,
  customers!customer_id ( id, name, phone ),
  cashier_ticket_items!cashier_ticket_id (
    id, price,
    services!service_id ( id, name, public_id ),
    executor:employees!cashier_ticket_items_executor_employee_id_fkey ( id, name, public_id )
  )
`)
```

- [ ] **Step 2: Criar API mobile para detalhe**

Criar `app/api/mobile/comandas/[id]/route.ts` com mesma autorizacao e filtro `salon_id`, bloqueando `cancelada` com `404`. Retornar `ticket` normalizado com `executorName` em cada item.

- [ ] **Step 3: Criar API mobile para adicionar item**

Criar `app/api/mobile/comandas/[id]/items/route.ts`:

```ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getRequiredMobileEmployeeSession } from "@/features/mobile/server/session";
import { createServiceRoleClient } from "@/lib/supabase/server";

const AddMobileItemSchema = z.object({
  servicePublicId: z.coerce.number().int().min(1),
});

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getRequiredMobileEmployeeSession();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await params;
  const parsed = AddMobileItemSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "validation_error" }, { status: 400 });

  const admin = createServiceRoleClient();
  const { data: ticket } = await admin
    .from("cashier_tickets")
    .select("id, status, total_amount")
    .eq("id", id)
    .eq("salon_id", auth.session.salonId)
    .is("deleted_at", null)
    .maybeSingle<{ id: string; status: string; total_amount: number }>();

  if (!ticket || ticket.status === "cancelada") return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (ticket.status === "finalizada") return NextResponse.json({ error: "comanda_finalizada" }, { status: 422 });

  const { data: service } = await admin
    .from("services")
    .select("id, price, active")
    .eq("public_id", parsed.data.servicePublicId)
    .eq("salon_id", auth.session.salonId)
    .is("deleted_at", null)
    .maybeSingle<{ id: string; price: number; active: boolean }>();

  if (!service || !service.active) return NextResponse.json({ error: "service_not_found" }, { status: 404 });

  const { error: insertError } = await admin.from("cashier_ticket_items").insert({
    salon_id: auth.session.salonId,
    cashier_ticket_id: id,
    service_id: service.id,
    employee_id: auth.session.employeeId,
    executor_employee_id: auth.session.employeeId,
    price: service.price,
    quantity: 1,
  });

  if (insertError) return NextResponse.json({ error: "internal_error" }, { status: 500 });

  const newTotal = ticket.total_amount + service.price;
  await admin.from("cashier_tickets").update({ total_amount: newTotal }).eq("id", id);
  return NextResponse.json({ success: true, newTotal }, { status: 201 });
}
```

- [ ] **Step 4: Atualizar API desktop de itens**

Em `app/api/comandas/[id]/items/route.ts`:

- Manter `employeePublicId` obrigatorio.
- Buscar `employee.id` como hoje.
- No insert, gravar `executor_employee_id: employee.id` junto de `employee_id: employee.id`.
- Trocar bloqueio:

```ts
if (["finalizada", "cancelada"].includes(ticket.status)) {
  return NextResponse.json({ error: "comanda_locked" }, { status: 422 });
}
```

- [ ] **Step 5: Atualizar API desktop de detalhe/patch**

Em `app/api/comandas/[id]/route.ts`:

- Select deve usar alias `executor`.
- Inserts em `PATCH` devem incluir `executor_employee_id: employee.id`.
- Resposta deve manter compatibilidade `employees` se componentes ainda usam `item.employees`, mas adicionar `executor` para nova UI.

- [ ] **Step 6: Bloquear fechamento por professional na API de status**

Em `app/api/comandas/[id]/status/route.ts`, antes de atualizar:

```ts
if ((newStatus === "finalizada" || ticket.status === "finalizada") && auth.profile.role === "professional") {
  return NextResponse.json({ error: "forbidden" }, { status: 403 });
}
```

Ajustar tipo do profile para incluir `role`.

- [ ] **Step 7: Validar build parcial**

Run:

```bash
npm run lint
```

Expected: sem erros novos nestes arquivos.

- [ ] **Step 8: Commit**

```bash
git add app/api/mobile/comandas app/api/comandas/[id]/items/route.ts app/api/comandas/[id]/route.ts app/api/comandas/[id]/status/route.ts
git commit -m "feat: add mobile command APIs"
```

---

### Task 4: Mobile UI de Comandas

**Files:**
- Modify: `app/mobile/(app)/comandas/page.tsx`
- Modify: `app/mobile/(app)/comandas/[id]/page.tsx`
- Create: `app/mobile/(app)/comandas/[id]/_components/add-service-panel.tsx`
- Remove or stop using: `app/mobile/(app)/comandas/[id]/_components/item-actions.tsx`

- [ ] **Step 1: Atualizar lista de comandas**

Em `app/mobile/(app)/comandas/page.tsx`:

- Remover `getSpDayBoundsUTC` e RPC por dia.
- Buscar todas comandas do salao exceto canceladas direto no server component ou consumir `/api/mobile/comandas` via helper server.
- Remover `rightSlot` de `Nova comanda` se a operacao mobile nao precisar criar comanda.
- Cards devem continuar touch target >= 44px.

Estrutura render esperada:

```tsx
<MobileHeader title="Comandas" />
<div className="space-y-4 px-4 pb-4">
  <section className="grid grid-cols-2 gap-2">
    <div className="min-h-[72px] rounded-2xl border border-[#E7E1DC] bg-white p-3 text-center">
      <p className="text-lg font-bold text-[#1F2937]">{openCount}</p>
      <p className="text-[10px] text-[#667085]">Disponíveis</p>
    </div>
    <div className="min-h-[72px] rounded-2xl border border-[#E7E1DC] bg-white p-3 text-center">
      <p className="text-lg font-bold text-[#1F2937]">{formatCurrency(totalOpen)}</p>
      <p className="text-[10px] text-[#667085]">Total aberto</p>
    </div>
  </section>
  <div className="space-y-3">
    {comandas.map((comanda) => <ComandaCardMobile key={comanda.id} comanda={comanda} />)}
  </div>
</div>
```

- [ ] **Step 2: Atualizar detalhe para executor**

Em `app/mobile/(app)/comandas/[id]/page.tsx`:

- Select deve ler `executor` por `executor_employee_id`.
- Texto abaixo do servico deve usar `item.executor?.name ?? item.employees?.name ?? "Executor não informado"`.
- Nao renderizar fechamento.
- Renderizar `<AddServicePanel comandaId={data.id} status={data.status} />`.

- [ ] **Step 3: Criar painel mobile de adicionar servico**

Criar `app/mobile/(app)/comandas/[id]/_components/add-service-panel.tsx`:

```tsx
"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

type ServiceOption = { publicId: number; name: string; price: number };
type ComandaStatus = "em_aberto" | "em_atendimento" | "finalizada" | "cancelada";

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(centavos / 100);
}

export function AddServicePanel({ comandaId, status }: { comandaId: string; status: ComandaStatus }) {
  const router = useRouter();
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [servicePublicId, setServicePublicId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let alive = true;
    fetch("/api/services?active=true")
      .then((res) => res.json())
      .then((data: { services?: Array<{ public_id?: number; id?: number; name: string; price: number; active?: boolean }> }) => {
        if (!alive) return;
        setServices((data.services ?? [])
          .filter((service) => service.active !== false)
          .map((service) => ({ publicId: Number(service.public_id ?? service.id), name: service.name, price: service.price })));
      })
      .catch(() => alive && setError("Não foi possível carregar serviços."));
    return () => { alive = false; };
  }, []);

  if (status === "cancelada" || status === "finalizada") {
    return <p className="rounded-xl border border-[#E7E1DC] bg-white px-4 py-3 text-center text-sm text-[#667085]">Comanda bloqueada para edição.</p>;
  }

  function addService() {
    setError(null);
    if (!servicePublicId) { setError("Selecione um serviço."); return; }
    startTransition(async () => {
      const response = await fetch(`/api/mobile/comandas/${comandaId}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ servicePublicId: Number(servicePublicId) }),
      });
      if (!response.ok) { setError("Não foi possível adicionar serviço."); return; }
      setServicePublicId("");
      router.refresh();
    });
  }

  return (
    <section className="space-y-3 rounded-2xl border border-[#E7E1DC] bg-white p-4">
      <p className="text-sm font-semibold text-[#1F2937]">Adicionar serviço</p>
      <select
        value={servicePublicId}
        onChange={(event) => setServicePublicId(event.target.value)}
        className="min-h-11 w-full rounded-xl border border-[#E7E1DC] bg-white px-3 text-sm text-[#1F2937]"
      >
        <option value="">Selecione um serviço</option>
        {services.map((service) => (
          <option key={service.publicId} value={service.publicId}>{service.name} - {formatCurrency(service.price)}</option>
        ))}
      </select>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <button type="button" onClick={addService} disabled={isPending} className="flex h-12 w-full items-center justify-center rounded-xl bg-[#6F2D5C] text-sm font-semibold text-white disabled:opacity-60">
        {isPending ? "Adicionando..." : "Adicionar serviço"}
      </button>
    </section>
  );
}
```

Se `/api/services?active=true` nao existir, criar `app/api/mobile/services/route.ts` ou ajustar para endpoint existente seguindo padrao de `features/services`.

- [ ] **Step 4: Remover fechamento mobile**

Garantir que nenhum texto/botao `Fechar comanda`, `Finalizar`, `finalizada` como acao apareca em `app/mobile/(app)/comandas`.

Run:

```bash
rg -n "Fechar comanda|finalizada|Finalizar" app/mobile/'(app)'/comandas
```

Expected: ocorrencias apenas em labels/status de leitura, nunca em botao ou chamada PATCH.

- [ ] **Step 5: Commit**

```bash
git add app/mobile/(app)/comandas app/api/mobile/services/route.ts
git commit -m "feat: update mobile command screens"
```

---

### Task 5: Ganhos Mobile com Periodo, Previsao e Vale

**Files:**
- Modify: `app/api/mobile/ganhos/route.ts`
- Create: `app/api/mobile/vales/route.ts`
- Modify: `app/mobile/(app)/ganhos/page.tsx`
- Create: `app/mobile/(app)/ganhos/_components/period-filter.tsx`
- Create: `app/mobile/(app)/ganhos/_components/request-vale-dialog.tsx`

- [ ] **Step 1: Atualizar API de ganhos**

Em `app/api/mobile/ganhos/route.ts`:

- Usar `getRequiredMobileEmployeeSession`.
- Usar `parseMobileGanhosQuery` e `getMobilePeriodRange`.
- Buscar comissoes por `employee_commissions.employee_id = session.employeeId`.
- Buscar previsao em `appointments` com:

```ts
.eq("salon_id", session.salonId)
.eq("employee_id", session.employeeId)
.eq("status", "Confirmado")
.gte("start_time", new Date().toISOString())
.gte("start_time", from.toISOString())
.lt("start_time", to.toISOString())
```

- Select da previsao:

```ts
.select(`
  start_time,
  services!service_id ( name, price, commission_rate )
`)
```

- Mapear cada agenda futura para:

```ts
{
  estimatedAmount: Math.round((service.price * Number(service.commission_rate ?? 0)) / 100),
  start_time: row.start_time,
  serviceName: service.name ?? "Serviço",
}
```

- Retornar JSON:

```ts
return NextResponse.json({
  period: query.period,
  range: { from: from.toISOString(), to: to.toISOString() },
  total: summary.realizedTotal,
  realizedTotal: summary.realizedTotal,
  estimatedFutureTotal: summary.estimatedFutureTotal,
  forecastTotal: summary.forecastTotal,
  attendances: summary.attendances,
  ticketMedio: summary.ticketMedio,
  topServico: summary.topServico,
  byDay: summary.byDay,
});
```

- [ ] **Step 2: Criar API mobile de solicitacao de vale**

Criar `app/api/mobile/vales/route.ts`:

```ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getRequiredMobileEmployeeSession } from "@/features/mobile/server/session";
import { createServiceRoleClient } from "@/lib/supabase/server";

const RequestValeSchema = z.object({
  amount: z.coerce.number().int().positive(),
  notes: z.string().trim().max(500).optional(),
});

export async function POST(request: NextRequest) {
  const auth = await getRequiredMobileEmployeeSession();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = RequestValeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "validation_error" }, { status: 400 });

  const admin = createServiceRoleClient();
  const { data, error } = await admin
    .from("employee_advances")
    .insert({
      salon_id: auth.session.salonId,
      employee_id: auth.session.employeeId,
      requested_by_employee_id: auth.session.employeeId,
      amount: parsed.data.amount,
      status: "pending",
      reason: "Solicitação pelo app mobile",
      description: parsed.data.notes ?? null,
      requested_by: auth.session.userId,
      requested_at: new Date().toISOString(),
    })
    .select("id, public_id")
    .single<{ id: string; public_id: number }>();

  if (error || !data) return NextResponse.json({ error: "internal_error" }, { status: 500 });
  return NextResponse.json({ id: data.id, publicId: data.public_id }, { status: 201 });
}
```

- [ ] **Step 3: Criar filtro de periodo**

Criar `app/mobile/(app)/ganhos/_components/period-filter.tsx` com links Hoje/Semana/Mes e form GET para personalizado. Inputs devem ter `min-h-11`, labels visiveis, sem overflow em 320px.

- [ ] **Step 4: Criar dialog de vale**

Criar `app/mobile/(app)/ganhos/_components/request-vale-dialog.tsx` com:

- Botao `Solicitar vale` h-12.
- Input valor em reais; converter para centavos antes do POST.
- Textarea observacao opcional.
- Sucesso: `Solicitação enviada` e limpar form.
- Erro: manter dados digitados.

- [ ] **Step 5: Atualizar pagina ganhos**

Em `app/mobile/(app)/ganhos/page.tsx`:

- Aceitar `period`, `start`, `end`.
- Consumir helper/API com os mesmos calculos.
- Mostrar cards:
  - `Ganhos realizados` = `realizedTotal`.
  - `Previsão no período` = `forecastTotal`.
  - `Agenda futura` = `estimatedFutureTotal`.
- Adicionar `<RequestValeDialog />` abaixo do card principal.

- [ ] **Step 6: Testar helpers e lint**

Run:

```bash
npx tsx features/mobile/server/earnings.test.ts
npm run lint
```

Expected: helper ok e lint sem erros novos.

- [ ] **Step 7: Commit**

```bash
git add app/api/mobile/ganhos/route.ts app/api/mobile/vales/route.ts app/mobile/(app)/ganhos features/mobile/server/earnings.ts features/mobile/server/earnings.test.ts
git commit -m "feat: add mobile earnings forecast"
```

---

### Task 6: Vales no App Principal com Aprovacao/Rejeicao

**Files:**
- Modify: `features/vales/types.ts`
- Modify: `app/api/vales/route.ts`
- Create: `app/api/vales/[id]/review/route.ts`
- Modify: `app/api/vales/kpis/route.ts`
- Create: `features/vales/hooks/use-review-vale.ts`
- Modify: `features/vales/components/historico-vales-table.tsx`
- Create: `features/vales/components/review-vale-dialog.tsx`

- [ ] **Step 1: Atualizar tipos de vales**

Em `features/vales/types.ts`:

```ts
export type ValeStatus = "pending" | "approved" | "rejected" | "quitado";

export function valeDisplayStatus(status: string): ValeStatus {
  if (status === "pending" || status === "approved" || status === "rejected" || status === "quitado") return status;
  return "approved";
}

export interface ReviewValePayload {
  valeId: string;
  action: "approve" | "reject";
  rejectionReason?: string;
}
```

- [ ] **Step 2: Atualizar GET de vales**

Em `app/api/vales/route.ts`, incluir campos:

```ts
.select("id, public_id, employee_id, amount, status, reason, description, due_date, settlement_type, settled_at, requested_at, requested_by_employee_id, reviewed_by_user_id, reviewed_at, rejection_reason")
```

Mapear no retorno `notes`, `reviewedAt`, `rejectionReason`.

- [ ] **Step 3: Criar endpoint de review**

Criar `app/api/vales/[id]/review/route.ts`:

```ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = ["admin", "receptionist"] as const;
const ReviewSchema = z.object({
  action: z.enum(["approve", "reject"]),
  rejectionReason: z.string().trim().max(500).optional(),
});

async function getAuth() {
  const supabase = await createServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { unauthorized: true as const };
  const admin = createServiceRoleClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role, salon_id, user_id")
    .eq("user_id", user.id)
    .maybeSingle<{ role: string; salon_id: string; user_id: string }>();
  if (!profile) return { unauthorized: true as const };
  if (!(ALLOWED_ROLES as readonly string[]).includes(profile.role)) return { forbidden: true as const, profile };
  return { unauthorized: false as const, forbidden: false as const, profile };
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getAuth();
  if (auth.unauthorized) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (auth.forbidden) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const parsed = ReviewSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "validation_error" }, { status: 400 });
  if (parsed.data.action === "reject" && !parsed.data.rejectionReason) {
    return NextResponse.json({ error: "rejection_reason_required" }, { status: 400 });
  }

  const { id } = await params;
  const admin = createServiceRoleClient();
  const status = parsed.data.action === "approve" ? "approved" : "rejected";
  const { data, error } = await admin
    .from("employee_advances")
    .update({
      status,
      approved_by: status === "approved" ? auth.profile.user_id : null,
      approved_at: status === "approved" ? new Date().toISOString() : null,
      reviewed_by_user_id: auth.profile.user_id,
      reviewed_at: new Date().toISOString(),
      rejection_reason: status === "rejected" ? parsed.data.rejectionReason : null,
    })
    .eq("id", id)
    .eq("salon_id", auth.profile.salon_id)
    .eq("status", "pending")
    .select("id, status")
    .maybeSingle<{ id: string; status: string }>();

  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });
  if (!data) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(data);
}
```

- [ ] **Step 4: Ajustar KPIs**

Em `app/api/vales/kpis/route.ts`:

- `ativosTotal` soma apenas `status = 'approved'`.
- Novo campo `pendentesTotal` soma `status = 'pending'`.
- `totalConcedido` soma `approved` + `quitado`, nao `pending`/`rejected`.

- [ ] **Step 5: Criar hook de review**

Criar `features/vales/hooks/use-review-vale.ts` com mutation PATCH `/api/vales/${valeId}/review`, invalidando `vales` e `vales-kpis`.

- [ ] **Step 6: Atualizar tabela/cards**

Em `features/vales/components/historico-vales-table.tsx`:

- Badge:
  - pending = amarelo `Pendente`.
  - approved = azul/verde `Aprovado`.
  - rejected = vermelho `Reprovado`.
  - quitado = verde `Quitado`.
- Mostrar botoes Aprovar/Reprovar apenas para pending.
- Manter cards mobile em `md:hidden`; nao criar tabela no mobile.

- [ ] **Step 7: Validar lint e commit**

```bash
npm run lint
git add app/api/vales features/vales
git commit -m "feat: add vale approval flow"
```

---

### Task 7: Perfil Mobile com Nome, Telefone, Senha e Foto

**Files:**
- Modify: `lib/mobile/auth.ts`
- Create: `app/api/mobile/perfil/route.ts`
- Create: `app/api/mobile/perfil/password/route.ts`
- Create: `app/api/mobile/perfil/photo/route.ts`
- Modify: `app/mobile/(app)/perfil/page.tsx`
- Create: `app/mobile/(app)/perfil/_components/profile-form.tsx`
- Create: `app/mobile/(app)/perfil/_components/profile-photo-form.tsx`

- [ ] **Step 1: Incluir avatar na sessao mobile**

Em `lib/mobile/auth.ts`:

- Tipo `MobileSession.employee` ganha `avatarUrl: string | null`.
- Select de employees vira `id, public_id, name, email, phone, avatar_url`.
- Mapear `avatarUrl: employee.avatar_url`.

- [ ] **Step 2: Criar PATCH perfil**

Criar `app/api/mobile/perfil/route.ts` usando `getRequiredMobileEmployeeSession` e `validateProfileUpdate`:

```ts
const { name, phone } = validateProfileUpdate(body);
await admin.from("employees").update({ name, phone }).eq("id", session.employeeId).eq("salon_id", session.salonId);
await admin.from("profiles").update({ name, phone }).eq("user_id", session.userId).eq("salon_id", session.salonId);
return NextResponse.json({ name, phone });
```

- [ ] **Step 3: Criar POST senha**

Criar `app/api/mobile/perfil/password/route.ts`:

- Schema `{ password: string.min(8) }`.
- Usar `createServerClient()` e `supabase.auth.updateUser({ password })`.
- Validar sessao antes.
- Retornar `{ success: true }`.

- [ ] **Step 4: Criar POST foto**

Criar `app/api/mobile/perfil/photo/route.ts`:

- Ler `formData.get("photo")`.
- Validar `File` com `validateProfilePhoto`.
- Gerar path com `buildAvatarPath` + `extensionFromMime`.
- `admin.storage.from("profile-photos").upload(path, file, { upsert: true, contentType: file.type })`.
- Obter public URL com `getPublicUrl(path)`.
- Atualizar `employees.avatar_url`.
- Retornar `{ avatarUrl }`.

- [ ] **Step 5: Criar componentes client**

`profile-form.tsx`:

- Inputs nome/telefone com `min-h-11`.
- Secao senha com input password e confirmacao local.
- Botao salvar perfil e botao trocar senha separados.
- Usar fetch PATCH/POST e `router.refresh()`.

`profile-photo-form.tsx`:

- Input file `accept="image/png,image/jpeg,image/webp"`.
- Preview via `URL.createObjectURL`.
- Botao `Enviar foto` h-12.
- Erros claros para tipo/tamanho.

- [ ] **Step 6: Atualizar pagina perfil**

Em `app/mobile/(app)/perfil/page.tsx`:

- Avatar usa `<img>` quando `employee.avatarUrl` existe; senao iniciais.
- Renderizar `ProfilePhotoForm` e `ProfileForm`.
- Manter logout no fim.

- [ ] **Step 7: Testar helpers/lint**

```bash
npx tsx features/mobile/server/profile.test.ts
npm run lint
```

Expected: helper ok e lint sem erros novos.

- [ ] **Step 8: Commit**

```bash
git add lib/mobile/auth.ts app/api/mobile/perfil app/mobile/(app)/perfil features/mobile/server/profile.ts features/mobile/server/profile.test.ts
git commit -m "feat: add mobile profile editing"
```

---

### Task 8: Responsividade e Integracao Final

**Files:**
- Review/modify as needed:
  - `app/mobile/(app)/comandas/page.tsx`
  - `app/mobile/(app)/comandas/[id]/page.tsx`
  - `app/mobile/(app)/ganhos/page.tsx`
  - `app/mobile/(app)/perfil/page.tsx`
  - `features/vales/components/historico-vales-table.tsx`

- [ ] **Step 1: Checklist responsivo manual por codigo**

Validar em todos os componentes alterados:

- 320px: `px-4`, `space-y`, `grid-cols-1`, cards no lugar de tabelas.
- 768px: `md:grid-cols-2` onde houver cards suficientes.
- 1024px+: shell mobile sem overflow; app principal com tabelas/cards existentes.
- Touch targets: botoes/links principais `h-11`, `h-12`, `min-h-[44px]` ou `size-11`.
- Inputs/selects: `min-h-11`.
- Nenhum `w-screen` dentro de container com padding.
- Tabelas desktop escondidas com `hidden md:block`; cards mobile com `md:hidden`.

- [ ] **Step 2: Busca por overflow e botoes pequenos**

Run:

```bash
rg -n "w-screen|h-9|size-8|p-1" app/mobile features/vales/components/historico-vales-table.tsx features/comandas/components/comanda-detail-dialog.tsx
```

Expected: toda ocorrencia revisada; se for botao tocavel, ajustar para >=44px.

- [ ] **Step 3: Rodar verificacoes finais**

```bash
npx tsx features/mobile/server/earnings.test.ts
npx tsx features/mobile/server/profile.test.ts
npm run lint
npm run build
```

Expected:

```text
earnings helpers ok
profile helpers ok
lint sem erros
build concluido
```

- [ ] **Step 4: Conferir diffs e status**

```bash
git diff --check
git status --short
```

Expected: sem whitespace errors. Status pode manter arquivos sujos pre-existentes, mas commits da feature devem conter apenas arquivos planejados.

- [ ] **Step 5: Commit final se houver ajustes de responsividade**

```bash
git add app/mobile features/vales/components/historico-vales-table.tsx features/comandas/components/comanda-detail-dialog.tsx
git commit -m "fix: polish mobile responsiveness"
```

---

## Acceptance Checklist

- [ ] Mobile lista todas as comandas do salao, exceto canceladas.
- [ ] Mobile nao mostra nem consegue chamar fechamento de comanda.
- [ ] Mobile adiciona servico ativo com executor igual ao usuario logado.
- [ ] Desktop exige executor ao adicionar servico.
- [ ] Fechamento gera `employee_commissions.employee_id` pelo executor do item.
- [ ] Ganhos mostra Hoje/Semana/Mes/Personalizado.
- [ ] Ganhos mostra realizado, previsao total e agenda futura estimada.
- [ ] Solicitacao de vale cria `pending` para a propria funcionaria.
- [ ] App principal lista pendentes e permite aprovar/reprovar.
- [ ] Perfil edita nome, telefone, senha e foto.
- [ ] Validado contra `RESPONSIVIDADE.md`: 320px, 768px, 1024px+, touch >=44px, sem overflow, cards no mobile.
- [ ] `npm run lint` passa.
- [ ] `npm run build` passa.

## Self-Review

- Spec coverage: todas as secoes da spec estao cobertas nas Tasks 1-8.
- Placeholder scan: sem marcadores de conteudo pendente; cada tarefa tem arquivos, comandos e comportamento esperado.
- Type consistency: `executor_employee_id`, `avatar_url`, `pending/approved/rejected/quitado`, `today/week/month/custom` usados consistentemente.
- Risco mantido: itens legados usam fallback `employee_id`; backfill inicial copia `employee_id` para `executor_employee_id` quando possivel.
