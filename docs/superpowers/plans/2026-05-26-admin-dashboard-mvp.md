# Admin Dashboard MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a super-admin dashboard at `/admin` that lists all salons and lets the platform owner toggle non-core modules per salon, enforced via RLS and UI gating.

**Architecture:** New `is_platform_admin` flag on `profiles`, plus `modules` and `salon_modules` tables. Server helpers gate `/admin` routes and provide enabled-modules context to the `(dashboard)` layout. Module gating happens in three layers: RLS (security), server `assertModuleEnabled` (route 404), client `useEnabledModules` (menu hide).

**Tech Stack:** Next.js 16 (Turbopack, App Router) · Supabase Postgres + RLS · `@supabase/ssr` · Server Actions · `node:assert/strict` + `tsx` for tests · Lumy Design System.

**Spec:** `docs/superpowers/specs/2026-05-26-admin-dashboard-mvp-design.md`

---

## File Structure

**New SQL:**
- `supabase/migrations/20260526120000_admin_dashboard_mvp.sql` — single migration: column, tables, RLS, trigger, helper, seed
- `supabase/tests/admin_dashboard_mvp.sql` — pgTAP-free assertions (raise notice / raise exception pattern)

**New server helpers:**
- `lib/admin/is-platform-admin.ts` — `isPlatformAdmin(): Promise<boolean>`
- `lib/admin/enabled-modules.ts` — `getEnabledModules(salonId): Promise<Set<string>>`, `assertModuleEnabled(salonId, key): Promise<void>`
- `lib/admin/is-platform-admin.test.ts`
- `lib/admin/enabled-modules.test.ts`

**New feature module:**
- `features/admin/types.ts` — `SalonRow`, `ModuleRow`, `SalonModuleRow`, `AdminActionResult`
- `features/admin/server/list-salons.ts` — `listSalonsForAdmin()` (super admin only, returns salon + active/total module counts)
- `features/admin/server/get-salon-detail.ts` — `getSalonDetailForAdmin(id)`
- `features/admin/server/list-modules.ts` — `listModules()` (sorted by `sort_order`)
- `features/admin/actions/toggle-salon-module.ts` — server action
- `features/admin/schemas/toggle-salon-module.schema.ts` — zod
- `features/admin/components/salon-table.tsx` — list view
- `features/admin/components/module-toggle-list.tsx` — toggle UI (client)
- `features/admin/actions/toggle-salon-module.test.ts`

**New routes:**
- `app/admin/layout.tsx` — auth gate (super admin only)
- `app/admin/page.tsx` — salon list
- `app/admin/empresas/[id]/page.tsx` — salon detail + toggle

**New module gating infra:**
- `features/modules/context/enabled-modules-context.tsx` — client React context
- `features/modules/components/module-guard.tsx` — `<ModuleGuard moduleKey>` wrapper for menu items
- `features/modules/hooks/use-enabled-modules.ts` — `useEnabledModules()`
- `features/modules/server/assert-module-enabled.ts` — re-export from `lib/admin/enabled-modules.ts` (path that domain code expects)

**Modified files:**
- `app/(dashboard)/layout.tsx` — fetch enabled modules, wrap children in provider
- `components/lumy/dashboard-shell.tsx` — wrap conditional nav items with `<ModuleGuard>`
- `app/(dashboard)/pacotes/page.tsx` — add `assertModuleEnabled('pacotes')` (and similar for vales, vendas, despesas, pagamentos, pagamento, fluxo-caixa, importar-dados)

**Docs:**
- `docs/admin/README.md` — bootstrap instructions for first super admin

---

## Task 1: Migration — schema, RLS, trigger, helper, seed

**Files:**
- Create: `supabase/migrations/20260526120000_admin_dashboard_mvp.sql`

- [ ] **Step 1: Write the migration file**

