# Admin — Planos & Criação de Empresas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dividir o painel admin em abas Empresas | Planos, adicionar formulário de criação de empresa (salon + auth user + role=admin) com plano seed fixo (Basic/Pro/Enterprise).

**Architecture:** Tabs como Links no layout com active state via `usePathname`. Rotas `app/admin/empresas` e `app/admin/planos` como server components. Server actions para criar empresa e atribuir plano. Nenhuma mudança em `getEnabledModules` — ao criar empresa com plano, seeda `salon_modules` com módulos fora do plano desabilitados.

**Tech Stack:** Next.js App Router, Supabase (SSR + service_role), Zod v4, node:assert (testes), Tailwind CSS.

---

## Mapa de Arquivos

### Criar
- `supabase/migrations/20260527200000_admin_plans.sql` — tabelas plans, plan_modules; coluna salons.plan_id
- `supabase/tests/admin_plans.sql` — testes SQL da migration
- `features/admin/server/list-plans.ts` — query plans + plan_modules + count de empresas
- `features/admin/schemas/create-salon.schema.ts` — validação do form nova empresa
- `features/admin/schemas/update-salon-plan.schema.ts` — validação da ação de trocar plano
- `features/admin/actions/create-salon.ts` — server action: cria auth user + salon + profile + seed salon_modules
- `features/admin/actions/create-salon.test.ts` — type + schema tests
- `features/admin/actions/update-salon-plan.ts` — server action: atualiza salons.plan_id
- `features/admin/actions/update-salon-plan.test.ts` — type + schema tests
- `features/admin/components/admin-tabs.tsx` — Client Component com tabs Empresas|Planos
- `features/admin/components/plan-select.tsx` — Client Component select inline de plano
- `features/admin/components/plan-table.tsx` — tabela read-only de planos
- `app/admin/empresas/page.tsx` — lista de empresas (conteúdo movido de app/admin/page.tsx)
- `app/admin/empresas/nova/page.tsx` — formulário de criação (Client Component + useActionState)
- `app/admin/planos/page.tsx` — listagem de planos

### Modificar
- `app/admin/page.tsx` — virar redirect para /admin/empresas
- `app/admin/layout.tsx` — adicionar `<AdminTabs />`
- `features/admin/types.ts` — adicionar AdminPlanRow; atualizar AdminSalonRow (plan_name), SalonDetail (plan_id)
- `features/admin/server/list-salons.ts` — join com plans para trazer plan_name
- `features/admin/server/get-salon-detail.ts` — incluir plan_id no retorno
- `features/admin/components/salon-table.tsx` — coluna "Plano" + botão "Nova empresa" no header
- `app/admin/empresas/[id]/page.tsx` — adicionar PlanSelect no header

---

## Task 1: Migration — plans, plan_modules, salons.plan_id

**Files:**
- Create: `supabase/migrations/20260527200000_admin_plans.sql`
- Create: `supabase/tests/admin_plans.sql`

- [ ] **Step 1: Criar o arquivo de migração**

```sql
-- supabase/migrations/20260527200000_admin_plans.sql

-- 1. plans
create table if not exists public.plans (
  id         text primary key,
  name       text not null,
  sort_order integer not null default 0
);

alter table public.plans enable row level security;

create policy "plans: read authenticated"
  on public.plans for select to authenticated using (true);

create policy "plans: write platform admin"
  on public.plans for all to authenticated
  using  (public.is_current_user_platform_admin())
  with check (public.is_current_user_platform_admin());

-- 2. plan_modules
create table if not exists public.plan_modules (
  plan_id    text not null references public.plans(id) on delete cascade,
  module_key text not null references public.modules(key) on delete cascade,
  primary key (plan_id, module_key)
);

alter table public.plan_modules enable row level security;

create policy "plan_modules: read authenticated"
  on public.plan_modules for select to authenticated using (true);

create policy "plan_modules: write platform admin"
  on public.plan_modules for all to authenticated
  using  (public.is_current_user_platform_admin())
  with check (public.is_current_user_platform_admin());

-- 3. salons.plan_id
alter table public.salons
  add column if not exists plan_id text references public.plans(id);

-- 4. seed plans
insert into public.plans (id, name, sort_order) values
  ('basic',      'Básico',     1),
  ('pro',        'Pro',        2),
  ('enterprise', 'Enterprise', 3)
on conflict (id) do update set
  name       = excluded.name,
  sort_order = excluded.sort_order;

-- 5. seed plan_modules
-- basic: somente módulos core (agenda, comandas, caixa, clientes, servicos, funcionarios)
insert into public.plan_modules (plan_id, module_key)
select 'basic', key from public.modules where is_core = true
on conflict do nothing;

-- pro: core + pagamentos, despesas, fluxo-caixa, vendas
insert into public.plan_modules (plan_id, module_key)
select 'pro', key from public.modules where is_core = true
on conflict do nothing;

insert into public.plan_modules (plan_id, module_key) values
  ('pro', 'pagamentos'),
  ('pro', 'despesas'),
  ('pro', 'fluxo-caixa'),
  ('pro', 'vendas')
on conflict do nothing;

-- enterprise: todos
insert into public.plan_modules (plan_id, module_key)
select 'enterprise', key from public.modules
on conflict do nothing;
```

