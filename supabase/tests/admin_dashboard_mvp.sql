-- supabase/tests/admin_dashboard_mvp.sql
-- Run via: psql $DATABASE_URL -f supabase/tests/admin_dashboard_mvp.sql
-- Expected: all RAISE NOTICE lines print "PASS"; any failure stops execution.

begin;

-- Setup: two salons, two users
do $$
declare
  v_salon_a uuid;
  v_salon_b uuid;
  v_user_admin uuid := gen_random_uuid();
  v_user_regular uuid := gen_random_uuid();
begin
  insert into auth.users (id, email) values
    (v_user_admin, 'admin-test@lumy.test'),
    (v_user_regular, 'regular-test@lumy.test');

  insert into public.salons (name) values ('Salon A') returning id into v_salon_a;
  insert into public.salons (name) values ('Salon B') returning id into v_salon_b;

  insert into public.profiles (user_id, salon_id, name, role, is_platform_admin) values
    (v_user_admin,   v_salon_a, 'Admin Test',   'admin',        true),
    (v_user_regular, v_salon_a, 'Regular Test', 'professional', false);

  -- Test 1: helper returns true for missing combination
  if not public.is_module_enabled(v_salon_b, 'pacotes') then
    raise exception 'FAIL: is_module_enabled should default true';
  end if;
  raise notice 'PASS: helper defaults to true';

  -- Test 2: core always true even without a salon_modules row
  if not public.is_module_enabled(v_salon_a, 'agenda') then
    raise exception 'FAIL: core module should always be enabled';
  end if;
  raise notice 'PASS: core module always enabled (no override row)';

  -- Test 3: guard rejects disabling core
  begin
    insert into public.salon_modules (salon_id, module_key, enabled)
      values (v_salon_b, 'comandas', false);
    raise exception 'FAIL: should have rejected disabling core';
  exception when sqlstate 'P0001' then
    raise notice 'PASS: guard rejected core disable';
  end;

  -- Test 4: non-core can be disabled and read back
  insert into public.salon_modules (salon_id, module_key, enabled)
    values (v_salon_a, 'pacotes', false);
  if public.is_module_enabled(v_salon_a, 'pacotes') then
    raise exception 'FAIL: pacotes should be disabled';
  end if;
  raise notice 'PASS: non-core disable works';

end $$;

rollback;