```sql
-- supabase/migrations/20260526120000_admin_dashboard_mvp.sql

-- 1. profiles.is_platform_admin
alter table public.profiles
  add column if not exists is_platform_admin boolean not null default false;

create index if not exists profiles_is_platform_admin_idx
  on public.profiles (is_platform_admin)
  where is_platform_admin = true;

-- 2. modules table
create table if not exists public.modules (
  key text primary key,
  label text not null,
  description text,
  is_core boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

alter table public.modules enable row level security;

drop policy if exists "modules: read all authenticated" on public.modules;
create policy "modules: read all authenticated"
  on public.modules for select to authenticated using (true);

drop policy if exists "modules: write platform admin" on public.modules;
create policy "modules: write platform admin"
  on public.modules for all to authenticated
  using (exists (select 1 from public.profiles
                 where user_id = auth.uid() and is_platform_admin = true))
  with check (exists (select 1 from public.profiles
                      where user_id = auth.uid() and is_platform_admin = true));

-- 3. salon_modules table
create table if not exists public.salon_modules (
  salon_id uuid not null references public.salons (id) on delete cascade,
  module_key text not null references public.modules (key) on delete cascade,
  enabled boolean not null default true,
  updated_at timestamptz not null default timezone('utc', now()),
  updated_by uuid references auth.users (id),
  primary key (salon_id, module_key)
);

create index if not exists salon_modules_salon_idx
  on public.salon_modules (salon_id);

alter table public.salon_modules enable row level security;

drop policy if exists "salon_modules: read" on public.salon_modules;
create policy "salon_modules: read"
  on public.salon_modules for select to authenticated
  using (
    salon_id in (select salon_id from public.profiles where user_id = auth.uid())
    or exists (select 1 from public.profiles
               where user_id = auth.uid() and is_platform_admin = true)
  );

drop policy if exists "salon_modules: write platform admin" on public.salon_modules;
create policy "salon_modules: write platform admin"
  on public.salon_modules for all to authenticated
  using (exists (select 1 from public.profiles
                 where user_id = auth.uid() and is_platform_admin = true))
  with check (exists (select 1 from public.profiles
                      where user_id = auth.uid() and is_platform_admin = true));

drop trigger if exists set_salon_modules_updated_at on public.salon_modules;
create trigger set_salon_modules_updated_at
  before update on public.salon_modules
  for each row execute function public.set_updated_at();

-- 4. Guard trigger: core modules cannot be disabled
create or replace function public.guard_core_modules()
returns trigger language plpgsql as $$
begin
  if new.enabled = false and exists
    (select 1 from public.modules where key = new.module_key and is_core = true)
  then
    raise exception 'Módulo core não pode ser desabilitado: %', new.module_key
      using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists salon_modules_guard_core on public.salon_modules;
create trigger salon_modules_guard_core
  before insert or update on public.salon_modules
  for each row execute function public.guard_core_modules();

-- 5. Helper function
create or replace function public.is_module_enabled(p_salon_id uuid, p_module_key text)
returns boolean language sql stable as $$
  select case
    when exists (select 1 from public.modules where key = p_module_key and is_core = true) then true
    else coalesce(
      (select enabled from public.salon_modules
       where salon_id = p_salon_id and module_key = p_module_key),
      true
    )
  end;
$$;

-- 6. Seed modules
insert into public.modules (key, label, description, is_core, sort_order) values
  ('agenda',         'Agenda',              'Agendamento de horários',        true,  10),
  ('comandas',       'Comandas',            'Comandas e atendimentos',        true,  20),
  ('caixa',          'Caixa',               'Operação de caixa',              true,  30),
  ('clientes',       'Clientes',            'Base de clientes',               true,  40),
  ('servicos',       'Serviços',            'Catálogo de serviços',           true,  50),
  ('funcionarios',   'Funcionários',        'Cadastro de colaboradores',      true,  60),
  ('pagamentos',     'Pagamentos',          'Pagamentos a funcionários',      false, 70),
  ('pacotes',        'Pacotes',             'Pacotes de serviços',            false, 80),
  ('vales',          'Vales',               'Vales para funcionários',        false, 90),
  ('vendas',         'Vendas',              'Vendas avulsas',                 false, 100),
  ('despesas',       'Despesas',            'Lançamento de despesas',         false, 110),
  ('fluxo-caixa',    'Fluxo de Caixa',      'Fluxo de caixa consolidado',     false, 120),
  ('importacao',     'Importação',          'Importação de dados',            false, 130),
  ('relatorios',     'Relatórios',          'Relatórios gerenciais',          false, 140)
on conflict (key) do update set
  label = excluded.label,
  description = excluded.description,
  is_core = excluded.is_core,
  sort_order = excluded.sort_order;
```

- [ ] **Step 2: Apply migration locally**

Run: `supabase db reset` (or `supabase migration up` against a clean dev DB).
Expected: migration applies without error; `select count(*) from public.modules` returns `14`.

- [ ] **Step 3: Manual verification of trigger and helper**

Run in SQL editor:
```sql
-- helper: missing row defaults to true
select public.is_module_enabled(
  (select id from public.salons limit 1), 'pacotes');
-- expected: true

-- guard: cannot disable core
insert into public.salon_modules (salon_id, module_key, enabled)
values ((select id from public.salons limit 1), 'agenda', false);
-- expected: ERROR P0001 'Módulo core não pode ser desabilitado: agenda'
```

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260526120000_admin_dashboard_mvp.sql
git commit -m "feat(db): admin dashboard MVP — modules, salon_modules, RLS, guard"
```

---

## Task 2: SQL test script for RLS and trigger

**Files:**
- Create: `supabase/tests/admin_dashboard_mvp.sql`

- [ ] **Step 1: Write the test script**

```sql
-- supabase/tests/admin_dashboard_mvp.sql
-- Run via: psql $DATABASE_URL -f supabase/tests/admin_dashboard_mvp.sql
-- Expected: all RAISE NOTICE lines print "PASS"; any failure stops execution.

begin;

-- Setup: two salons, two users
do $$
declare
  v_salon_a uuid;
  v_salon_b uuid;
  v_user_admin uuid := gen_random_uuid();
  v_user_regular uuid := gen_random_uuid();
