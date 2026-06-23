-- Fix: services.price/promotional_price são armazenados em CENTAVOS.
-- public_get_salon (Peça A) retornava o valor cru, exibindo "R$ 15000" em vez de "R$ 150".
-- Passa a retornar em reais (÷100), igual ao mapeamento da rota interna /api/appointments.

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
          'price', (sv.price::numeric / 100),
          'promotional_price', case when sv.promotional_price is null then null else (sv.promotional_price::numeric / 100) end,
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
