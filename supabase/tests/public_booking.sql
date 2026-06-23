-- Testes das RPCs públicas de agendamento (Peça A).
-- Rodar localmente com: supabase test db
-- (durante o desenvolvimento remoto, a verificação foi feita via execute_sql)
begin;
select plan(2);

-- ── Task 1: normalização de telefone ──
select is(
  public._normalize_phone('(11) 98765-4321'),
  '11987654321',
  'remove máscara e mantém dígitos'
);
select is(
  public._normalize_phone('+55 11 98765-4321'),
  '5511987654321',
  'mantém DDI quando presente'
);

select * from finish();
rollback;
