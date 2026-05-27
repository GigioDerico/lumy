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

create index if not exists salons_plan_id_idx on public.salons (plan_id);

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