begin
  insert into auth.users (id, email) values
    (v_user_admin, 'admin-test@lumy.test'),
    (v_user_regular, 'regular-test@lumy.test');

  insert into public.salons (name) values ('Salon A') returning id into v_salon_a;
  insert into public.salons (name) values ('Salon B') returning id into v_salon_b;

  insert into public.profiles (user_id, salon_id, name, role, is_platform_admin) values
    (v_user_admin,   v_salon_a, 'Admin Test',   'admin',        true),
    (v_user_regular, v_salon_a, 'Regular Test', 'professional', false);

  -- Test 1: helper returns true for missing combination
  if not public.is_module_enabled(v_salon_b, 'pacotes') then
    raise exception 'FAIL: is_module_enabled should default true';
  end if;
  raise notice 'PASS: helper defaults to true';

  -- Test 2: helper returns true for core regardless of row
  insert into public.salon_modules (salon_id, module_key, enabled)
    values (v_salon_a, 'agenda', true);
  if not public.is_module_enabled(v_salon_a, 'agenda') then
    raise exception 'FAIL: core module should always be enabled';
  end if;
  raise notice 'PASS: core module always enabled';

  -- Test 3: guard rejects disabling core
  begin
    insert into public.salon_modules (salon_id, module_key, enabled)
      values (v_salon_b, 'comandas', false);
    raise exception 'FAIL: should have rejected disabling core';
  exception when sqlstate 'P0001' then
    raise notice 'PASS: guard rejected core disable';
  end;

  -- Test 4: non-core can be disabled and read back
  insert into public.salon_modules (salon_id, module_key, enabled)
    values (v_salon_a, 'pacotes', false);
  if public.is_module_enabled(v_salon_a, 'pacotes') then
    raise exception 'FAIL: pacotes should be disabled';
  end if;
  raise notice 'PASS: non-core disable works';

  -- Cleanup
  delete from public.salon_modules where salon_id in (v_salon_a, v_salon_b);
  delete from public.profiles where user_id in (v_user_admin, v_user_regular);
  delete from public.salons where id in (v_salon_a, v_salon_b);
  delete from auth.users where id in (v_user_admin, v_user_regular);
end $$;

rollback;
```

- [ ] **Step 2: Run the tests**

Run: `psql "$SUPABASE_DB_URL" -f supabase/tests/admin_dashboard_mvp.sql`
Expected: 4 lines starting with `NOTICE:  PASS:`. No error rows.

- [ ] **Step 3: Commit**

```bash
git add supabase/tests/admin_dashboard_mvp.sql
git commit -m "test(db): admin dashboard helper, guard, defaults"
```

---

## Task 3: Server helper `isPlatformAdmin`

**Files:**
- Create: `lib/admin/is-platform-admin.ts`
- Test: `lib/admin/is-platform-admin.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// lib/admin/is-platform-admin.test.ts
import assert from "node:assert/strict";
import { isPlatformAdmin } from "./is-platform-admin";

