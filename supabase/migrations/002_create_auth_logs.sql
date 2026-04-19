create extension if not exists pgcrypto;

create table if not exists public.auth_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid null references auth.users (id) on delete set null,
  email text not null,
  event_type text not null check (event_type in ('LOGIN_SUCCESS', 'LOGIN_FAILURE', 'LOGIN_BLOCKED')),
  ip_address inet not null,
  error_code text null,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists auth_logs_user_id_idx on public.auth_logs (user_id);
create index if not exists auth_logs_email_idx on public.auth_logs (email);
create index if not exists auth_logs_created_at_idx on public.auth_logs (created_at desc);

alter table public.auth_logs enable row level security;

drop policy if exists "auth_logs: read own" on public.auth_logs;
create policy "auth_logs: read own"
  on public.auth_logs
  for select
  to authenticated
  using (auth.uid() = user_id);

-- Intencionalmente sem policy de INSERT/UPDATE/DELETE para authenticated.
-- Escrita é append-only e deve ocorrer via service_role.
