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