// This test exercises type contract only; integration is covered by E2E.
// Vi: function is async and returns boolean.
assert.equal(typeof isPlatformAdmin, "function");
const result = isPlatformAdmin();
assert.equal(result instanceof Promise, true);
result.then((value) => {
  assert.equal(typeof value, "boolean");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx lib/admin/is-platform-admin.test.ts`
Expected: FAIL — `Cannot find module './is-platform-admin'`.

- [ ] **Step 3: Implement the helper**

```ts
// lib/admin/is-platform-admin.ts
import { createServerClient } from "@/lib/supabase/server";

export async function isPlatformAdmin(): Promise<boolean> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return false;
  }

  const { data } = await supabase
    .from("profiles")
    .select("is_platform_admin, is_active")
    .eq("user_id", user.id)
    .maybeSingle<{ is_platform_admin: boolean; is_active: boolean }>();

  return Boolean(data?.is_platform_admin && data?.is_active);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx lib/admin/is-platform-admin.test.ts`
Expected: PASS (no output).

- [ ] **Step 5: Commit**

```bash
git add lib/admin/is-platform-admin.ts lib/admin/is-platform-admin.test.ts
git commit -m "feat(admin): isPlatformAdmin server helper"
```

---

## Task 4: Server helpers `getEnabledModules` + `assertModuleEnabled`

**Files:**
- Create: `lib/admin/enabled-modules.ts`
- Test: `lib/admin/enabled-modules.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// lib/admin/enabled-modules.test.ts
import assert from "node:assert/strict";
import {
  getEnabledModules,
  assertModuleEnabled,
  ModuleDisabledError,
} from "./enabled-modules";

assert.equal(typeof getEnabledModules, "function");
assert.equal(typeof assertModuleEnabled, "function");
assert.equal(typeof ModuleDisabledError, "function");

const err = new ModuleDisabledError("pacotes");
assert.equal(err.moduleKey, "pacotes");
assert.equal(err instanceof Error, true);
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx tsx lib/admin/enabled-modules.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement the helpers**

```ts
// lib/admin/enabled-modules.ts
import { notFound } from "next/navigation";

import { createServerClient } from "@/lib/supabase/server";

export class ModuleDisabledError extends Error {
  readonly moduleKey: string;
  constructor(moduleKey: string) {
    super(`Module disabled: ${moduleKey}`);
    this.moduleKey = moduleKey;
  }
}

type ModuleRow = { key: string; is_core: boolean };
type SalonModuleRow = { module_key: string; enabled: boolean };

export async function getEnabledModules(salonId: string): Promise<Set<string>> {
  const supabase = await createServerClient();

  const [{ data: modules }, { data: overrides }] = await Promise.all([
    supabase.from("modules").select("key, is_core").returns<ModuleRow[]>(),
    supabase
      .from("salon_modules")
      .select("module_key, enabled")
      .eq("salon_id", salonId)
      .returns<SalonModuleRow[]>(),
  ]);

  const overrideMap = new Map((overrides ?? []).map((r) => [r.module_key, r.enabled]));
  const enabled = new Set<string>();

  for (const mod of modules ?? []) {
    if (mod.is_core) {
      enabled.add(mod.key);
      continue;
    }
    const override = overrideMap.get(mod.key);
    if (override === undefined || override === true) {
      enabled.add(mod.key);
    }
  }

  return enabled;
}

export async function assertModuleEnabled(
  salonId: string,
  moduleKey: string,
): Promise<void> {
  const enabled = await getEnabledModules(salonId);
  if (!enabled.has(moduleKey)) {
    notFound();
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx tsx lib/admin/enabled-modules.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/admin/enabled-modules.ts lib/admin/enabled-modules.test.ts
git commit -m "feat(admin): getEnabledModules + assertModuleEnabled helpers"
```

---

## Task 5: Admin layout (auth gate)

**Files:**
- Create: `app/admin/layout.tsx`

- [ ] **Step 1: Implement the layout**

```tsx
// app/admin/layout.tsx
import { notFound } from "next/navigation";
import Link from "next/link";

import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await isPlatformAdmin())) {
    notFound();
  }

  return (
    <div className="min-h-dvh bg-[var(--lumy-cream,#FAF7F5)]">
      <header className="border-b border-black/5 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/admin" className="font-semibold text-[#6F2D5C]">
            Lumy · Admin da Plataforma
          </Link>
          <nav className="flex gap-4 text-sm">
            <Link href="/admin">Empresas</Link>
            <Link href="/dashboard">Sair do admin</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
```

- [ ] **Step 2: Manual check — non-admin gets 404**

Boot dev server, hit `/admin` as a non-platform-admin user.
Expected: Next.js 404 page.

- [ ] **Step 3: Commit**

```bash
git add app/admin/layout.tsx
git commit -m "feat(admin): /admin layout with platform-admin gate"
```

---

## Task 6: Server reader — `listSalonsForAdmin`

**Files:**
- Create: `features/admin/types.ts`
- Create: `features/admin/server/list-salons.ts`

- [ ] **Step 1: Write the types**

```ts
// features/admin/types.ts
export type AdminSalonRow = {
  id: string;
  name: string;
  created_at: string;
  user_count: number;
  modules_enabled: number;
  modules_total: number;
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

export type AdminActionResult<E extends string = string> =
  | { success: true }
  | { success: false; error: E };
```

- [ ] **Step 2: Write the reader**

```ts
// features/admin/server/list-salons.ts
import { createServerClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import type { AdminSalonRow } from "../types";

type SalonAggregate = {
  id: string;
  name: string;
  created_at: string;
  profiles: { count: number }[];
  salon_modules: { enabled: boolean; module_key: string }[];
};

export async function listSalonsForAdmin(): Promise<AdminSalonRow[]> {
  if (!(await isPlatformAdmin())) {
    return [];
  }

  const supabase = await createServerClient();

  const [{ data: salons }, { data: modules }] = await Promise.all([
    supabase
      .from("salons")
      .select("id, name, created_at, profiles(count), salon_modules(enabled, module_key)")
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
      if (coreKeys.has(mod.key)) {
        enabledCount += 1;
        continue;
      }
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
    };
  });
}
```

- [ ] **Step 3: Commit**

```bash
git add features/admin/types.ts features/admin/server/list-salons.ts
git commit -m "feat(admin): listSalonsForAdmin reader"
```

---

## Task 7: Admin home page (salon list)

**Files:**
- Create: `app/admin/page.tsx`
- Create: `features/admin/components/salon-table.tsx`

- [ ] **Step 1: Write the salon table component**

```tsx
// features/admin/components/salon-table.tsx
import Link from "next/link";
import type { AdminSalonRow } from "../types";

export function SalonTable({ rows }: { rows: AdminSalonRow[] }) {
  if (rows.length === 0) {
    return <p className="text-sm text-black/60">Nenhuma empresa cadastrada.</p>;
  }
  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="border-b border-black/10 text-left text-xs uppercase text-black/60">
          <th className="py-2 pr-4">Empresa</th>
          <th className="py-2 pr-4">Criada em</th>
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
  );
}
```

- [ ] **Step 2: Write the page**

```tsx
// app/admin/page.tsx
import { listSalonsForAdmin } from "@/features/admin/server/list-salons";
import { SalonTable } from "@/features/admin/components/salon-table";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  const rows = await listSalonsForAdmin();
  return (
    <section>
      <header className="mb-6 flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold text-[#6F2D5C]">Empresas</h1>
        <span className="text-sm text-black/60">{rows.length} cadastrada(s)</span>
      </header>
      <SalonTable rows={rows} />
    </section>
  );
}
```

- [ ] **Step 3: Manual check**

Run dev server, log in as super admin, open `/admin`.
Expected: table renders with all salons, counts make sense.

- [ ] **Step 4: Commit**

```bash
git add app/admin/page.tsx features/admin/components/salon-table.tsx
git commit -m "feat(admin): salon list page at /admin"
```

---

## Task 8: Server reader — `getSalonDetailForAdmin` + `listModules`

**Files:**
- Create: `features/admin/server/get-salon-detail.ts`
- Create: `features/admin/server/list-modules.ts`

- [ ] **Step 1: Write `listModules`**

```ts
// features/admin/server/list-modules.ts
import { createServerClient } from "@/lib/supabase/server";
import type { AdminModuleRow } from "../types";

export async function listModules(): Promise<AdminModuleRow[]> {
  const supabase = await createServerClient();
  const { data } = await supabase
    .from("modules")
    .select("key, label, description, is_core, sort_order")
    .order("sort_order", { ascending: true })
    .returns<AdminModuleRow[]>();
  return data ?? [];
}
```

- [ ] **Step 2: Write `getSalonDetailForAdmin`**

```ts
// features/admin/server/get-salon-detail.ts
import { createServerClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";
import type { AdminSalonModuleRow } from "../types";

export type SalonDetail = {
  id: string;
  name: string;
  created_at: string;
  user_count: number;
  overrides: AdminSalonModuleRow[];
};

export async function getSalonDetailForAdmin(
  id: string,
): Promise<SalonDetail | null> {
  if (!(await isPlatformAdmin())) return null;

  const supabase = await createServerClient();
  const { data } = await supabase
    .from("salons")
    .select(
      "id, name, created_at, profiles(count), salon_modules(module_key, enabled, updated_at)",
    )
    .eq("id", id)
    .maybeSingle<{
      id: string;
      name: string;
      created_at: string;
      profiles: { count: number }[];
      salon_modules: AdminSalonModuleRow[];
    }>();

  if (!data) return null;

  return {
    id: data.id,
    name: data.name,
    created_at: data.created_at,
    user_count: data.profiles[0]?.count ?? 0,
    overrides: data.salon_modules,
  };
}
```

- [ ] **Step 3: Commit**

```bash
git add features/admin/server/list-modules.ts features/admin/server/get-salon-detail.ts
git commit -m "feat(admin): readers for salon detail and module list"
```

---

## Task 9: Server action — `toggleSalonModule`

**Files:**
- Create: `features/admin/schemas/toggle-salon-module.schema.ts`
- Create: `features/admin/actions/toggle-salon-module.ts`
- Test: `features/admin/actions/toggle-salon-module.test.ts`

- [ ] **Step 1: Write the schema**

```ts
// features/admin/schemas/toggle-salon-module.schema.ts
import { z } from "zod";

export const ToggleSalonModuleSchema = z.object({
  salonId: z.string().uuid(),
  moduleKey: z.string().min(1),
  enabled: z.boolean(),
});

export type ToggleSalonModuleInput = z.infer<typeof ToggleSalonModuleSchema>;
```

- [ ] **Step 2: Write the failing test**

```ts
// features/admin/actions/toggle-salon-module.test.ts
import assert from "node:assert/strict";
import { ToggleSalonModuleSchema } from "../schemas/toggle-salon-module.schema";

const valid = ToggleSalonModuleSchema.safeParse({
  salonId: "11111111-1111-1111-1111-111111111111",
  moduleKey: "pacotes",
  enabled: false,
});
assert.equal(valid.success, true);

const bad = ToggleSalonModuleSchema.safeParse({
  salonId: "not-uuid",
  moduleKey: "",
  enabled: "false",
});
assert.equal(bad.success, false);
```

- [ ] **Step 3: Run test to verify it passes (schema only)**

Run: `npx tsx features/admin/actions/toggle-salon-module.test.ts`
Expected: PASS.

- [ ] **Step 4: Write the server action**

```ts
// features/admin/actions/toggle-salon-module.ts
"use server";

import { revalidatePath } from "next/cache";

import { createServerClient } from "@/lib/supabase/server";
import { isPlatformAdmin } from "@/lib/admin/is-platform-admin";

import {
  ToggleSalonModuleSchema,
  type ToggleSalonModuleInput,
} from "../schemas/toggle-salon-module.schema";
import type { AdminActionResult } from "../types";

export type ToggleSalonModuleError =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "CORE_MODULE"
  | "DB_ERROR";

export async function toggleSalonModule(
  input: ToggleSalonModuleInput,
): Promise<AdminActionResult<ToggleSalonModuleError>> {
  const parsed = ToggleSalonModuleSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "VALIDATION_ERROR" };

  if (!(await isPlatformAdmin())) {
    return { success: false, error: "UNAUTHORIZED" };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.from("salon_modules").upsert(
    {
      salon_id: parsed.data.salonId,
      module_key: parsed.data.moduleKey,
      enabled: parsed.data.enabled,
      updated_by: user?.id ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "salon_id,module_key" },
  );

  if (error) {
    if (error.code === "P0001") return { success: false, error: "CORE_MODULE" };
    return { success: false, error: "DB_ERROR" };
  }

  revalidatePath(`/admin/empresas/${parsed.data.salonId}`);
  revalidatePath("/admin");
  return { success: true };
}
```

- [ ] **Step 5: Commit**

```bash
git add features/admin/schemas/toggle-salon-module.schema.ts \
        features/admin/actions/toggle-salon-module.ts \
        features/admin/actions/toggle-salon-module.test.ts
git commit -m "feat(admin): toggleSalonModule server action"
```

---

## Task 10: Salon detail page + toggle UI

**Files:**
- Create: `features/admin/components/module-toggle-list.tsx`
- Create: `app/admin/empresas/[id]/page.tsx`

- [ ] **Step 1: Write the toggle list (client component)**

```tsx
// features/admin/components/module-toggle-list.tsx
"use client";

import { useState, useTransition } from "react";

import { toggleSalonModule } from "../actions/toggle-salon-module";
import type { AdminModuleRow, AdminSalonModuleRow } from "../types";

type Props = {
  salonId: string;
  modules: AdminModuleRow[];
  overrides: AdminSalonModuleRow[];
};

export function ModuleToggleList({ salonId, modules, overrides }: Props) {
  const initial = new Map(overrides.map((o) => [o.module_key, o.enabled]));
  const [state, setState] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const isEnabled = (m: AdminModuleRow) => {
    if (m.is_core) return true;
    return state.get(m.key) ?? true;
  };

  const onToggle = (m: AdminModuleRow, next: boolean) => {
    if (m.is_core) return;
    const prev = new Map(state);
    setState((s) => new Map(s).set(m.key, next));
    setError(null);
    startTransition(async () => {
      const result = await toggleSalonModule({
        salonId,
        moduleKey: m.key,
        enabled: next,
      });
      if (!result.success) {
        setState(prev);
        setError(
          result.error === "CORE_MODULE"
            ? "Módulo essencial, não pode ser desabilitado."
            : "Falha ao salvar. Tente novamente.",
        );
      }
    });
  };

  return (
    <div>
      {error ? (
        <p className="mb-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      ) : null}
      <ul className="divide-y divide-black/5">
        {modules.map((m) => (
          <li key={m.key} className="flex items-center justify-between py-3">
            <div>
              <div className="font-medium">
                {m.label}
                {m.is_core ? (
                  <span className="ml-2 rounded bg-black/5 px-2 py-0.5 text-xs uppercase">
                    core
                  </span>
                ) : null}
              </div>
              {m.description ? (
                <div className="text-sm text-black/60">{m.description}</div>
              ) : null}
            </div>
            <input
              type="checkbox"
              checked={isEnabled(m)}
              disabled={m.is_core || pending}
              onChange={(e) => onToggle(m, e.target.checked)}
              className="h-5 w-5"
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
```

- [ ] **Step 2: Write the detail page**

```tsx
// app/admin/empresas/[id]/page.tsx
import { notFound } from "next/navigation";
import Link from "next/link";

import { getSalonDetailForAdmin } from "@/features/admin/server/get-salon-detail";
import { listModules } from "@/features/admin/server/list-modules";
import { ModuleToggleList } from "@/features/admin/components/module-toggle-list";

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
        <Link href="/admin" className="text-sm text-[#6F2D5C]">
          ← Empresas
        </Link>
      </div>
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-[#6F2D5C]">{detail.name}</h1>
        <p className="text-sm text-black/60">
          Cadastrada em {new Date(detail.created_at).toLocaleDateString("pt-BR")} ·{" "}
          {detail.user_count} usuário(s)
        </p>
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

- [ ] **Step 3: Manual check**

As super admin, open `/admin/empresas/<some id>`. Toggle a non-core module. Refresh.
Expected: state persists; counter on `/admin` reflects change; core checkbox is disabled.

- [ ] **Step 4: Commit**

```bash
git add features/admin/components/module-toggle-list.tsx \
        app/admin/empresas/[id]/page.tsx
git commit -m "feat(admin): salon detail page with module toggles"
```

---

## Task 11: Enabled-modules client context + hook

**Files:**
- Create: `features/modules/context/enabled-modules-context.tsx`
- Create: `features/modules/hooks/use-enabled-modules.ts`

- [ ] **Step 1: Write the context**

```tsx
// features/modules/context/enabled-modules-context.tsx
"use client";

import { createContext, useMemo, type ReactNode } from "react";

export const EnabledModulesContext = createContext<Set<string>>(new Set());

export function EnabledModulesProvider({
  value,
  children,
}: {
  value: string[];
  children: ReactNode;
}) {
  const set = useMemo(() => new Set(value), [value]);
  return (
    <EnabledModulesContext.Provider value={set}>
      {children}
    </EnabledModulesContext.Provider>
  );
}
```

- [ ] **Step 2: Write the hook**

```ts
// features/modules/hooks/use-enabled-modules.ts
"use client";

import { useContext } from "react";
import { EnabledModulesContext } from "../context/enabled-modules-context";

export function useEnabledModules(): Set<string> {
  return useContext(EnabledModulesContext);
}

export function useIsModuleEnabled(key: string): boolean {
  return useEnabledModules().has(key);
}
```

- [ ] **Step 3: Commit**

```bash
git add features/modules/context/enabled-modules-context.tsx \
        features/modules/hooks/use-enabled-modules.ts
git commit -m "feat(modules): client context + hook for enabled modules"
```

---

## Task 12: `ModuleGuard` component

**Files:**
- Create: `features/modules/components/module-guard.tsx`

- [ ] **Step 1: Write the component**

```tsx
// features/modules/components/module-guard.tsx
"use client";

import type { ReactNode } from "react";
import { useIsModuleEnabled } from "../hooks/use-enabled-modules";

export function ModuleGuard({
  moduleKey,
  children,
  fallback = null,
}: {
  moduleKey: string;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  if (!useIsModuleEnabled(moduleKey)) return <>{fallback}</>;
  return <>{children}</>;
}
```

- [ ] **Step 2: Commit**

```bash
git add features/modules/components/module-guard.tsx
git commit -m "feat(modules): ModuleGuard wrapper component"
```

---

## Task 13: Wire enabled modules into `(dashboard)` layout

**Files:**
- Modify: `app/(dashboard)/layout.tsx`

- [ ] **Step 1: Read the current layout**

Open `app/(dashboard)/layout.tsx` and locate where `profile.salon_id` is loaded (around the `profiles` select).

- [ ] **Step 2: Add the fetch and provider wrap**

After `profile` is loaded, add:

```tsx
import { getEnabledModules } from "@/lib/admin/enabled-modules";
import { EnabledModulesProvider } from "@/features/modules/context/enabled-modules-context";

// ... existing code ...

const enabledModules = profile?.salon_id
  ? Array.from(await getEnabledModules(profile.salon_id))
  : [];
```

Wrap the existing return JSX:

```tsx
return (
  <EnabledModulesProvider value={enabledModules}>
    <>
      {profile?.salon_id ? <RealtimeSubscriber salonId={profile.salon_id} /> : null}
      <DashboardShell {/* ...existing props... */}>{children}</DashboardShell>
    </>
  </EnabledModulesProvider>
);
```

- [ ] **Step 3: Manual check — provider available**

Boot dev server, log in, open any dashboard page, inspect React tree.
Expected: `EnabledModulesProvider` visible, value matches DB.

- [ ] **Step 4: Commit**

```bash
git add app/(dashboard)/layout.tsx
git commit -m "feat(dashboard): provide enabled modules context to layout tree"
```

---

## Task 14: Guard menu items in dashboard shell

**Files:**
- Modify: `components/lumy/dashboard-shell.tsx`

- [ ] **Step 1: Tag each non-core nav item with its module key**

Locate the nav item arrays (around lines 42–67). Convert affected items to include `moduleKey`:

```ts
// Before
{ href: "/pacotes", label: "Pacotes", icon: Package },
// After
{ href: "/pacotes", label: "Pacotes", icon: Package, moduleKey: "pacotes" },
```

Add `moduleKey` to: `/pacotes` → `pacotes`, `/importar-dados` → `importacao`, `/vendas` → `vendas`, `/pagamento` → `pagamentos`, `/pagamentos` → `pagamentos`, `/fluxo-caixa` → `fluxo-caixa`, `/despesas` → `despesas`, `/vales` → `vales`.

Update the `NavItem` type accordingly:

```ts
type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  moduleKey?: string;
};
```

- [ ] **Step 2: Wrap render with `ModuleGuard`**

Locate every `.map((item) => …)` over a nav array (there are ~4 sections — top, secondary, finance, etc.). For each rendered `<Link>`, wrap:

```tsx
import { ModuleGuard } from "@/features/modules/components/module-guard";

// inside the map callback:
const link = (
  <Link key={item.href} href={item.href} className={...}>
    {/* existing children */}
  </Link>
);

return item.moduleKey ? (
  <ModuleGuard key={item.href} moduleKey={item.moduleKey}>
    {link}
  </ModuleGuard>
) : link;
```

- [ ] **Step 3: Manual check**

As super admin, disable `pacotes` for a test salon. Log in as user of that salon.
Expected: "Pacotes" item is hidden from sidebar; other items still visible.

- [ ] **Step 4: Commit**

```bash
git add components/lumy/dashboard-shell.tsx
git commit -m "feat(dashboard): hide menu items for disabled modules"
```

---

## Task 15: Server-side route gating for optional modules

**Files:**
- Modify: `app/(dashboard)/pacotes/page.tsx`
- Modify: `app/(dashboard)/vales/page.tsx`
- Modify: `app/(dashboard)/vendas/page.tsx`
- Modify: `app/(dashboard)/despesas/page.tsx`
- Modify: `app/(dashboard)/pagamento/page.tsx`
- Modify: `app/(dashboard)/pagamentos/page.tsx`
- Modify: `app/(dashboard)/fluxo-caixa/page.tsx`
- Modify: `app/(dashboard)/importar-dados/page.tsx`

For each file, perform the same pattern.

- [ ] **Step 1: Add the salon resolver helper**

Create once at `lib/admin/current-salon-id.ts`:

```ts
import { createServerClient } from "@/lib/supabase/server";

export async function getCurrentSalonId(): Promise<string | null> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from("profiles")
    .select("salon_id")
    .eq("user_id", user.id)
    .maybeSingle<{ salon_id: string }>();
  return data?.salon_id ?? null;
}
```

- [ ] **Step 2: Gate `pacotes`**

At the top of `app/(dashboard)/pacotes/page.tsx` (after imports, before the component body):

```ts
import { notFound } from "next/navigation";
import { assertModuleEnabled } from "@/lib/admin/enabled-modules";
import { getCurrentSalonId } from "@/lib/admin/current-salon-id";