- [ ] **Step 2: Criar o arquivo de testes SQL**

```sql
-- supabase/tests/admin_plans.sql
begin;

-- plans seed
select is(count(*)::int, 3, 'plans seed: 3 planos') from public.plans;

-- plan_modules: basic só tem core
select is(
  (select count(*)::int from public.plan_modules pm
   join public.modules m on m.key = pm.module_key
   where pm.plan_id = 'basic' and not m.is_core),
  0,
  'basic: nenhum módulo não-core'
);

-- enterprise tem todos os módulos
select is(
  (select count(*)::int from public.plan_modules where plan_id = 'enterprise'),
  (select count(*)::int from public.modules),
  'enterprise: todos os módulos'
);

-- salons.plan_id existe e é nullable
select col_is_nullable('public', 'salons', 'plan_id', 'salons.plan_id é nullable');

rollback;
```

- [ ] **Step 3: Aplicar a migration localmente**

```bash
npx supabase db push
```

Esperado: migration aplicada sem erros.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260527200000_admin_plans.sql supabase/tests/admin_plans.sql
git commit -m "feat(admin): migration plans, plan_modules, salons.plan_id"
```

---

## Task 2: Types

**Files:**
- Modify: `features/admin/types.ts`

- [ ] **Step 1: Atualizar types.ts**

Substituir o conteúdo do arquivo por:

```typescript
export type AdminSalonRow = {
  id: string;
  name: string;
  created_at: string;
  user_count: number;
  modules_enabled: number;
  modules_total: number;
  plan_name: string | null;
};

export type AdminModuleRow = {
  key: string;
  label: string;
  description: string | null;
  is_core: boolean;
  sort_order: number;
};

export type AdminSalonModuleRow = {
  module_key: string;
  enabled: boolean;
  updated_at: string;
};

export type AdminPlanRow = {
  id: string;
  name: string;
  sort_order: number;
  module_keys: string[];
  salon_count: number;
};

export type AdminActionResult<E extends string = string> =
  | { success: true }
  | { success: false; error: E };
