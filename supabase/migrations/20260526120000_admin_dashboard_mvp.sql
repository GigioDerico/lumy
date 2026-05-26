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

-- SECURITY DEFINER helpers (avoid RLS recursion on public.profiles)
-- Fix 1 & 2: SECURITY DEFINER helpers replacing inline subqueries on profiles
create or replace function public.is_current_user_platform_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    (select is_platform_admin from public.profiles
     where user_id = auth.uid() limit 1),
    false
  );
$$;

revoke all on function public.is_current_user_platform_admin() from public, anon;
grant execute on function public.is_current_user_platform_admin() to authenticated;

create or replace function public.viewer_current_salon_id()
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select salon_id from public.profiles
  where user_id = auth.uid()
  limit 1;
$$;

revoke all on function public.viewer_current_salon_id() from public, anon;
grant execute on function public.viewer_current_salon_id() to authenticated;

-- Fix 3: Replace inline subqueries with SECURITY DEFINER helpers
drop policy if exists "modules: read all authenticated" on public.modules;
create policy "modules: read all authenticated"
  on public.modules for select to authenticated using (true);

drop policy if exists "modules: write platform admin" on public.modules;
create policy "modules: write platform admin"
  on public.modules for all to authenticated
  using (public.is_current_user_platform_admin())
  with check (public.is_current_user_platform_admin());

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

-- Fix 4: salon_modules read uses SECURITY DEFINER helpers instead of subqueries
drop policy if exists "salon_modules: read" on public.salon_modules;
create policy "salon_modules: read"
  on public.salon_modules for select to authenticated
  using (
    salon_id = public.viewer_current_salon_id()
    or public.is_current_user_platform_admin()
  );

drop policy if exists "salon_modules: write platform admin" on public.salon_modules;
create policy "salon_modules: write platform admin"
  on public.salon_modules for all to authenticated
  using (public.is_current_user_platform_admin())
  with check (public.is_current_user_platform_admin());

drop trigger if exists set_salon_modules_updated_at on public.salon_modules;
create trigger set_salon_modules_updated_at
  before update on public.salon_modules
  for each row execute function public.set_updated_at();

-- 4. Guard trigger: core modules cannot be disabled
-- Fix 6: use `not new.enabled` instead of `new.enabled = false`
create or replace function public.guard_core_modules()
returns trigger language plpgsql as $$
begin
  if not new.enabled and exists
    (select 1 from public.modules where key = new.module_key and is_core = true)
  then
    raise exception 'Módulo core não pode ser desabilitado: %', new.module_key
      using errcode = 'P0001';
  end if;
  return new;
end $$;

-- Fix 7: revoke public/anon access to guard_core_modules
revoke all on function public.guard_core_modules() from public, anon;

drop trigger if exists salon_modules_guard_core on public.salon_modules;
create trigger salon_modules_guard_core
  before insert or update on public.salon_modules
  for each row execute function public.guard_core_modules();

-- 5. Helper function
-- Fix 5: add SECURITY DEFINER and set search_path to avoid RLS re-entry on salon_modules
create or replace function public.is_module_enabled(p_salon_id uuid, p_module_key text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select case
    when exists (select 1 from public.modules where key = p_module_key and is_core = true) then true
    else coalesce(
      (select enabled from public.salon_modules
       where salon_id = p_salon_id and module_key = p_module_key),
      true
    )
  end;
$$;

revoke all on function public.is_module_enabled(uuid, text) from public, anon;
grant execute on function public.is_module_enabled(uuid, text) to authenticated;

-- 6. Seed modules
-- Fix 8: removed 'relatorios' — no corresponding route exists in the app (13 modules total)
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
  ('importacao',     'Importação',          'Importação de dados',            false, 130)
on conflict (key) do update set
  label = excluded.label,
  description = excluded.description,
  is_core = excluded.is_core,
  sort_order = excluded.sort_order;
