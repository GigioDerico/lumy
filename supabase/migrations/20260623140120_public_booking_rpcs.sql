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

-- ── public_get_salon: dados públicos do salão (nome + serviços ativos + profissionais) ──
create or replace function public.public_get_salon(p_salon uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when s.id is null then null
    else jsonb_build_object(
      'salon', jsonb_build_object('id', s.id, 'name', s.name),
      'services', coalesce((
        select jsonb_agg(jsonb_build_object(
          'public_id', sv.public_id,
          'name', sv.name,
          'price', sv.price,
          'promotional_price', sv.promotional_price,
          'duration_minutes', sv.duration_minutes,
          'description', sv.description,
          'category', c.name
        ) order by sv.name)
        from public.services sv
        left join public.categories c on c.id = sv.category_id
        where sv.salon_id = s.id and sv.active = true and sv.deleted_at is null
      ), '[]'::jsonb),
      'professionals', coalesce((
        select jsonb_agg(jsonb_build_object(
          'public_id', e.public_id,
          'name', e.name,
          'avatar_url', e.avatar_url
        ) order by e.name)
        from public.employees e
        where e.salon_id = s.id and e.deleted_at is null
      ), '[]'::jsonb)
    )
  end
  from (select * from public.salons where id = p_salon and status = 'active') s;
$$;

-- ── public_lookup_customer: match exato de cliente por telefone (escopo do salão) ──
create or replace function public.public_lookup_customer(p_salon uuid, p_phone text)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select jsonb_build_object('found', true, 'name', c.name)
     from public.customers c
     where c.salon_id = p_salon
       and public._normalize_phone(c.phone) = public._normalize_phone(p_phone)
       and c.deleted_at is null
     limit 1),
    jsonb_build_object('found', false)
  );
$$;