```

- [ ] **Step 2: Commit**

```bash
git add features/admin/types.ts
git commit -m "feat(admin): adicionar AdminPlanRow, plan_name em AdminSalonRow"
```

---

## Task 3: Server helpers

**Files:**
- Create: `features/admin/server/list-plans.ts`
- Modify: `features/admin/server/list-salons.ts`
- Modify: `features/admin/server/get-salon-detail.ts`

- [ ] **Step 1: Criar list-plans.ts**

```typescript
// features/admin/server/list-plans.ts
import { createServerClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import type { AdminPlanRow } from "../types";

type PlanRow = {
  id: string;
  name: string;
  sort_order: number;
  plan_modules: { module_key: string }[];
  salons: { count: number }[];
};

export async function listPlansForAdmin(): Promise<AdminPlanRow[]> {
  if (!(await isPlatformAdmin())) return [];

  const supabase = await createServerClient();
  const { data } = await supabase
    .from("plans")
    .select("id, name, sort_order, plan_modules(module_key), salons(count)")
    .order("sort_order", { ascending: true })
    .returns<PlanRow[]>();

  return (data ?? []).map<AdminPlanRow>((p) => ({
    id: p.id,
    name: p.name,
    sort_order: p.sort_order,
    module_keys: p.plan_modules.map((m) => m.module_key),
    salon_count: p.salons[0]?.count ?? 0,
  }));
}
```

- [ ] **Step 2: Atualizar list-salons.ts**

```typescript
// features/admin/server/list-salons.ts
import { createServerClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import type { AdminSalonRow } from "../types";

type SalonAggregate = {
  id: string;
  name: string;
  created_at: string;
  plan_id: string | null;
  plans: { name: string } | null;
  profiles: { count: number }[];
  salon_modules: { enabled: boolean; module_key: string }[];
};

export async function listSalonsForAdmin(): Promise<AdminSalonRow[]> {
  if (!(await isPlatformAdmin())) return [];

  const supabase = await createServerClient();

  const [{ data: salons }, { data: modules }] = await Promise.all([
    supabase
      .from("salons")
      .select("id, name, created_at, plan_id, plans(name), profiles(count), salon_modules(enabled, module_key)")
      .order("name", { ascending: true })
      .returns<SalonAggregate[]>(),
    supabase
      .from("modules")
      .select("key, is_core")
      .returns<{ key: string; is_core: boolean }[]>(),
  ]);

  const allModules = modules ?? [];
  const totalModules = allModules.length;
  const coreKeys = new Set(allModules.filter((m) => m.is_core).map((m) => m.key));

  return (salons ?? []).map<AdminSalonRow>((s) => {
    const overrides = new Map(s.salon_modules.map((r) => [r.module_key, r.enabled]));
    let enabledCount = 0;
    for (const mod of allModules) {
      if (coreKeys.has(mod.key)) { enabledCount += 1; continue; }
      const o = overrides.get(mod.key);
      if (o === undefined || o === true) enabledCount += 1;
    }
    return {
      id: s.id,
      name: s.name,
      created_at: s.created_at,
      user_count: s.profiles[0]?.count ?? 0,
      modules_enabled: enabledCount,
      modules_total: totalModules,
      plan_name: s.plans?.name ?? null,
    };
  });
}
```

- [ ] **Step 3: Atualizar get-salon-detail.ts**

Adicionar `plan_id` ao tipo `SalonDetail` e ao retorno:

```typescript
// features/admin/server/get-salon-detail.ts
import { createServerClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import type { AdminSalonModuleRow } from "../types";

export type SalonDetail = {
  id: string;
  name: string;
  created_at: string;
  user_count: number;
  plan_id: string | null;
  overrides: AdminSalonModuleRow[];
};

export async function getSalonDetailForAdmin(id: string): Promise<SalonDetail | null> {
  if (!(await isPlatformAdmin())) return null;

  const supabase = await createServerClient();
  const { data } = await supabase
    .from("salons")
    .select("id, name, created_at, plan_id, profiles(count), salon_modules(module_key, enabled, updated_at)")
    .eq("id", id)
    .maybeSingle<{
      id: string;
      name: string;
      created_at: string;
      plan_id: string | null;
      profiles: { count: number }[];
      salon_modules: AdminSalonModuleRow[];
    }>();

  if (!data) return null;

  return {
    id: data.id,
    name: data.name,
    created_at: data.created_at,
    user_count: data.profiles[0]?.count ?? 0,
    plan_id: data.plan_id,
    overrides: data.salon_modules,
  };
}
```

- [ ] **Step 4: Verificar que o TypeScript compila**

```bash
npx tsc --noEmit
```

Esperado: 0 erros.

- [ ] **Step 5: Commit**

```bash
git add features/admin/server/list-plans.ts features/admin/server/list-salons.ts features/admin/server/get-salon-detail.ts
git commit -m "feat(admin): list-plans, plan_name em list-salons, plan_id em get-salon-detail"
```

---

## Task 4: Schemas de validação

**Files:**
- Create: `features/admin/schemas/create-salon.schema.ts`
- Create: `features/admin/schemas/update-salon-plan.schema.ts`

- [ ] **Step 1: Criar create-salon.schema.ts**

```typescript
// features/admin/schemas/create-salon.schema.ts
import { z } from "zod";

export const CreateSalonSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres").max(100),
  email: z.string().email("E-mail inválido"),
  plan_id: z.enum(["basic", "pro", "enterprise"]).nullable(),
});

export type CreateSalonInput = z.infer<typeof CreateSalonSchema>;
```

- [ ] **Step 2: Criar update-salon-plan.schema.ts**

```typescript
// features/admin/schemas/update-salon-plan.schema.ts
import { z } from "zod";

export const UpdateSalonPlanSchema = z.object({
  salonId: z.string().uuid(),
  plan_id: z.enum(["basic", "pro", "enterprise"]).nullable(),
});

export type UpdateSalonPlanInput = z.infer<typeof UpdateSalonPlanSchema>;
```

- [ ] **Step 3: Commit**

```bash
git add features/admin/schemas/create-salon.schema.ts features/admin/schemas/update-salon-plan.schema.ts
git commit -m "feat(admin): schemas CreateSalon e UpdateSalonPlan"
```

---

## Task 5: Server actions

**Files:**
- Create: `features/admin/actions/create-salon.ts`
- Create: `features/admin/actions/create-salon.test.ts`
- Create: `features/admin/actions/update-salon-plan.ts`
- Create: `features/admin/actions/update-salon-plan.test.ts`

- [ ] **Step 1: Escrever testes antes do código**

```typescript
// features/admin/actions/create-salon.test.ts
import assert from "node:assert/strict";
import { createSalonWithAdmin } from "./create-salon";

assert.equal(typeof createSalonWithAdmin, "function");
```

```typescript
// features/admin/actions/update-salon-plan.test.ts
import assert from "node:assert/strict";
import { updateSalonPlan } from "./update-salon-plan";

assert.equal(typeof updateSalonPlan, "function");
```

- [ ] **Step 2: Rodar testes para verificar que falham (módulos não existem)**

```bash
node --import tsx features/admin/actions/create-salon.test.ts
```

Esperado: erro `Cannot find module './create-salon'`.

- [ ] **Step 3: Criar create-salon.ts**

```typescript
// features/admin/actions/create-salon.ts
"use server";

import { randomBytes } from "crypto";
import { createServerClient, createServiceRoleClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import { CreateSalonSchema } from "../schemas/create-salon.schema";

export type CreateSalonState =
  | { success: true; tempPassword: string; salonName: string }
  | { success: false; error: string }
  | null;

function generateTempPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$";
  const bytes = randomBytes(16);
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export async function createSalonWithAdmin(
  _prev: CreateSalonState,
  formData: FormData,
): Promise<CreateSalonState> {
  if (!(await isPlatformAdmin())) {
    return { success: false, error: "Sem permissão." };
  }

  const parsed = CreateSalonSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    plan_id: formData.get("plan_id") || null,
  });

  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? "Dados inválidos.";
    return { success: false, error: msg };
  }

  const { name, email, plan_id } = parsed.data;
  const tempPassword = generateTempPassword();
  const serviceClient = createServiceRoleClient();

  // 1. Criar usuário no Auth
  const { data: authData, error: authError } = await serviceClient.auth.admin.createUser({
    email,
    password: tempPassword,
    email_confirm: true,
  });

  if (authError) {
    if (authError.message.includes("already been registered")) {
      return { success: false, error: "E-mail já cadastrado no sistema." };
    }
    return { success: false, error: "Erro ao criar usuário. Tente novamente." };
  }

  const userId = authData.user.id;
  const supabase = await createServerClient();

  // 2. Criar salon
  const { data: salon, error: salonError } = await supabase
    .from("salons")
    .insert({ name, plan_id })
    .select("id")
    .single<{ id: string }>();

  if (salonError || !salon) {
    await serviceClient.auth.admin.deleteUser(userId);
    return { success: false, error: "Erro ao criar empresa. Tente novamente." };
  }

  // 3. Criar profile
  const { error: profileError } = await supabase
    .from("profiles")
    .insert({ user_id: userId, salon_id: salon.id, role: "admin" });

  if (profileError) {
    await serviceClient.auth.admin.deleteUser(userId);
    await supabase.from("salons").delete().eq("id", salon.id);
    return { success: false, error: "Erro ao criar perfil. Tente novamente." };
  }

  // 4. Seed salon_modules: desabilitar módulos fora do plano
  if (plan_id) {
    const { data: planModules } = await supabase
      .from("plan_modules")
      .select("module_key")
      .eq("plan_id", plan_id)
      .returns<{ module_key: string }[]>();

    const { data: allModules } = await supabase
      .from("modules")
      .select("key, is_core")
      .returns<{ key: string; is_core: boolean }[]>();

    const planKeys = new Set((planModules ?? []).map((m) => m.module_key));
    const modulesToDisable = (allModules ?? []).filter(
      (m) => !m.is_core && !planKeys.has(m.key),
    );

    if (modulesToDisable.length > 0) {
      await supabase.from("salon_modules").insert(
        modulesToDisable.map((m) => ({
          salon_id: salon.id,
          module_key: m.key,
          enabled: false,
        })),
      );
    }
  }

  return { success: true, tempPassword, salonName: name };
}
```

- [ ] **Step 4: Criar update-salon-plan.ts**

```typescript
// features/admin/actions/update-salon-plan.ts
"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import { UpdateSalonPlanSchema, type UpdateSalonPlanInput } from "../schemas/update-salon-plan.schema";
import type { AdminActionResult } from "../types";

