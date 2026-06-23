-- Agendamento público (Peça A) — funções RPC security definer + grants anon
-- Superfície pública (sem auth): o role anon só executa as funções public_*;
-- acesso direto às tabelas é revogado. Todo acesso é escopado por p_salon.

-- ── Helper: normaliza telefone para apenas dígitos (formato canônico) ──
create or replace function public._normalize_phone(p_phone text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
$$;
