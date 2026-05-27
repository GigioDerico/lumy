-- supabase/tests/admin_plans.sql
begin;

-- plans seed
select is(count(*)::int, 3, 'plans seed: 3 planos') from public.plans;

-- plan_modules: basic só tem core
select is(
  (select count(*)::int from public.plan_modules pm
   join public.modules m on m.key = pm.module_key
   where pm.plan_id = 'basic' and not m.is_core),
  0,
  'basic: nenhum módulo não-core'
);

-- enterprise tem todos os módulos
select is(
  (select count(*)::int from public.plan_modules where plan_id = 'enterprise'),
  (select count(*)::int from public.modules),
  'enterprise: todos os módulos'
);

-- salons.plan_id existe e é nullable
select col_is_nullable('public', 'salons', 'plan_id', 'salons.plan_id é nullable');

rollback;