export type UpdateSalonPlanError = "VALIDATION_ERROR" | "UNAUTHORIZED" | "DB_ERROR";

export async function updateSalonPlan(
  input: UpdateSalonPlanInput,
): Promise<AdminActionResult<UpdateSalonPlanError>> {
  const parsed = UpdateSalonPlanSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "VALIDATION_ERROR" };

  if (!(await isPlatformAdmin())) return { success: false, error: "UNAUTHORIZED" };

  const supabase = await createServerClient();
  const { error } = await supabase
    .from("salons")
    .update({ plan_id: parsed.data.plan_id })
    .eq("id", parsed.data.salonId);

  if (error) return { success: false, error: "DB_ERROR" };

  revalidatePath(`/admin/empresas/${parsed.data.salonId}`);
  revalidatePath("/admin/empresas");
  return { success: true };
}
```

- [ ] **Step 5: Rodar testes**

```bash
node --import tsx features/admin/actions/create-salon.test.ts && node --import tsx features/admin/actions/update-salon-plan.test.ts
```

Esperado: ambos passam sem output (assert silencioso).

- [ ] **Step 6: Verificar TypeScript**

```bash
npx tsc --noEmit
```

Esperado: 0 erros.

- [ ] **Step 7: Commit**

```bash
git add features/admin/actions/create-salon.ts features/admin/actions/create-salon.test.ts features/admin/actions/update-salon-plan.ts features/admin/actions/update-salon-plan.test.ts
git commit -m "feat(admin): actions createSalonWithAdmin e updateSalonPlan"
```

---

## Task 6: AdminTabs + layout

**Files:**
- Create: `features/admin/components/admin-tabs.tsx`
- Modify: `app/admin/layout.tsx`

- [ ] **Step 1: Criar admin-tabs.tsx**

```tsx
// features/admin/components/admin-tabs.tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { label: "Empresas", href: "/admin/empresas" },
  { label: "Planos",   href: "/admin/planos" },
] as const;