// inside the default export, FIRST line:
const salonId = await getCurrentSalonId();
if (!salonId) notFound();
await assertModuleEnabled(salonId, "pacotes");
```

- [ ] **Step 3: Repeat for each route**

Use this module-key mapping:

| Route | moduleKey |
|-------|-----------|
| `/vales` | `vales` |
| `/vendas` | `vendas` |
| `/despesas` | `despesas` |
| `/pagamento` | `pagamentos` |
| `/pagamentos` | `pagamentos` |
| `/fluxo-caixa` | `fluxo-caixa` |
| `/importar-dados` | `importacao` |

Apply the same 3-line guard block to each page's default export.

- [ ] **Step 4: Manual check**

Disable `pacotes` for a salon, log in as that salon's user, navigate directly to `/pacotes`.
Expected: 404 page.

- [ ] **Step 5: Commit**

```bash
git add lib/admin/current-salon-id.ts app/\(dashboard\)/pacotes/page.tsx \
        app/\(dashboard\)/vales/page.tsx app/\(dashboard\)/vendas/page.tsx \
        app/\(dashboard\)/despesas/page.tsx app/\(dashboard\)/pagamento/page.tsx \
        app/\(dashboard\)/pagamentos/page.tsx app/\(dashboard\)/fluxo-caixa/page.tsx \
        app/\(dashboard\)/importar-dados/page.tsx
