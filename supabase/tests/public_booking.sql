-- Testes das RPCs públicas de agendamento (Peça A).
-- Rodar localmente com: supabase test db
-- (no desenvolvimento remoto a verificação foi feita via execute_sql; estes testes
--  usam fixtures e são a fonte de verdade para CI/local.)
begin;
select plan(16);

-- ── Fixtures ──
insert into public.salons (id, name, status) values
  ('00000000-0000-0000-0000-000000000001', 'Salão Teste', 'active'),
  ('00000000-0000-0000-0000-000000000002', 'Salão Pendente', 'pending');
insert into public.services (salon_id, name, duration_minutes, price, active, public_id, category_id) values
  ('00000000-0000-0000-0000-000000000001', 'Corte', 30, 40, true, 9001, null),
  ('00000000-0000-0000-0000-000000000001', 'Serviço Off', 30, 40, false, 9002, null);
insert into public.employees (salon_id, name, public_id) values
  ('00000000-0000-0000-0000-000000000001', 'Maria', 7001);
insert into public.customers (salon_id, name, phone) values
  ('00000000-0000-0000-0000-000000000001', 'Ana Silva', '11987654321');

-- ── Task 1: normalização de telefone ──
select is(public._normalize_phone('(11) 98765-4321'), '11987654321', 'remove máscara');
select is(public._normalize_phone('+55 11 98765-4321'), '5511987654321', 'mantém DDI');

-- ── Task 2: public_get_salon ──
select is((public_get_salon('00000000-0000-0000-0000-000000000001') -> 'salon' ->> 'name'), 'Salão Teste', 'nome do salão ativo');
select is(jsonb_array_length(public_get_salon('00000000-0000-0000-0000-000000000001') -> 'services'), 1, 'só serviços ativos');
select ok(public_get_salon('00000000-0000-0000-0000-000000000002') is null, 'salão não-ativo (pending) => null');

-- ── Task 3: public_lookup_customer ──
select is((public_lookup_customer('00000000-0000-0000-0000-000000000001', '(11) 98765-4321') ->> 'found'), 'true', 'acha com máscara');
select is((public_lookup_customer('00000000-0000-0000-0000-000000000001', '(11) 98765-4321') ->> 'name'), 'Ana Silva', 'retorna nome');
select is((public_lookup_customer('00000000-0000-0000-0000-000000000001', '11000000000') ->> 'found'), 'false', 'telefone inexistente');
select is((public_lookup_customer('00000000-0000-0000-0000-000000000002', '(11) 98765-4321') ->> 'found'), 'false', 'isolamento por salão');

-- ── Task 4: public_get_availability ──
select ok(jsonb_array_length(public_get_availability('00000000-0000-0000-0000-000000000001', 9001, 7001, '2099-07-01')) > 0, 'gera slots');
select ok(jsonb_array_length(public_get_availability('00000000-0000-0000-0000-000000000001', 9001, -1, '2099-07-01')) > 0, 'sem preferência agrega');
select is(((public_get_availability('00000000-0000-0000-0000-000000000001', 9001, -1, '2099-07-01')) -> 0 ->> 'employee_public_id'), '7001', 'slot indica profissional');

-- ── Task 5: public_create_booking ──
select is((public_create_booking('00000000-0000-0000-0000-000000000001','Cliente Novo','11999990000',9001,7001,'2099-07-01 10:00:00-03') ->> 'status'), 'Pendente', 'status Pendente');
select public_create_booking('00000000-0000-0000-0000-000000000001','Nome Diferente','(11) 98765-4321',9001,7001,'2099-07-01 12:00:00-03');
select is((select name from public.customers where salon_id='00000000-0000-0000-0000-000000000001' and public._normalize_phone(phone)='11987654321'), 'Ana Silva', 'não renomeia cliente existente');
select throws_ok(
  $$ select public_create_booking('00000000-0000-0000-0000-000000000001','Cliente Novo','11999990000',9001,7001,'2099-07-01 10:00:00-03') $$,
  '23P01', null, 'conflito levanta exclusion_violation');

-- ── Task 6: grants (anon sem acesso; service_role executa) ──
select ok(
  not has_table_privilege('anon','public.customers','SELECT')
  and not has_function_privilege('anon','public.public_get_salon(uuid)','EXECUTE')
  and has_function_privilege('service_role','public.public_create_booking(uuid,text,text,bigint,bigint,timestamptz)','EXECUTE'),
  'anon sem acesso direto nem EXECUTE; service_role executa as funções');

select * from finish();
rollback;