export function AdminTabs() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 border-b border-black/10 px-6">
      {TABS.map((tab) => {
        const active = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={[
              "px-4 py-3 text-sm font-medium transition-colors",
              active
                ? "border-b-2 border-[#6F2D5C] text-[#6F2D5C]"
                : "text-black/60 hover:text-black",
            ].join(" ")}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
```

- [ ] **Step 2: Atualizar app/admin/layout.tsx**

```tsx
// app/admin/layout.tsx
import { notFound } from "next/navigation";
import Link from "next/link";

import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import { AdminTabs } from "@/features/admin/components/admin-tabs";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await isPlatformAdmin())) {
    notFound();
  }

  return (
    <div className="min-h-dvh bg-[var(--lumy-cream,#FAF7F5)]">
      <header className="border-b border-black/5 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/admin/empresas" className="font-semibold text-[#6F2D5C]">
            Lumy · Admin da Plataforma
          </Link>
          <Link href="/dashboard" className="text-sm text-black/60 hover:text-black">
            Sair do admin
          </Link>
        </div>
        <div className="mx-auto max-w-6xl">
          <AdminTabs />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
```

- [ ] **Step 3: Verificar TypeScript**

```bash
npx tsc --noEmit
```

Esperado: 0 erros.

- [ ] **Step 4: Commit**

```bash
git add features/admin/components/admin-tabs.tsx app/admin/layout.tsx
git commit -m "feat(admin): tabs Empresas|Planos no layout"
```

---

## Task 7: Rotas — redirect + mover página empresas

**Files:**
- Modify: `app/admin/page.tsx`
- Create: `app/admin/empresas/page.tsx`
- Modify: `features/admin/components/salon-table.tsx`

- [ ] **Step 1: Transformar app/admin/page.tsx em redirect**

```tsx
// app/admin/page.tsx
import { redirect } from "next/navigation";

export default function AdminHomePage() {
  redirect("/admin/empresas");
}
```

- [ ] **Step 2: Criar app/admin/empresas/page.tsx**

```tsx
// app/admin/empresas/page.tsx
import Link from "next/link";
import { listSalonsForAdmin } from "@/features/admin/server/list-salons";
import { SalonTable } from "@/features/admin/components/salon-table";

export const dynamic = "force-dynamic";

export default async function AdminEmpresasPage() {
  const rows = await listSalonsForAdmin();
  return (
    <section>
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[#6F2D5C]">Empresas</h1>
          <span className="text-sm text-black/60">{rows.length} cadastrada(s)</span>
        </div>
        <Link
          href="/admin/empresas/nova"
          className="rounded-md bg-[#6F2D5C] px-4 py-2 text-sm font-medium text-white hover:bg-[#5a2449]"
        >
          + Nova empresa
        </Link>
      </header>
      <SalonTable rows={rows} />
    </section>
  );
}
```

- [ ] **Step 3: Atualizar salon-table.tsx com coluna Plano**

```tsx
// features/admin/components/salon-table.tsx
import Link from "next/link";
import type { AdminSalonRow } from "../types";

export function SalonTable({ rows }: { rows: AdminSalonRow[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-black/60">Nenhuma empresa cadastrada.</p>;
  }
  return (
    <>
      {/* Desktop: tabela */}
      <table className="hidden w-full border-collapse text-sm md:table">
        <thead>
          <tr className="border-b border-black/10 text-left text-xs uppercase text-black/60">
            <th className="py-2 pr-4">Empresa</th>
            <th className="py-2 pr-4">Criada em</th>
            <th className="py-2 pr-4">Plano</th>
            <th className="py-2 pr-4">Usuários</th>
            <th className="py-2 pr-4">Módulos ativos</th>
            <th className="py-2"></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-black/5">
              <td className="py-3 pr-4 font-medium">{row.name}</td>
              <td className="py-3 pr-4 text-black/70">
                {new Date(row.created_at).toLocaleDateString("pt-BR")}
              </td>
              <td className="py-3 pr-4">
                {row.plan_name ? (
                  <span className="rounded bg-[#6F2D5C]/10 px-2 py-0.5 text-xs font-medium text-[#6F2D5C]">
                    {row.plan_name}
                  </span>
                ) : (
                  <span className="text-black/40">—</span>
                )}
              </td>
              <td className="py-3 pr-4">{row.user_count}</td>
              <td className="py-3 pr-4">
                {row.modules_enabled}/{row.modules_total}
              </td>
              <td className="py-3 text-right">
                <Link
                  href={`/admin/empresas/${row.id}`}
                  className="rounded-md bg-[#6F2D5C] px-3 py-1.5 text-white"
                >
                  Gerenciar
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Mobile: cards */}
      <ul className="space-y-3 md:hidden">
        {rows.map((row) => (
          <li key={row.id} className="rounded-lg border border-black/10 bg-white p-4">
            <div className="mb-2 flex items-start justify-between gap-2">
              <p className="font-medium">{row.name}</p>
              {row.plan_name ? (
                <span className="shrink-0 rounded bg-[#6F2D5C]/10 px-2 py-0.5 text-xs font-medium text-[#6F2D5C]">
                  {row.plan_name}
                </span>
              ) : null}
            </div>
            <p className="text-sm text-black/60">
              {new Date(row.created_at).toLocaleDateString("pt-BR")} ·{" "}
              {row.user_count} usuário(s) · {row.modules_enabled}/{row.modules_total} módulos
            </p>
            <div className="mt-3">
              <Link
                href={`/admin/empresas/${row.id}`}
                className="inline-block rounded-md bg-[#6F2D5C] px-3 py-2 text-sm text-white"
              >
                Gerenciar
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
```

- [ ] **Step 4: Verificar TypeScript**

```bash
npx tsc --noEmit
```

Esperado: 0 erros.

- [ ] **Step 5: Commit**

```bash
git add app/admin/page.tsx app/admin/empresas/page.tsx features/admin/components/salon-table.tsx
git commit -m "feat(admin): aba Empresas — redirect, nova rota, coluna Plano"
```

---

## Task 8: Formulário nova empresa

**Files:**
- Create: `app/admin/empresas/nova/page.tsx`

- [ ] **Step 1: Criar o formulário**

```tsx
// app/admin/empresas/nova/page.tsx
"use client";

import { useActionState } from "react";
import Link from "next/link";

import { createSalonWithAdmin } from "@/features/admin/actions/create-salon";
import type { CreateSalonState } from "@/features/admin/actions/create-salon";

const PLANS = [
  { id: "basic",      label: "Básico" },
  { id: "pro",        label: "Pro" },
  { id: "enterprise", label: "Enterprise" },
] as const;

export default function NovEmpresaPage() {
  const [state, action, isPending] = useActionState<CreateSalonState, FormData>(
    createSalonWithAdmin,
    null,
  );

  if (state?.success) {
    return (
      <section className="mx-auto max-w-lg">
        <div className="mb-6">
          <Link href="/admin/empresas" className="text-sm text-[#6F2D5C]">
            ← Empresas
          </Link>
        </div>
        <div className="rounded-lg border border-green-200 bg-green-50 p-6">
          <h2 className="mb-2 text-lg font-semibold text-green-800">
            Empresa "{state.salonName}" criada!
          </h2>
          <p className="mb-4 text-sm text-green-700">
            Guarde a senha temporária abaixo. Ela não será exibida novamente.
          </p>
          <div className="rounded bg-white p-3 font-mono text-sm">
            {state.tempPassword}
          </div>
          <div className="mt-4">
            <Link
              href="/admin/empresas"
              className="inline-block rounded-md bg-[#6F2D5C] px-4 py-2 text-sm font-medium text-white"
            >
              Voltar para Empresas
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-lg">
      <div className="mb-6">
        <Link href="/admin/empresas" className="text-sm text-[#6F2D5C]">
          ← Empresas
        </Link>
      </div>
      <h1 className="mb-6 text-2xl font-semibold text-[#6F2D5C]">Nova empresa</h1>

      {state && !state.success ? (
        <p className="mb-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      ) : null}

      <form action={action} className="space-y-4">
        <div>
          <label htmlFor="name" className="mb-1 block text-sm font-medium">
            Nome do salão
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            minLength={2}
            className="w-full rounded-md border border-black/20 px-3 py-2 text-sm focus:border-[#6F2D5C] focus:outline-none"
            placeholder="Ex: Studio Aline"
          />
        </div>

        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium">
            E-mail do admin
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            className="w-full rounded-md border border-black/20 px-3 py-2 text-sm focus:border-[#6F2D5C] focus:outline-none"
            placeholder="admin@salao.com"
          />
        </div>

        <div>
          <label htmlFor="plan_id" className="mb-1 block text-sm font-medium">
            Plano
          </label>
          <select
            id="plan_id"
            name="plan_id"
            className="w-full rounded-md border border-black/20 px-3 py-2 text-sm focus:border-[#6F2D5C] focus:outline-none"
          >
            <option value="">Nenhum</option>
            {PLANS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full rounded-md bg-[#6F2D5C] py-2.5 text-sm font-medium text-white hover:bg-[#5a2449] disabled:opacity-60"
        >
          {isPending ? "Criando..." : "Criar empresa"}
        </button>
      </form>
    </section>
  );
}
```

- [ ] **Step 2: Verificar TypeScript**

```bash
npx tsc --noEmit
```

Esperado: 0 erros.

- [ ] **Step 3: Commit**

```bash
git add app/admin/empresas/nova/page.tsx
git commit -m "feat(admin): formulário nova empresa com senha temporária"
```

---

## Task 9: Detalhe empresa — seletor de plano

**Files:**
- Create: `features/admin/components/plan-select.tsx`
- Modify: `app/admin/empresas/[id]/page.tsx`

- [ ] **Step 1: Criar plan-select.tsx**

```tsx
// features/admin/components/plan-select.tsx
"use client";

import { useState, useTransition } from "react";
import { updateSalonPlan } from "../actions/update-salon-plan";

type Props = {
  salonId: string;
  currentPlanId: string | null;
};

const PLANS = [
  { id: null,          label: "Nenhum" },
  { id: "basic",       label: "Básico" },
  { id: "pro",         label: "Pro" },
  { id: "enterprise",  label: "Enterprise" },
] as const;

export function PlanSelect({ salonId, currentPlanId }: Props) {
  const [planId, setPlanId] = useState<string | null>(currentPlanId);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  const onChange = (value: string) => {
    const next = value === "" ? null : value;
    const prev = planId;
    setPlanId(next);
    setSaved(false);
    setError(null);
    startTransition(async () => {
      const result = await updateSalonPlan({ salonId, plan_id: next as "basic" | "pro" | "enterprise" | null });
      if (!result.success) {
        setPlanId(prev);
        setError("Falha ao atualizar plano.");
      } else {
        setSaved(true);
      }
    });
  };

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-black/60">Plano:</span>
      <select
        value={planId ?? ""}
        onChange={(e) => onChange(e.target.value)}
        disabled={pending}
        className="rounded-md border border-black/20 px-2 py-1 text-sm focus:border-[#6F2D5C] focus:outline-none disabled:opacity-60"
      >
        {PLANS.map((p) => (
          <option key={String(p.id)} value={p.id ?? ""}>{p.label}</option>
        ))}
      </select>
      {saved && <span className="text-xs text-green-600">Salvo</span>}
      {error && <span className="text-xs text-red-600">{error}</span>}
    </div>
  );
}
```

- [ ] **Step 2: Atualizar app/admin/empresas/[id]/page.tsx**

```tsx
// app/admin/empresas/[id]/page.tsx
import { notFound } from "next/navigation";
import Link from "next/link";

import { getSalonDetailForAdmin } from "@/features/admin/server/get-salon-detail";
import { listModules } from "@/features/admin/server/list-modules";
import { ModuleToggleList } from "@/features/admin/components/module-toggle-list";
import { PlanSelect } from "@/features/admin/components/plan-select";

export const dynamic = "force-dynamic";

export default async function AdminSalonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [detail, modules] = await Promise.all([
    getSalonDetailForAdmin(id),
    listModules(),
  ]);

  if (!detail) notFound();

  return (
    <section>
      <div className="mb-6">
        <Link href="/admin/empresas" className="text-sm text-[#6F2D5C]">
          ← Empresas
        </Link>
      </div>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-[#6F2D5C]">{detail.name}</h1>
        <p className="mb-2 text-sm text-black/60">
          Cadastrada em {new Date(detail.created_at).toLocaleDateString("pt-BR")} ·{" "}
          {detail.user_count} usuário(s)
        </p>
        <PlanSelect salonId={detail.id} currentPlanId={detail.plan_id} />
      </header>
      <h2 className="mb-2 text-lg font-semibold">Módulos</h2>
      <ModuleToggleList
        salonId={detail.id}
        modules={modules}
        overrides={detail.overrides}
      />
    </section>
  );
}
```

- [ ] **Step 3: Verificar TypeScript**

```bash
npx tsc --noEmit
```

Esperado: 0 erros.

- [ ] **Step 4: Commit**

```bash
git add features/admin/components/plan-select.tsx app/admin/empresas/[id]/page.tsx
git commit -m "feat(admin): seletor de plano no detalhe da empresa"
```

---

## Task 10: Aba Planos

**Files:**
- Create: `features/admin/components/plan-table.tsx`
- Create: `app/admin/planos/page.tsx`

- [ ] **Step 1: Criar plan-table.tsx**

```tsx
// features/admin/components/plan-table.tsx
"use client";

import { useState } from "react";
import type { AdminPlanRow } from "../types";

export function PlanTable({ plans }: { plans: AdminPlanRow[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);

  if (plans.length === 0) {
    return <p className="text-sm text-black/60">Nenhum plano cadastrado.</p>;
  }

  return (
    <div className="divide-y divide-black/5 rounded-lg border border-black/10 bg-white">
      {plans.map((plan) => (
        <div key={plan.id}>
          <button
            type="button"
            onClick={() => setExpanded(expanded === plan.id ? null : plan.id)}
            className="flex w-full items-center justify-between px-4 py-4 text-left hover:bg-black/[0.02]"
          >
            <div className="flex items-center gap-3">
              <span className="font-medium">{plan.name}</span>
              <span className="text-sm text-black/60">
                {plan.module_keys.length} módulo(s)
              </span>
            </div>
            <div className="flex items-center gap-4 text-sm text-black/60">
              <span>{plan.salon_count} empresa(s)</span>
              <span>{expanded === plan.id ? "▲" : "▼"}</span>
            </div>
          </button>

          {expanded === plan.id ? (
            <div className="border-t border-black/5 bg-black/[0.02] px-4 py-3">
              <p className="mb-2 text-xs font-medium uppercase text-black/40">
                Módulos incluídos
              </p>
              <div className="flex flex-wrap gap-2">
                {plan.module_keys.map((key) => (
                  <span
                    key={key}
                    className="rounded bg-[#6F2D5C]/10 px-2 py-1 text-xs text-[#6F2D5C]"
                  >
                    {key}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Criar app/admin/planos/page.tsx**

```tsx
// app/admin/planos/page.tsx
import { listPlansForAdmin } from "@/features/admin/server/list-plans";
import { PlanTable } from "@/features/admin/components/plan-table";

export const dynamic = "force-dynamic";

export default async function AdminPlanosPage() {
  const plans = await listPlansForAdmin();
  return (
    <section>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-[#6F2D5C]">Planos</h1>
        <p className="text-sm text-black/60">
          Planos pré-configurados — módulos por plano.
        </p>
      </header>
      <PlanTable plans={plans} />
    </section>
  );
}
```

- [ ] **Step 3: Verificar TypeScript**

```bash
npx tsc --noEmit
```

Esperado: 0 erros.

- [ ] **Step 4: Testar localmente**

```bash
npm run dev
```

Verificar:
1. `/admin` redireciona para `/admin/empresas`
2. Tabs aparecem no topo — Empresas e Planos — com active state correto
3. `/admin/empresas` mostra tabela com coluna Plano e botão "+ Nova empresa"
4. `/admin/empresas/nova` — formulário funciona, exibe senha temporária após criação
5. `/admin/empresas/[id]` — PlanSelect aparece no header, muda plano inline
6. `/admin/planos` — lista 3 planos (Básico/Pro/Enterprise) com expand de módulos
7. Mobile (320px): SalonTable vira cards; formulário single-column

- [ ] **Step 5: Commit final**

```bash
git add features/admin/components/plan-table.tsx app/admin/planos/page.tsx
git commit -m "feat(admin): aba Planos com PlanTable"
```
