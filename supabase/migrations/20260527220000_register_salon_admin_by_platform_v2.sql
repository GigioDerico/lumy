-- Assinatura anterior (uuid, text, text) não tinha p_name → profiles.name violava NOT NULL.
-- Drop + recreate com p_name obrigatório.

drop function if exists public.register_salon_admin_by_platform(uuid, text, text);

create or replace function public.register_salon_admin_by_platform(
  p_user_id    uuid,
  p_name       text,
  p_salon_name text,
  p_plan_id    text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_salon_id   uuid;
  v_name       text := trim(p_name);
  v_salon_name text := trim(p_salon_name);
begin
  if p_user_id is null then
    raise exception 'p_user_id is required';
  end if;

  if v_name is null or char_length(v_name) < 2 then
    raise exception 'p_name must have at least 2 characters';
  end if;

  if v_salon_name is null or char_length(v_salon_name) < 2 then
    raise exception 'p_salon_name must have at least 2 characters';
  end if;

  insert into public.salons (name, plan_id)
  values (v_salon_name, p_plan_id)
  returning id into v_salon_id;

  insert into public.profiles (user_id, salon_id, name, role, is_active)
  values (p_user_id, v_salon_id, v_name, 'admin', true);

  return jsonb_build_object('salon_id', v_salon_id);
end;
$$;

revoke all on function public.register_salon_admin_by_platform(uuid, text, text, text) from public;
revoke all on function public.register_salon_admin_by_platform(uuid, text, text, text) from anon;
revoke all on function public.register_salon_admin_by_platform(uuid, text, text, text) from authenticated;
grant execute on function public.register_salon_admin_by_platform(uuid, text, text, text) to service_role;