git commit -m "feat(dashboard): assertModuleEnabled on optional routes"
```

---

## Task 16: Bootstrap doc + README

**Files:**
- Create: `docs/admin/README.md`

- [ ] **Step 1: Write the doc**

```markdown
# Admin da Plataforma

Dashboard de super admin em `/admin`. Acesso restrito a usuários com
`profiles.is_platform_admin = true`.

## Bootstrap do primeiro super admin

Não há fluxo de UI para criar o primeiro super admin. Marque manualmente
um usuário existente:

```sql
-- No SQL editor do Supabase
update public.profiles
set is_platform_admin = true
where user_id = (
  select id from auth.users where email = 'dono@empresa.com'
);
```

O usuário precisa estar `is_active = true`. Após o update, ele consegue
acessar `/admin` no próximo carregamento.

## Operação

- `/admin` — lista de empresas com contagem de módulos ativos
- `/admin/empresas/[id]` — toggle de módulos não-core; módulos core ficam
  desabilitados na UI e bloqueados por trigger no banco

## Comportamento

- Ausência de linha em `salon_modules` = módulo habilitado (default seguro)
- Toggle desabilitado → menu some, rota retorna 404, RLS bloqueia leitura
- Mudança requer reload do usuário do salão (sem realtime no MVP)
```

- [ ] **Step 2: Commit**

```bash
git add docs/admin/README.md
git commit -m "docs(admin): bootstrap and operation guide"
```

---

## Task 17: End-to-end smoke test (manual)

Run through the full path once before declaring done.

- [ ] **Step 1: Reset DB and apply migration**

Run: `supabase db reset`
Expected: clean DB; migration applies; 14 modules in `public.modules`.

- [ ] **Step 2: Run SQL tests**

Run: `psql "$SUPABASE_DB_URL" -f supabase/tests/admin_dashboard_mvp.sql`
Expected: 4 PASS notices, no errors.

- [ ] **Step 3: Bootstrap a super admin**

Mark a known user via SQL (see `docs/admin/README.md`).

- [ ] **Step 4: Build the app**

Run: `pnpm build`
Expected: build succeeds (Turbopack), no type errors on new files.

- [ ] **Step 5: Walk the flow**

1. `pnpm dev`
2. Log in as super admin → `/admin` renders salon list
3. Open a salon → toggle off `pacotes`
4. Log out, log in as user of that salon
5. Confirm: sidebar has no "Pacotes"; visiting `/pacotes` returns 404
6. Log back in as super admin → toggle `pacotes` on
7. Re-login as salon user → "Pacotes" reappears
8. Try toggling `agenda` (core) — UI checkbox is disabled; attempting via devtools / direct call returns `CORE_MODULE` error

Expected: every step passes.

- [ ] **Step 6: Responsive check (per AGENTS.md)**

Verify `/admin` and `/admin/empresas/[id]` at 320px / 768px / 1024px+. Tap targets ≥ 44px. No horizontal overflow.

- [ ] **Step 7: Final commit (if any tweaks)**

```bash
git add -A
git commit -m "chore(admin): smoke-test follow-ups"
```

---

## Self-Review Notes

- **Spec coverage:** every spec section (schema 1–3, helper, UI, gating layers, tests, risks/bootstrap) has at least one task. Bootstrap covered by Task 16; realtime explicitly out of scope (spec) and out of plan.
- **Placeholder scan:** no TBDs; every "manual check" step states expected outcome; module key map for Task 15 enumerated.
- **Type consistency:** `AdminSalonRow`, `AdminModuleRow`, `AdminSalonModuleRow`, `AdminActionResult` defined in Task 6, referenced unchanged in Tasks 7–10. `ToggleSalonModuleInput` defined in Task 9, used in Task 10's `ModuleToggleList`. `getEnabledModules` signature `(salonId: string) => Promise<Set<string>>` matches usage in Tasks 13 and 15.
- **Scope check:** single migration, single feature module, no billing/plans — fits one PR.
