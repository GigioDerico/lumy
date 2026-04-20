create extension if not exists pgcrypto;

create table if not exists public.salons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists salons_name_idx on public.salons (name);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists set_salons_updated_at on public.salons;
create trigger set_salons_updated_at
before update on public.salons
for each row
execute function public.set_updated_at();

alter table public.salons enable row level security;

drop policy if exists "salons: read own" on public.salons;
create policy "salons: read own"
  on public.salons
  for select
  to authenticated
  using (
    id in (
      select salon_id
      from public.profiles
      where user_id = auth.uid()
    )
  );

drop policy if exists "salons: admin update" on public.salons;
create policy "salons: admin update"
  on public.salons
  for update
  to authenticated
  using (
    id in (
      select salon_id
      from public.profiles
      where user_id = auth.uid()
        and role = 'admin'
    )
  )
  with check (
    id in (
      select salon_id
      from public.profiles
      where user_id = auth.uid()
        and role = 'admin'
    )
  );

-- Intencionalmente sem policy de INSERT para o role authenticated.
-- Inserções ficam restritas ao service_role/RPC.
