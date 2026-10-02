-- Additive identity fields: existing establishments retain the salon palette.
alter table public.salons
  add column business_type text not null default 'salon',
  add column visual_theme text not null default 'salon',
  add constraint salons_business_type_check
    check (business_type in ('salon', 'barbershop', 'mixed')),
  add constraint salons_visual_theme_check
    check (visual_theme in ('salon', 'barbershop'));

-- Private trigger avoids profile RLS recursion. Caller identity comes from auth,
-- never the privileged current_user inside a SECURITY DEFINER function.
create schema if not exists lumy_private;
revoke all on schema lumy_private from public, anon, authenticated;

-- Existing own-profile/admin UPDATE policies allow profile edits. Protect the
-- privilege flag itself so a caller cannot self-promote and bypass the guard.
-- Existing platform privileges must not be reassigned to another user or
-- reactivated by a salon administrator through those same broad policies.
create or replace function lumy_private.guard_platform_admin_privilege()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.role() is distinct from 'service_role' then
    if new.is_platform_admin is distinct from old.is_platform_admin
       or (
         (old.is_platform_admin or new.is_platform_admin)
         and (
           new.user_id is distinct from old.user_id
           or new.is_active is distinct from old.is_active
         )
       ) then
      raise exception 'Only service_role may change platform administrator privileges, identity or active status'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function lumy_private.guard_platform_admin_privilege()
  from public, anon, authenticated, service_role;

create trigger profiles_guard_platform_admin_privilege
before update on public.profiles
for each row execute function lumy_private.guard_platform_admin_privilege();

create or replace function lumy_private.guard_establishment_identity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.business_type is distinct from old.business_type
     or new.visual_theme is distinct from old.visual_theme then
    if auth.role() = 'service_role' then
      return new;
    end if;

    if auth.role() = 'authenticated' and exists (
      select 1 from public.profiles p
      where p.user_id = auth.uid()
        and p.is_platform_admin = true
        and p.is_active = true
    ) then
      return new;
    end if;

    raise exception 'Only active platform administrators may change establishment identity'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

-- Trigger execution does not require exposing this function as a callable RPC.
revoke all on function lumy_private.guard_establishment_identity()
  from public, anon, authenticated, service_role;

create trigger salons_guard_establishment_identity
before update on public.salons
for each row execute function lumy_private.guard_establishment_identity();

-- The caller is already service_role; INVOKER avoids adding a new public
-- SECURITY DEFINER entry point. The original registration RPC stays untouched.
create or replace function public.register_establishment_admin_by_platform(
  p_user_id uuid,
  p_name text,
  p_salon_name text,
  p_plan_id text,
  p_business_type text,
  p_visual_theme text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_name text := pg_catalog.btrim(p_name);
  v_salon_name text := pg_catalog.btrim(p_salon_name);
  v_result jsonb;
  v_salon_id uuid;
begin
  if p_user_id is null then
    raise exception 'p_user_id is required' using errcode = '22023';
  end if;
  if v_name is null or pg_catalog.char_length(v_name) < 2 then
    raise exception 'p_name must have at least 2 characters' using errcode = '22023';
  end if;
  if v_salon_name is null or pg_catalog.char_length(v_salon_name) < 2 then
    raise exception 'p_salon_name must have at least 2 characters' using errcode = '22023';
  end if;
  -- A NULL plan preserves the original RPC's optional-plan behavior.
  if p_plan_id is not null and not exists (
    select 1 from public.plans p where p.id = p_plan_id
  ) then
    raise exception 'p_plan_id must reference an existing plan' using errcode = '22023';
  end if;
  if p_business_type is null or p_business_type not in ('salon', 'barbershop', 'mixed') then
    raise exception 'Invalid p_business_type' using errcode = '22023';
  end if;
  if p_visual_theme is null or p_visual_theme not in ('salon', 'barbershop') then
    raise exception 'Invalid p_visual_theme' using errcode = '22023';
  end if;

  v_result := public.register_salon_admin_by_platform(
    p_user_id, v_name, v_salon_name, p_plan_id
  );
  v_salon_id := (v_result ->> 'salon_id')::uuid;

  update public.salons
    set business_type = p_business_type, visual_theme = p_visual_theme
    where id = v_salon_id;
  if not found then
    raise exception 'Registration did not return an existing establishment';
  end if;

  -- No exception handler: any failure also rolls back the legacy RPC inserts.
  return v_result;
end;
$$;

revoke all on function public.register_establishment_admin_by_platform(uuid, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.register_establishment_admin_by_platform(uuid, text, text, text, text, text)
  to service_role;

-- CREATE OR REPLACE preserves the existing signature, owner and EXECUTE grants.
-- Only two keys are added to salon; public pricing and booking output stay intact.
create or replace function public.public_get_salon(p_salon uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when s.id is null then null
    else jsonb_build_object(
      'salon', jsonb_build_object(
        'id', s.id,
        'name', s.name,
        'business_type', s.business_type,
        'visual_theme', s.visual_theme
      ),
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
      ), '[]'::jsonb),
      'booking', jsonb_build_object(
        'max_advance_days', coalesce((select max_advance_days from public.salon_booking_settings where salon_id = s.id), 60),
        'open_weekdays', case
          when exists (select 1 from public.salon_business_hours where salon_id = s.id)
            then coalesce((select jsonb_agg(weekday order by weekday) from public.salon_business_hours where salon_id = s.id and is_open), '[]'::jsonb)
          else '[1,2,3,4,5,6]'::jsonb
        end
      )
    )
  end
  from (select * from public.salons where id = p_salon and status = 'active') s;
$$;
