# Agendamento Público (Cliente) — Implementation Plan · Peça A

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Página pública (sem login) onde o cliente final de um salão agenda um serviço, criando um agendamento com status `Pendente`.

**Architecture:** Superfície pública protegida pelo banco — todo acesso a dados passa por funções Postgres `security definer` (`public_*`); o role `anon` só tem `EXECUTE` nelas, sem acesso direto às tabelas. As rotas Next.js em `app/api/public/*` são proxy fino (zod + rate-limit + Cloudflare Turnstile) que chamam as RPCs. UI é um wizard de 5 passos em `features/booking/`, baseado no mockup `Agendamento.html`.

**Tech Stack:** Next.js (App Router), Supabase (Postgres + plpgsql), TypeScript, zod, React Query, Tailwind + design system Lumy, Cloudflare Turnstile. Testes: `tsx *.test.ts` (funções puras) e `supabase test db` (SQL/pgTAP) para RPCs.

**Spec:** `docs/superpowers/specs/2026-06-23-agendamento-publico-cliente-design.md`

---

## Convenções deste projeto (ler antes de começar)

- IDs: `services`/`employees`/`appointments` têm `id` (uuid interno) **e** `public_id` (int exposto). A API pública usa `public_id`.
- Horário comercial atual (herdado de `app/api/availability/route.ts`): **09:00–18:00 America/Sao_Paulo**, passo de 15 min, slot = duração do serviço, exclui sobreposição com appointments não-`Cancelado`.
- Telefone canônico: **somente dígitos** (ex.: `11987654321`). Máscara só na UI.
- Migrations: `supabase/migrations/<timestamp>_<nome>.sql`. Criar com `supabase migration new <nome>`.
- Testes SQL: `supabase/tests/<nome>.sql`, rodar com `supabase test db`.
- Testes TS: arquivo `*.test.ts` ao lado do código, rodar com `tsx caminho/arquivo.test.ts`.
- Não existe RLS-policy útil nessas tabelas hoje (0 policies + service_role). Este plano introduz a primeira superfície `anon` via funções.

## Mapa de arquivos

| Arquivo | Responsabilidade |
|---------|------------------|
| `supabase/migrations/<ts>_public_booking_rpcs.sql` | Funções `public_*` + grants/revokes anon |
| `supabase/tests/public_booking.sql` | Testes pgTAP das RPCs e dos grants |
| `features/booking/types.ts` | Tipos compartilhados (DTOs públicos) |
| `features/booking/lib/phone.ts` | Normalizar/mascarar/validar telefone BR |
| `features/booking/lib/phone.test.ts` | Testes da lib de telefone |
| `lib/security/turnstile.ts` | Verificação server-side do token Turnstile |
| `lib/security/turnstile.test.ts` | Teste do parser de resposta Turnstile |
| `lib/security/rate-limit.ts` | Rate-limit pluggable (in-memory default) |
| `lib/security/rate-limit.test.ts` | Teste do rate-limit |
| `app/api/public/salon/[salonId]/route.ts` | GET dados do salão |
| `app/api/public/customer-lookup/route.ts` | GET lookup por telefone |
| `app/api/public/availability/route.ts` | GET slots |
| `app/api/public/appointments/route.ts` | POST cria Pendente (Turnstile+rate-limit) |
| `app/agendar/[salonId]/page.tsx` | Server: valida salão, SSR inicial |
| `app/agendar/[salonId]/booking-wizard.tsx` | Client: orquestra os 5 passos |
| `features/booking/components/step-*.tsx` | Componentes de cada passo |
| `features/booking/components/turnstile-widget.tsx` | Widget Turnstile |
| `features/booking/hooks/use-*.ts` | React Query hooks p/ cada rota |

## Pré-requisito de ambiente

Adicionar ao `.env.local` (e documentar em `.env.example` se existir):

```
# Cloudflare Turnstile — usar test keys em dev (sempre passam)
NEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA
TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA
```

(Keys de teste oficiais Cloudflare: site `1x00000000000000000000AA` sempre passa; secret `1x0000000000000000000000000000000AA` sempre valida.)

---

## Fase 1 — Fundação no banco (RPCs + grants)

### Task 1: Migration scaffold + helper de telefone (SQL)

**Files:**
- Create: `supabase/migrations/<ts>_public_booking_rpcs.sql`
- Create: `supabase/tests/public_booking.sql`

- [ ] **Step 1: Criar a migration vazia**

Run: `supabase migration new public_booking_rpcs`
Isso cria `supabase/migrations/<timestamp>_public_booking_rpcs.sql`.

- [ ] **Step 2: Escrever o teste SQL do normalizador (falha)**

Em `supabase/tests/public_booking.sql`:

```sql
begin;
select plan(2);

-- helper de normalização de telefone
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
```

- [ ] **Step 3: Rodar o teste e confirmar que falha**

Run: `supabase test db`
Expected: FAIL — `function public._normalize_phone(unknown) does not exist`

- [ ] **Step 4: Implementar o helper na migration**

No arquivo de migration, adicionar:

```sql
-- Normaliza telefone para apenas dígitos (formato canônico)
create or replace function public._normalize_phone(p_phone text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
$$;
```

- [ ] **Step 5: Aplicar a migration localmente e rodar o teste**

Run: `supabase db reset` (aplica todas as migrations + seed) e depois `supabase test db`
Expected: PASS — 2 testes ok.

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations supabase/tests/public_booking.sql
git commit -m "feat(booking): helper SQL de normalização de telefone"
```

---

### Task 2: Função `public_get_salon`

**Files:**
- Modify: `supabase/migrations/<ts>_public_booking_rpcs.sql`
- Modify: `supabase/tests/public_booking.sql`

- [ ] **Step 1: Escrever o teste (falha)**

Adicionar ao `supabase/tests/public_booking.sql` (antes de `finish`, e ajustar `plan(N)`):

```sql
-- fixtures mínimos
insert into public.salons (id, name, status)
values ('00000000-0000-0000-0000-000000000001', 'Salão Teste', 'active');
insert into public.salons (id, name, status)
values ('00000000-0000-0000-0000-000000000002', 'Salão Inativo', 'inactive');
insert into public.services (salon_id, name, duration_minutes, price, active, public_id, category_id)
values ('00000000-0000-0000-0000-000000000001', 'Corte', 30, 40, true, 9001, null);
insert into public.services (salon_id, name, duration_minutes, price, active, public_id, category_id)
values ('00000000-0000-0000-0000-000000000001', 'Serviço Off', 30, 40, false, 9002, null);
insert into public.employees (salon_id, name, public_id)
values ('00000000-0000-0000-0000-000000000001', 'Maria', 7001);

select is(
  (public_get_salon('00000000-0000-0000-0000-000000000001') -> 'salon' ->> 'name'),
  'Salão Teste',
  'retorna nome do salão ativo'
);
select is(
  jsonb_array_length((public_get_salon('00000000-0000-0000-0000-000000000001') -> 'services')),
  1,
  'só serviços ativos'
);
select ok(
  public_get_salon('00000000-0000-0000-0000-000000000002') is null,
  'salão inativo retorna null'
);
```

Ajustar `select plan(2)` → `select plan(5)`.

- [ ] **Step 2: Rodar e confirmar falha**

Run: `supabase test db`
Expected: FAIL — `function public_get_salon(uuid) does not exist`

- [ ] **Step 3: Implementar a função na migration**

```sql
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
```

> Schema confirmado: tabela `public.categories` existe; salão ativo = `status = 'active'`.

- [ ] **Step 4: Rodar e confirmar PASS**

Run: `supabase db reset && supabase test db`
Expected: PASS — 5 testes.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations supabase/tests/public_booking.sql
git commit -m "feat(booking): RPC public_get_salon"
```

---

### Task 3: Função `public_lookup_customer`

**Files:**
- Modify: migration + `supabase/tests/public_booking.sql`

- [ ] **Step 1: Escrever o teste (falha)**

Adicionar fixtures + asserts (ajustar `plan`):

```sql
insert into public.customers (salon_id, name, phone)
values ('00000000-0000-0000-0000-000000000001', 'Ana Silva', '11987654321');

select is(
  (public_lookup_customer('00000000-0000-0000-0000-000000000001', '(11) 98765-4321') ->> 'found'),
  'true',
  'acha cliente por telefone com máscara'
);
select is(
  (public_lookup_customer('00000000-0000-0000-0000-000000000001', '(11) 98765-4321') ->> 'name'),
  'Ana Silva',
  'retorna nome completo'
);
select is(
  (public_lookup_customer('00000000-0000-0000-0000-000000000001', '11000000000') ->> 'found'),
  'false',
  'não acha telefone inexistente'
);
select is(
  (public_lookup_customer('00000000-0000-0000-0000-000000000002', '(11) 98765-4321') ->> 'found'),
  'false',
  'isolamento por salão (não acha de outro salão)'
);
```

- [ ] **Step 2: Rodar e confirmar falha**

Run: `supabase test db`
Expected: FAIL — função inexistente.

- [ ] **Step 3: Implementar**

```sql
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
```

- [ ] **Step 4: Rodar e confirmar PASS**

Run: `supabase db reset && supabase test db`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations supabase/tests/public_booking.sql
git commit -m "feat(booking): RPC public_lookup_customer"
```

---

### Task 4: Função `public_get_availability`

**Files:**
- Modify: migration + `supabase/tests/public_booking.sql`

Replica a lógica de `app/api/availability/route.ts` em plpgsql: janela 09:00–18:00 BRT, passo 15 min, slot = duração do serviço, exclui sobreposição com appointments não-`Cancelado`. `p_employee = -1` agrega todos os profissionais (cada slot indica o profissional livre — o primeiro disponível por horário).

- [ ] **Step 1: Escrever o teste (falha)**

```sql
-- serviço 9001 dura 30min, profissional 7001 livre o dia todo
select ok(
  jsonb_array_length(
    public_get_availability('00000000-0000-0000-0000-000000000001', 9001, 7001, '2026-07-01')
  ) > 0,
  'gera slots para dia livre'
);
-- "sem preferência" (-1) também retorna slots
select ok(
  jsonb_array_length(
    public_get_availability('00000000-0000-0000-0000-000000000001', 9001, -1, '2026-07-01')
  ) > 0,
  'sem preferência agrega slots'
);
-- cada slot tem employee_public_id
select is(
  ((public_get_availability('00000000-0000-0000-0000-000000000001', 9001, -1, '2026-07-01')) -> 0 ->> 'employee_public_id'),
  '7001',
  'slot indica profissional livre'
);
```

- [ ] **Step 2: Rodar e confirmar falha**

Run: `supabase test db`
Expected: FAIL — função inexistente.

- [ ] **Step 3: Implementar**

```sql
create or replace function public.public_get_availability(
  p_salon uuid, p_service bigint, p_employee bigint, p_date date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_duration int;
  v_day_start timestamptz := (p_date::text || ' 09:00:00-03')::timestamptz;
  v_day_end   timestamptz := (p_date::text || ' 18:00:00-03')::timestamptz;
  v_step interval := interval '15 minutes';
  v_result jsonb := '[]'::jsonb;
  emp record;
  v_cursor timestamptz;
  v_slot_end timestamptz;
  v_busy boolean;
begin
  select duration_minutes into v_duration
  from public.services
  where salon_id = p_salon and public_id = p_service and deleted_at is null and active = true;
  if v_duration is null then
    return '[]'::jsonb;
  end if;

  for emp in
    select id, public_id from public.employees
    where salon_id = p_salon and deleted_at is null
      and (p_employee = -1 or public_id = p_employee)
    order by public_id
  loop
    v_cursor := v_day_start;
    while v_cursor + (v_duration || ' minutes')::interval <= v_day_end loop
      v_slot_end := v_cursor + (v_duration || ' minutes')::interval;
      select exists(
        select 1 from public.appointments a
        where a.salon_id = p_salon and a.employee_id = emp.id
          and a.deleted_at is null and a.status <> 'Cancelado'
          and a.start_time < v_slot_end and a.end_time > v_cursor
      ) into v_busy;
      if not v_busy then
        v_result := v_result || jsonb_build_object(
          'start_time', v_cursor,
          'end_time', v_slot_end,
          'employee_public_id', emp.public_id
        );
      end if;
      v_cursor := v_cursor + v_step;
    end loop;
    -- para "sem preferência", basta o primeiro profissional com slots;
    -- mas mantemos todos para o caller escolher. Dedupe por horário no caller.
  end loop;

  return v_result;
end;
$$;
```

> Para "sem preferência", o caller (RPC de criação) escolhe o primeiro profissional livre no horário pedido. A UI deduplica horários ao exibir.

- [ ] **Step 4: Rodar e confirmar PASS**

Run: `supabase db reset && supabase test db`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations supabase/tests/public_booking.sql
git commit -m "feat(booking): RPC public_get_availability"
```

---

### Task 5: Função `public_create_booking`

**Files:**
- Modify: migration + `supabase/tests/public_booking.sql`

Faz: normaliza telefone → acha/cria customer (sem renomear existente) → resolve profissional (se `-1`, primeiro livre) → revalida conflito → insere `Pendente`. Levanta `exception` com `errcode '23P01'` (exclusion_violation) em conflito, para o route mapear a 409.

- [ ] **Step 1: Escrever o teste (falha)**

```sql
-- cria booking novo
select ok(
  (public_create_booking(
    '00000000-0000-0000-0000-000000000001',
    'Cliente Novo', '11999990000', 9001, 7001,
    '2026-07-01 10:00:00-03'
  ) ->> 'public_id') is not null,
  'cria agendamento e retorna public_id'
);
-- status é Pendente
select is(
  (public_create_booking(
    '00000000-0000-0000-0000-000000000001',
    'Cliente Novo2', '11999990001', 9001, 7001,
    '2026-07-01 11:00:00-03'
  ) ->> 'status'),
  'Pendente',
  'status inicial é Pendente'
);
-- cliente existente não é renomeado
select public_create_booking(
  '00000000-0000-0000-0000-000000000001',
  'Nome Diferente', '(11) 98765-4321', 9001, 7001,
  '2026-07-01 12:00:00-03'
);
select is(
  (select name from public.customers
   where salon_id='00000000-0000-0000-0000-000000000001'
     and public._normalize_phone(phone)='11987654321'),
  'Ana Silva',
  'não renomeia cliente existente'
);
-- conflito levanta erro
select throws_ok(
  $$ select public_create_booking(
       '00000000-0000-0000-0000-000000000001',
       'Cliente Novo', '11999990000', 9001, 7001,
       '2026-07-01 10:00:00-03'
     ) $$,
  '23P01',
  null,
  'conflito de horário levanta exclusion_violation'
);
```

- [ ] **Step 2: Rodar e confirmar falha**

Run: `supabase test db`
Expected: FAIL — função inexistente.

- [ ] **Step 3: Implementar**

```sql
create or replace function public.public_create_booking(
  p_salon uuid, p_name text, p_phone text,
  p_service bigint, p_employee bigint, p_start timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_phone text := public._normalize_phone(p_phone);
  v_customer_id uuid;
  v_service_id uuid;
  v_duration int;
  v_employee_id uuid;
  v_end timestamptz;
  v_appt record;
begin
  -- validações de escopo
  select id, duration_minutes into v_service_id, v_duration
  from public.services
  where salon_id = p_salon and public_id = p_service and deleted_at is null and active = true;
  if v_service_id is null then
    raise exception 'service_not_found' using errcode = 'P0002';
  end if;
  if p_start < now() then
    raise exception 'start_in_past' using errcode = '22023';
  end if;
  if p_start > now() + interval '60 days' then
    raise exception 'start_too_far' using errcode = '22023';
  end if;

  v_end := p_start + (v_duration || ' minutes')::interval;

  -- customer: acha por telefone ou cria (sem renomear existente)
  select id into v_customer_id from public.customers
  where salon_id = p_salon and public._normalize_phone(phone) = v_phone and deleted_at is null
  limit 1;
  if v_customer_id is null then
    insert into public.customers (salon_id, name, phone)
    values (p_salon, p_name, v_phone)
    returning id into v_customer_id;
  end if;

  -- profissional: específico ou primeiro livre (sem preferência = -1)
  if p_employee = -1 then
    select e.id into v_employee_id
    from public.employees e
    where e.salon_id = p_salon and e.deleted_at is null
      and not exists (
        select 1 from public.appointments a
        where a.salon_id = p_salon and a.employee_id = e.id
          and a.deleted_at is null and a.status <> 'Cancelado'
          and a.start_time < v_end and a.end_time > p_start
      )
    order by e.public_id
    limit 1;
    if v_employee_id is null then
      raise exception 'no_employee_available' using errcode = '23P01';
    end if;
  else
    select id into v_employee_id from public.employees
    where salon_id = p_salon and public_id = p_employee and deleted_at is null;
    if v_employee_id is null then
      raise exception 'employee_not_found' using errcode = 'P0002';
    end if;
  end if;

  -- revalida conflito do profissional escolhido
  if exists (
    select 1 from public.appointments a
    where a.salon_id = p_salon and a.employee_id = v_employee_id
      and a.deleted_at is null and a.status <> 'Cancelado'
      and a.start_time < v_end and a.end_time > p_start
  ) then
    raise exception 'slot_taken' using errcode = '23P01';
  end if;

  insert into public.appointments
    (salon_id, customer_id, service_id, employee_id, status, start_time, end_time)
  values
    (p_salon, v_customer_id, v_service_id, v_employee_id, 'Pendente', p_start, v_end)
  returning * into v_appt;

  return jsonb_build_object(
    'public_id', v_appt.public_id,
    'status', v_appt.status,
    'start_time', v_appt.start_time,
    'salon_name', (select name from public.salons where id = p_salon)
  );
end;
$$;
```

> Schema confirmado: `appointments.public_id` é `GENERATED ALWAYS AS IDENTITY` → não setar no insert (auto-gerado), igual ao POST autenticado existente.

- [ ] **Step 4: Rodar e confirmar PASS**

Run: `supabase db reset && supabase test db`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations supabase/tests/public_booking.sql
git commit -m "feat(booking): RPC public_create_booking"
```

---

### Task 6: Grants/revokes para `anon`

**Files:**
- Modify: migration + `supabase/tests/public_booking.sql`

- [ ] **Step 1: Escrever o teste (falha)**

```sql
-- anon NÃO pode ler tabelas direto
set local role anon;
select throws_ok(
  $$ select count(*) from public.customers $$,
  '42501',
  null,
  'anon não tem SELECT direto em customers'
);
-- anon PODE executar a função pública
select ok(
  public_get_salon('00000000-0000-0000-0000-000000000001') is not null,
  'anon executa public_get_salon'
);
reset role;
```

- [ ] **Step 2: Rodar e confirmar falha**

Run: `supabase test db`
Expected: FAIL — anon ainda tem acesso (grants default) ou função não tem grant explícito.

- [ ] **Step 3: Implementar grants na migration (no fim do arquivo)**

```sql
-- Apertar a superfície anon: sem acesso direto às tabelas
revoke all on table public.salons, public.services, public.employees,
  public.customers, public.appointments from anon;

-- anon só executa as funções públicas
revoke all on function
  public.public_get_salon(uuid),
  public.public_lookup_customer(uuid, text),
  public.public_get_availability(uuid, bigint, bigint, date),
  public.public_create_booking(uuid, text, text, bigint, bigint, timestamptz)
  from public;

grant execute on function
  public.public_get_salon(uuid),
  public.public_lookup_customer(uuid, text),
  public.public_get_availability(uuid, bigint, bigint, date),
  public.public_create_booking(uuid, text, text, bigint, bigint, timestamptz)
  to anon;
```

- [ ] **Step 4: Rodar e confirmar PASS**

Run: `supabase db reset && supabase test db`
Expected: PASS — todos os testes (Fase 1 completa).

- [ ] **Step 5: Validação anti-regressão do app autenticado**

Verificar que revogar grants do `anon` não quebra o app (essas tabelas já tinham RLS 0-policies → anon já não lia). Rodar o app (`npm run dev`), logar e abrir agenda/serviços/clientes: devem carregar normalmente (usam service_role).

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations supabase/tests/public_booking.sql
git commit -m "feat(booking): grants anon restritos às RPCs públicas"
```

---

## Fase 2 — Helpers TS compartilhados

### Task 7: Lib de telefone + tipos

**Files:**
- Create: `features/booking/lib/phone.ts`
- Create: `features/booking/lib/phone.test.ts`
- Create: `features/booking/types.ts`

- [ ] **Step 1: Escrever o teste (falha)**

`features/booking/lib/phone.test.ts`:

```ts
import assert from "node:assert/strict";
import { normalizePhone, maskPhone, isValidMobile } from "./phone";

assert.equal(normalizePhone("(11) 98765-4321"), "11987654321");
assert.equal(normalizePhone("+55 11 98765-4321"), "5511987654321");
assert.equal(maskPhone("11987654321"), "(11) 98765-4321");
assert.equal(maskPhone("119876"), "(11) 9876");
assert.equal(isValidMobile("(11) 98765-4321"), true);
assert.equal(isValidMobile("(11) 8765-4321"), false); // sem 9º dígito
assert.equal(isValidMobile("1198765"), false);
console.log("phone.test ok");
```

- [ ] **Step 2: Rodar e confirmar falha**

Run: `tsx features/booking/lib/phone.test.ts`
Expected: FAIL — módulo não existe.

- [ ] **Step 3: Implementar `phone.ts`**

```ts
export function normalizePhone(input: string): string {
  return (input ?? "").replace(/\D/g, "");
}

export function maskPhone(input: string): string {
  const d = normalizePhone(input).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

// Celular BR: 11 dígitos (DDD + 9 + 8) com 9º dígito = 9
export function isValidMobile(input: string): boolean {
  const d = normalizePhone(input);
  return /^\d{2}9\d{8}$/.test(d);
}
```

- [ ] **Step 4: Rodar e confirmar PASS**

Run: `tsx features/booking/lib/phone.test.ts`
Expected: PASS — `phone.test ok`.

- [ ] **Step 5: Criar tipos**

`features/booking/types.ts`:

```ts
export interface PublicService {
  public_id: number;
  name: string;
  price: number;
  promotional_price: number | null;
  duration_minutes: number;
  description: string | null;
  category: string | null;
}

export interface PublicProfessional {
  public_id: number;
  name: string;
  avatar_url: string | null;
}

export interface PublicSalonResponse {
  salon: { id: string; name: string };
  services: PublicService[];
  professionals: PublicProfessional[];
}

export interface CustomerLookupResponse {
  found: boolean;
  name?: string;
}

export interface PublicSlot {
  start_time: string;
  end_time: string;
  employee_public_id: number;
}

export interface CreateBookingPayload {
  salonId: string;
  customer: { name: string; phone: string };
  service_id: number;
  employee_id: number | null; // null => sem preferência
  start_time: string;
  turnstileToken: string;
}

export interface CreateBookingResponse {
  public_id: number;
  status: "Pendente";
  start_time: string;
  salon_name: string;
}

export const NO_PREFERENCE = -1;
```

- [ ] **Step 6: Commit**

```bash
git add features/booking/lib/phone.ts features/booking/lib/phone.test.ts features/booking/types.ts
git commit -m "feat(booking): lib de telefone e tipos públicos"
```

---

### Task 8: Verificação Turnstile + rate-limit

**Files:**
- Create: `lib/security/turnstile.ts`
- Create: `lib/security/turnstile.test.ts`
- Create: `lib/security/rate-limit.ts`
- Create: `lib/security/rate-limit.test.ts`

- [ ] **Step 1: Teste do rate-limit (falha)**

`lib/security/rate-limit.test.ts`:

```ts
import assert from "node:assert/strict";
import { createRateLimiter } from "./rate-limit";

const rl = createRateLimiter({ limit: 2, windowMs: 1000 });
assert.equal(rl.check("k"), true);
assert.equal(rl.check("k"), true);
assert.equal(rl.check("k"), false); // estourou
assert.equal(rl.check("outro"), true); // chave diferente
console.log("rate-limit.test ok");
```

- [ ] **Step 2: Rodar e confirmar falha**

Run: `tsx lib/security/rate-limit.test.ts`
Expected: FAIL — módulo não existe.

- [ ] **Step 3: Implementar rate-limit (in-memory)**

`lib/security/rate-limit.ts`:

```ts
// Rate-limit in-memory. LIMITAÇÃO: por instância (serverless = múltiplas).
// Turnstile é a defesa primária anti-bot; trocar por Upstash/Vercel KV em prod.
interface Options {
  limit: number;
  windowMs: number;
}

export function createRateLimiter({ limit, windowMs }: Options) {
  const hits = new Map<string, number[]>();
  return {
    check(key: string): boolean {
      const now = Date.now();
      const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
      if (arr.length >= limit) {
        hits.set(key, arr);
        return false;
      }
      arr.push(now);
      hits.set(key, arr);
      return true;
    },
  };
}
```

- [ ] **Step 4: Rodar e confirmar PASS**

Run: `tsx lib/security/rate-limit.test.ts`
Expected: PASS.

- [ ] **Step 5: Teste do parser Turnstile (falha)**

`lib/security/turnstile.test.ts`:

```ts
import assert from "node:assert/strict";
import { parseTurnstileResult } from "./turnstile";

assert.equal(parseTurnstileResult({ success: true }), true);
assert.equal(parseTurnstileResult({ success: false }), false);
assert.equal(parseTurnstileResult(null), false);
console.log("turnstile.test ok");
```

- [ ] **Step 6: Rodar e confirmar falha**

Run: `tsx lib/security/turnstile.test.ts`
Expected: FAIL.

- [ ] **Step 7: Implementar turnstile.ts**

`lib/security/turnstile.ts`:

```ts
const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export function parseTurnstileResult(json: unknown): boolean {
  return Boolean(json && typeof json === "object" && (json as { success?: boolean }).success === true);
}

export async function verifyTurnstile(token: string, ip?: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) throw new Error("Missing TURNSTILE_SECRET_KEY");
  if (!token) return false;

  const body = new URLSearchParams({ secret, response: token });
  if (ip) body.set("remoteip", ip);

  const res = await fetch(VERIFY_URL, { method: "POST", body });
  if (!res.ok) return false;
  return parseTurnstileResult(await res.json().catch(() => null));
}
```

- [ ] **Step 8: Rodar e confirmar PASS**

Run: `tsx lib/security/turnstile.test.ts`
Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add lib/security
git commit -m "feat(security): verificação Turnstile e rate-limit in-memory"
```

---

## Fase 3 — Rotas API (proxy fino)

Padrão comum a todas: client anon server-side via `createServerClient` (publishable key) chamando `.rpc(...)`. `salon_id` sempre da URL. zod nos inputs.

### Task 9: GET `/api/public/salon/[salonId]`

**Files:**
- Create: `app/api/public/salon/[salonId]/route.ts`

- [ ] **Step 1: Implementar a rota**

```ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { PublicSalonResponse } from "@/features/booking/types";

const ParamsSchema = z.object({ salonId: z.string().uuid() });

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ salonId: string }> }
) {
  const parsed = ParamsSchema.safeParse(await params);
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }
  const supabase = createServiceRoleClient(); // server-only; anon não tem EXECUTE nas RPCs
  const { data, error } = await supabase.rpc("public_get_salon", {
    p_salon: parsed.data.salonId,
  });
  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });
  if (!data) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(data as PublicSalonResponse);
}
```

- [ ] **Step 2: Verificar manualmente**

Run: `npm run dev`, então
`curl -s "http://localhost:3000/api/public/salon/<uuid-de-salão-ativo>" | head`
Expected: JSON com `salon`, `services`, `professionals`. UUID inexistente → 404.

- [ ] **Step 3: Commit**

```bash
git add app/api/public/salon
git commit -m "feat(booking): rota GET salão público"
```

---

### Task 10: GET `/api/public/customer-lookup`

**Files:**
- Create: `app/api/public/customer-lookup/route.ts`

- [ ] **Step 1: Implementar**

```ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { createRateLimiter } from "@/lib/security/rate-limit";
import { normalizePhone } from "@/features/booking/lib/phone";

const QuerySchema = z.object({
  salonId: z.string().uuid(),
  phone: z.string().min(8),
});

const limiter = createRateLimiter({ limit: 20, windowMs: 60_000 });

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const parsed = QuerySchema.safeParse({
    salonId: sp.get("salonId") ?? undefined,
    phone: sp.get("phone") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }
  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  if (!limiter.check(`${ip}:${normalizePhone(parsed.data.phone)}`)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const supabase = createServiceRoleClient(); // server-only; anon não tem EXECUTE nas RPCs
  const { data, error } = await supabase.rpc("public_lookup_customer", {
    p_salon: parsed.data.salonId,
    p_phone: parsed.data.phone,
  });
  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });
  return NextResponse.json(data);
}
```

- [ ] **Step 2: Verificar manualmente**

`curl -s "http://localhost:3000/api/public/customer-lookup?salonId=<uuid>&phone=11987654321"`
Expected: `{"found":true,"name":"..."}` ou `{"found":false}`.

- [ ] **Step 3: Commit**

```bash
git add app/api/public/customer-lookup
git commit -m "feat(booking): rota GET lookup de cliente"
```

---

### Task 11: GET `/api/public/availability`

**Files:**
- Create: `app/api/public/availability/route.ts`

- [ ] **Step 1: Implementar**

```ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { NO_PREFERENCE } from "@/features/booking/types";

const QuerySchema = z.object({
  salonId: z.string().uuid(),
  service_id: z.coerce.number().int().min(1),
  employee_id: z.coerce.number().int(), // -1 => sem preferência
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const parsed = QuerySchema.safeParse({
    salonId: sp.get("salonId") ?? undefined,
    service_id: sp.get("service_id") ?? undefined,
    employee_id: sp.get("employee_id") ?? undefined,
    date: sp.get("date") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }
  const supabase = createServiceRoleClient(); // server-only; anon não tem EXECUTE nas RPCs
  const { data, error } = await supabase.rpc("public_get_availability", {
    p_salon: parsed.data.salonId,
    p_service: parsed.data.service_id,
    p_employee: parsed.data.employee_id ?? NO_PREFERENCE,
    p_date: parsed.data.date,
  });
  if (error) return NextResponse.json({ error: "internal_error" }, { status: 500 });
  return NextResponse.json({ date: parsed.data.date, slots: data ?? [] });
}
```

- [ ] **Step 2: Verificar manualmente**

`curl -s "http://localhost:3000/api/public/availability?salonId=<uuid>&service_id=9001&employee_id=-1&date=2026-07-01"`
Expected: `{"date":"2026-07-01","slots":[...]}`.

- [ ] **Step 3: Commit**

```bash
git add app/api/public/availability
git commit -m "feat(booking): rota GET disponibilidade"
```

---

### Task 12: POST `/api/public/appointments`

**Files:**
- Create: `app/api/public/appointments/route.ts`

- [ ] **Step 1: Implementar**

```ts
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { verifyTurnstile } from "@/lib/security/turnstile";
import { createRateLimiter } from "@/lib/security/rate-limit";
import { normalizePhone, isValidMobile } from "@/features/booking/lib/phone";

const BodySchema = z.object({
  salonId: z.string().uuid(),
  customer: z.object({ name: z.string().min(1), phone: z.string() }),
  service_id: z.number().int().min(1),
  employee_id: z.number().int().nullable(),
  start_time: z.string().datetime({ offset: true }),
  turnstileToken: z.string().min(1),
});

const limiter = createRateLimiter({ limit: 5, windowMs: 60 * 60_000 });

export async function POST(req: NextRequest) {
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_error" }, { status: 400 });
  }
  const body = parsed.data;
  if (!isValidMobile(body.customer.phone)) {
    return NextResponse.json({ error: "invalid_phone" }, { status: 400 });
  }

  const ip = req.headers.get("x-forwarded-for") ?? "unknown";
  if (!(await verifyTurnstile(body.turnstileToken, ip))) {
    return NextResponse.json({ error: "bot_check_failed" }, { status: 403 });
  }
  if (!limiter.check(`${ip}:${normalizePhone(body.customer.phone)}`)) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const supabase = createServiceRoleClient(); // server-only; anon não tem EXECUTE nas RPCs
  const { data, error } = await supabase.rpc("public_create_booking", {
    p_salon: body.salonId,
    p_name: body.customer.name,
    p_phone: body.customer.phone,
    p_service: body.service_id,
    p_employee: body.employee_id ?? -1,
    p_start: body.start_time,
  });

  if (error) {
    if (error.code === "23P01") {
      return NextResponse.json({ error: "slot_taken" }, { status: 409 });
    }
    if (error.code === "P0002") {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
  return NextResponse.json(data);
}
```

- [ ] **Step 2: Verificar manualmente**

Com dev key Turnstile (token de teste `XXXX.DUMMY.TOKEN.XXXX` é aceito pela secret de teste), `curl -X POST` com body válido → 200 `{public_id,status:"Pendente",...}`. Repetir mesmo horário → 409.

- [ ] **Step 3: Commit**

```bash
git add app/api/public/appointments
git commit -m "feat(booking): rota POST criar agendamento público"
```

---

## Fase 4 — UI (wizard)

> Aplicar `lumy-design-system/project/RESPONSIVIDADE.md` e tokens (Plum `#6F2D5C`, Rose `#E96A8D`, Cream `#FAF7F5`, Inter). Reaproveitar componentes do design system existente (`components/ui`) onde houver.

### Task 13: Hooks React Query + page + wizard skeleton

**Files:**
- Create: `features/booking/hooks/use-public-salon.ts`
- Create: `features/booking/hooks/use-customer-lookup.ts`
- Create: `features/booking/hooks/use-public-availability.ts`
- Create: `features/booking/hooks/use-create-public-booking.ts`
- Create: `features/booking/components/step-bar.tsx`
- Create: `app/agendar/[salonId]/page.tsx`
- Create: `app/agendar/[salonId]/booking-wizard.tsx`

- [ ] **Step 1: Hooks**

`use-public-salon.ts`:

```ts
"use client";
import { useQuery } from "@tanstack/react-query";
import type { PublicSalonResponse } from "../types";

export function usePublicSalon(salonId: string) {
  return useQuery({
    queryKey: ["public-salon", salonId],
    queryFn: async () => {
      const res = await fetch(`/api/public/salon/${salonId}`);
      if (res.status === 404) throw new Error("salon_not_found");
      if (!res.ok) throw new Error("salon_error");
      return res.json() as Promise<PublicSalonResponse>;
    },
  });
}
```

`use-customer-lookup.ts`:

```ts
"use client";
import { useMutation } from "@tanstack/react-query";
import type { CustomerLookupResponse } from "../types";

export function useCustomerLookup(salonId: string) {
  return useMutation({
    mutationFn: async (phone: string) => {
      const params = new URLSearchParams({ salonId, phone });
      const res = await fetch(`/api/public/customer-lookup?${params}`);
      if (!res.ok) throw new Error("lookup_error");
      return res.json() as Promise<CustomerLookupResponse>;
    },
  });
}
```

`use-public-availability.ts`:

```ts
"use client";
import { useQuery } from "@tanstack/react-query";
import type { PublicSlot } from "../types";

export function usePublicAvailability(args: {
  salonId: string;
  serviceId: number | null;
  employeeId: number | null; // null => sem preferência
  date: string | null;
}) {
  const { salonId, serviceId, employeeId, date } = args;
  return useQuery({
    queryKey: ["public-availability", salonId, serviceId, employeeId, date],
    enabled: Boolean(serviceId && date),
    queryFn: async () => {
      const params = new URLSearchParams({
        salonId,
        service_id: String(serviceId),
        employee_id: String(employeeId ?? -1),
        date: String(date),
      });
      const res = await fetch(`/api/public/availability?${params}`);
      if (!res.ok) throw new Error("availability_error");
      return (await res.json()).slots as PublicSlot[];
    },
  });
}
```

`use-create-public-booking.ts`:

```ts
"use client";
import { useMutation } from "@tanstack/react-query";
import type { CreateBookingPayload, CreateBookingResponse } from "../types";

export function useCreatePublicBooking() {
  return useMutation({
    mutationFn: async (payload: CreateBookingPayload) => {
      const res = await fetch("/api/public/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 409) throw new Error("slot_taken");
      if (!res.ok) throw new Error("booking_error");
      return res.json() as Promise<CreateBookingResponse>;
    },
  });
}
```

- [ ] **Step 2: step-bar.tsx**

```tsx
export function StepBar({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex gap-1 mb-6">
      {Array.from({ length: total }, (_, i) => {
        const step = i + 1;
        const cls =
          step < current ? "bg-[#6F2D5C]" : step === current ? "bg-[#E96A8D]" : "bg-[#E7E1DC]";
        return <div key={step} className={`h-1 flex-1 rounded-full transition-colors ${cls}`} />;
      })}
    </div>
  );
}
```

- [ ] **Step 3: page.tsx (server)**

```tsx
import { notFound } from "next/navigation";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { PublicSalonResponse } from "@/features/booking/types";
import { BookingWizard } from "./booking-wizard";

export default async function Page({ params }: { params: Promise<{ salonId: string }> }) {
  const { salonId } = await params;
  const supabase = createServiceRoleClient(); // server-only; anon não tem EXECUTE nas RPCs
  const { data } = await supabase.rpc("public_get_salon", { p_salon: salonId });
  if (!data) notFound();
  return <BookingWizard salonId={salonId} initialData={data as PublicSalonResponse} />;
}
```

- [ ] **Step 4: booking-wizard.tsx (skeleton com estado)**

```tsx
"use client";
import { useState } from "react";
import type { PublicSalonResponse } from "@/features/booking/types";
import { StepBar } from "@/features/booking/components/step-bar";

export interface BookingState {
  phone: string;
  customerName: string;
  customerFound: boolean;
  serviceId: number | null;
  employeeId: number | null; // null => sem preferência
  date: string | null;
  startTime: string | null;
}

const TOTAL_STEPS = 5;

export function BookingWizard({
  salonId,
  initialData,
}: {
  salonId: string;
  initialData: PublicSalonResponse;
}) {
  const [step, setStep] = useState(1);
  const [state, setState] = useState<BookingState>({
    phone: "",
    customerName: "",
    customerFound: false,
    serviceId: null,
    employeeId: null,
    date: null,
    startTime: null,
  });

  const patch = (p: Partial<BookingState>) => setState((s) => ({ ...s, ...p }));

  return (
    <div className="flex flex-col min-h-screen bg-[#FAF7F5]">
      <header className="sticky top-0 z-50 bg-white border-b border-[#E7E1DC] px-5 py-4 flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-[#6F2D5C] flex items-center justify-center text-white">✦</div>
        <div>
          <h1 className="text-base font-bold text-[#1F2937]">Agendar Serviço</h1>
          <p className="text-xs text-[#667085]">{initialData.salon.name}</p>
        </div>
      </header>
      <main className="flex-1 overflow-y-auto px-4 py-5">
        <StepBar current={step} total={TOTAL_STEPS} />
        {/* Tasks 14–18 inserem os passos aqui, condicionados a `step` */}
        <div data-testid="wizard-body" />
      </main>
    </div>
  );
}
```

- [ ] **Step 5: Verificar manualmente**

Abrir `http://localhost:3000/agendar/<uuid-ativo>` → header com nome do salão + step-bar. UUID inválido → 404.

- [ ] **Step 6: Commit**

```bash
git add features/booking/hooks features/booking/components/step-bar.tsx app/agendar
git commit -m "feat(booking): hooks, página e esqueleto do wizard"
```

---

### Task 14: Passo 1 — Cliente (telefone primeiro)

**Files:**
- Create: `features/booking/components/step-customer.tsx`
- Modify: `app/agendar/[salonId]/booking-wizard.tsx`

- [ ] **Step 1: Implementar step-customer.tsx**

```tsx
"use client";
import { useState } from "react";
import { maskPhone, isValidMobile } from "@/features/booking/lib/phone";
import { useCustomerLookup } from "@/features/booking/hooks/use-customer-lookup";
import type { BookingState } from "@/app/agendar/[salonId]/booking-wizard";

export function StepCustomer({
  salonId,
  state,
  patch,
  onNext,
}: {
  salonId: string;
  state: BookingState;
  patch: (p: Partial<BookingState>) => void;
  onNext: () => void;
}) {
  const lookup = useCustomerLookup(salonId);
  const [checked, setChecked] = useState(false);

  const phoneValid = isValidMobile(state.phone);
  const canProceed = phoneValid && (state.customerFound || state.customerName.trim().length > 0);

  async function handlePhoneBlur() {
    if (!phoneValid) return;
    const r = await lookup.mutateAsync(state.phone);
    setChecked(true);
    patch({ customerFound: r.found, customerName: r.found ? (r.name ?? "") : "" });
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-xl font-bold text-[#1F2937]">Qual é o seu WhatsApp?</div>
        <div className="text-sm text-[#667085] mt-1">Usamos para confirmar seu agendamento</div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium">Celular <span className="text-red-600">*</span></label>
        <input
          inputMode="numeric"
          value={maskPhone(state.phone)}
          onChange={(e) => { patch({ phone: e.target.value, customerFound: false }); setChecked(false); }}
          onBlur={handlePhoneBlur}
          placeholder="(11) 99999-9999"
          className="min-h-[44px] border-[1.5px] border-[#E7E1DC] rounded-xl px-3.5 py-3 text-[15px] outline-none focus:border-[#6F2D5C]"
        />
      </div>

      {checked && state.customerFound && (
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Nome</label>
          <input
            value={state.customerName}
            onChange={(e) => patch({ customerName: e.target.value })}
            className="min-h-[44px] border-[1.5px] border-[#E7E1DC] rounded-xl px-3.5 py-3 text-[15px] outline-none focus:border-[#6F2D5C]"
          />
        </div>
      )}

      {checked && !state.customerFound && (
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium">Seu nome <span className="text-red-600">*</span></label>
          <input
            autoFocus
            value={state.customerName}
            onChange={(e) => patch({ customerName: e.target.value })}
            placeholder="Digite seu nome"
            className="min-h-[44px] border-[1.5px] border-[#E7E1DC] rounded-xl px-3.5 py-3 text-[15px] outline-none focus:border-[#6F2D5C]"
          />
        </div>
      )}

      <button
        disabled={!canProceed}
        onClick={onNext}
        className="mt-auto min-h-[44px] rounded-full bg-[#6F2D5C] text-white font-semibold py-3 disabled:opacity-40"
      >
        Próximo
      </button>
    </div>
  );
}
```

- [ ] **Step 2: Ligar no wizard**

Em `booking-wizard.tsx`, dentro de `<main>` substituir o `data-testid` por:

```tsx
{step === 1 && (
  <StepCustomer salonId={salonId} state={state} patch={patch} onNext={() => setStep(2)} />
)}
```

E `import { StepCustomer } from "@/features/booking/components/step-customer";`.

- [ ] **Step 3: Verificar manualmente**

Telefone existente → revela nome preenchido (editável). Telefone novo válido → revela campo nome vazio obrigatório. Botão só habilita com telefone válido + nome.

- [ ] **Step 4: Commit**

```bash
git add features/booking/components/step-customer.tsx app/agendar
git commit -m "feat(booking): passo 1 telefone primeiro com lookup"
```

---

### Task 15: Passo 2 — Serviço

**Files:**
- Create: `features/booking/components/step-service.tsx`
- Modify: `booking-wizard.tsx`

- [ ] **Step 1: Implementar**

```tsx
"use client";
import type { PublicService } from "@/features/booking/types";

export function StepService({
  services,
  selected,
  onSelect,
  onBack,
  onNext,
}: {
  services: PublicService[];
  selected: number | null;
  onSelect: (id: number) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-xl font-bold">Qual serviço deseja?</div>
        <div className="text-sm text-[#667085] mt-1">Escolha um dos serviços disponíveis</div>
      </div>
      <div className="flex flex-col gap-2.5">
        {services.map((s) => {
          const price = s.promotional_price ?? s.price;
          const isSel = selected === s.public_id;
          return (
            <button
              key={s.public_id}
              onClick={() => onSelect(s.public_id)}
              className={`text-left border-[1.5px] rounded-2xl p-3.5 bg-white transition ${
                isSel ? "border-[#6F2D5C] bg-[#F7EFF3] shadow-[0_0_0_3px_rgba(111,45,92,0.1)]" : "border-[#E7E1DC]"
              }`}
            >
              <div className="flex justify-between gap-2">
                <span className="text-sm font-semibold">{s.name}</span>
                <span className="text-sm font-bold text-[#6F2D5C] whitespace-nowrap">
                  R$ {price.toFixed(0)}
                </span>
              </div>
              {s.description && <p className="text-xs text-[#667085] mt-1.5">{s.description}</p>}
              <div className="flex gap-3 text-xs text-[#667085] mt-1.5">
                {s.category && <span>{s.category}</span>}
                <span>{s.duration_minutes} min</span>
              </div>
            </button>
          );
        })}
      </div>
      <div className="flex gap-2.5 mt-2">
        <button onClick={onBack} className="flex-1 min-h-[44px] rounded-full border-[1.5px] border-[#6F2D5C] text-[#6F2D5C] font-semibold">
          Voltar
        </button>
        <button disabled={!selected} onClick={onNext} className="flex-1 min-h-[44px] rounded-full bg-[#6F2D5C] text-white font-semibold disabled:opacity-40">
          Próximo
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Ligar no wizard**

```tsx
{step === 2 && (
  <StepService
    services={initialData.services}
    selected={state.serviceId}
    onSelect={(id) => patch({ serviceId: id })}
    onBack={() => setStep(1)}
    onNext={() => setStep(3)}
  />
)}
```

- [ ] **Step 3: Verificar manualmente** — cards renderizam, seleção destaca, Próximo só com serviço.

- [ ] **Step 4: Commit**

```bash
git add features/booking/components/step-service.tsx app/agendar
git commit -m "feat(booking): passo 2 seleção de serviço"
```

---

### Task 16: Passo 3 — Profissional + data + hora

**Files:**
- Create: `features/booking/components/step-professional-datetime.tsx`
- Modify: `booking-wizard.tsx`

Inclui card "Sem preferência" (employeeId = null). Dia: 7 pills a partir de hoje. Slots via `usePublicAvailability`; deduplicar por `start_time` (no modo sem preferência vários profissionais geram o mesmo horário). Ao selecionar slot, guardar `startTime` e — se sem preferência — o `employee_public_id` do slot.

- [ ] **Step 1: Implementar**

```tsx
"use client";
import { useMemo } from "react";
import type { PublicProfessional, PublicSlot } from "@/features/booking/types";
import { usePublicAvailability } from "@/features/booking/hooks/use-public-availability";
import type { BookingState } from "@/app/agendar/[salonId]/booking-wizard";

function next7Days(): { iso: string; name: string; num: number }[] {
  const names = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return { iso: d.toISOString().slice(0, 10), name: names[d.getDay()], num: d.getDate() };
  });
}

export function StepProfessionalDatetime({
  salonId,
  professionals,
  state,
  patch,
  onBack,
  onNext,
}: {
  salonId: string;
  professionals: PublicProfessional[];
  state: BookingState;
  patch: (p: Partial<BookingState>) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const days = useMemo(next7Days, []);
  const { data: slots = [], isFetching } = usePublicAvailability({
    salonId,
    serviceId: state.serviceId,
    employeeId: state.employeeId,
    date: state.date,
  });

  // dedupe por horário (modo sem preferência)
  const uniqueSlots = useMemo(() => {
    const map = new Map<string, PublicSlot>();
    for (const s of slots) {
      const key = new Date(s.start_time).toISOString();
      if (!map.has(key)) map.set(key, s);
    }
    return Array.from(map.values()).sort((a, b) => a.start_time.localeCompare(b.start_time));
  }, [slots]);

  const proSelected = (id: number | null) => state.employeeId === id;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-xl font-bold">Profissional e horário</div>
        <div className="text-sm text-[#667085] mt-1">Escolha quem atende e quando</div>
      </div>

      <div>
        <div className="text-[13px] font-semibold mb-2.5">Profissional</div>
        <div className="flex flex-col gap-2.5">
          <ProCard
            label="Sem preferência" sub="Qualquer profissional disponível"
            selected={proSelected(null)}
            onClick={() => patch({ employeeId: null, startTime: null })}
          />
          {professionals.map((p) => (
            <ProCard
              key={p.public_id} label={p.name} sub="Profissional"
              selected={proSelected(p.public_id)}
              onClick={() => patch({ employeeId: p.public_id, startTime: null })}
            />
          ))}
        </div>
      </div>

      <div>
        <div className="text-[13px] font-semibold mb-2.5">Data</div>
        <div className="flex gap-1.5 overflow-x-auto pb-2">
          {days.map((d) => {
            const sel = state.date === d.iso;
            return (
              <button
                key={d.iso}
                onClick={() => patch({ date: d.iso, startTime: null })}
                className={`flex flex-col items-center gap-1 min-w-[52px] p-2 rounded-xl border-[1.5px] ${
                  sel ? "border-[#6F2D5C] bg-[#6F2D5C] text-white" : "border-[#E7E1DC] bg-white"
                }`}
              >
                <span className={`text-[10px] uppercase ${sel ? "text-white/70" : "text-[#667085]"}`}>{d.name}</span>
                <span className="text-base font-bold">{d.num}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="text-[13px] font-semibold mb-2.5">Horário</div>
        {isFetching && <p className="text-xs text-[#667085]">Carregando horários...</p>}
        {!isFetching && state.date && uniqueSlots.length === 0 && (
          <p className="text-xs text-[#667085]">Sem horários para este dia.</p>
        )}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(70px,1fr))] gap-2">
          {uniqueSlots.map((s) => {
            const sel = state.startTime === s.start_time;
            const label = new Date(s.start_time).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
            return (
              <button
                key={s.start_time}
                onClick={() => patch({ startTime: s.start_time, employeeId: state.employeeId ?? s.employee_public_id })}
                className={`min-h-[44px] rounded-[10px] border-[1.5px] text-[13px] font-medium ${
                  sel ? "bg-[#6F2D5C] text-white border-[#6F2D5C]" : "bg-white border-[#E7E1DC]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex gap-2.5 mt-2">
        <button onClick={onBack} className="flex-1 min-h-[44px] rounded-full border-[1.5px] border-[#6F2D5C] text-[#6F2D5C] font-semibold">Voltar</button>
        <button disabled={!state.startTime} onClick={onNext} className="flex-1 min-h-[44px] rounded-full bg-[#6F2D5C] text-white font-semibold disabled:opacity-40">Próximo</button>
      </div>
    </div>
  );
}

function ProCard({ label, sub, selected, onClick }: { label: string; sub: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 text-left border-[1.5px] rounded-2xl p-3.5 bg-white ${
        selected ? "border-[#6F2D5C] bg-[#F7EFF3] shadow-[0_0_0_3px_rgba(111,45,92,0.1)]" : "border-[#E7E1DC]"
      }`}
    >
      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#6F2D5C] to-[#E96A8D] text-white flex items-center justify-center font-semibold">
        {label.slice(0, 1)}
      </div>
      <div>
        <div className="text-sm font-semibold">{label}</div>
        <div className="text-xs text-[#667085]">{sub}</div>
      </div>
    </button>
  );
}
```

> Nota: a UI mantém `employeeId = null` enquanto "sem preferência" estiver selecionado; ao escolher um slot nesse modo, fixa o `employee_public_id` daquele slot para a revisão/POST. Se o cliente trocar de profissional/data, `startTime` é resetado.

- [ ] **Step 2: Ligar no wizard**

```tsx
{step === 3 && (
  <StepProfessionalDatetime
    salonId={salonId}
    professionals={initialData.professionals}
    state={state}
    patch={patch}
    onBack={() => setStep(2)}
    onNext={() => setStep(4)}
  />
)}
```

- [ ] **Step 3: Verificar manualmente** — pills de dia, slots carregam da API, "sem preferência" mostra horários, seleção habilita Próximo.

- [ ] **Step 4: Commit**

```bash
git add features/booking/components/step-professional-datetime.tsx app/agendar
git commit -m "feat(booking): passo 3 profissional, data e horário"
```

---

### Task 17: Passo 4 — Revisão

**Files:**
- Create: `features/booking/components/step-review.tsx`
- Modify: `booking-wizard.tsx`

- [ ] **Step 1: Implementar**

```tsx
"use client";
import type { PublicSalonResponse } from "@/features/booking/types";
import type { BookingState } from "@/app/agendar/[salonId]/booking-wizard";

export function StepReview({
  data,
  state,
  onBack,
  onConfirm,
  submitting,
}: {
  data: PublicSalonResponse;
  state: BookingState;
  onBack: () => void;
  onConfirm: () => void;
  submitting: boolean;
}) {
  const service = data.services.find((s) => s.public_id === state.serviceId);
  const pro = data.professionals.find((p) => p.public_id === state.employeeId);
  const price = service ? (service.promotional_price ?? service.price) : 0;
  const start = state.startTime ? new Date(state.startTime) : null;

  const Row = ({ label, value }: { label: string; value: string }) => (
    <div className="flex justify-between py-2.5 border-b border-[#EFEAE4] text-sm last:border-0">
      <span className="text-[#667085]">{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-xl font-bold">Confirmar agendamento</div>
        <div className="text-sm text-[#667085] mt-1">Revise antes de enviar</div>
      </div>
      <div className="bg-white border border-[#E7E1DC] rounded-2xl p-4">
        <Row label="Cliente" value={state.customerName} />
        <Row label="Serviço" value={service?.name ?? "—"} />
        <Row label="Profissional" value={pro?.name ?? "Sem preferência"} />
        <Row label="Data" value={start ? start.toLocaleDateString("pt-BR") : "—"} />
        <Row label="Horário" value={start ? start.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "—"} />
        <Row label="Duração" value={`${service?.duration_minutes ?? 0} min`} />
        <div className="flex justify-between pt-3 mt-1 font-bold text-[#6F2D5C]">
          <span>Valor</span>
          <span>R$ {price.toFixed(2)}</span>
        </div>
      </div>
      <div className="flex gap-2.5">
        <button onClick={onBack} className="flex-1 min-h-[44px] rounded-full border-[1.5px] border-[#6F2D5C] text-[#6F2D5C] font-semibold">Voltar</button>
        <button disabled={submitting} onClick={onConfirm} className="flex-1 min-h-[44px] rounded-full bg-[#6F2D5C] text-white font-semibold disabled:opacity-40">
          {submitting ? "Enviando..." : "Confirmar"}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Ligar no wizard** (a confirmação real entra na Task 18, junto com Turnstile). Por ora:

```tsx
{step === 4 && (
  <StepReview data={initialData} state={state} onBack={() => setStep(3)} onConfirm={() => setStep(5)} submitting={false} />
)}
```

- [ ] **Step 3: Verificar manualmente** — revisão mostra todos os dados corretos.

- [ ] **Step 4: Commit**

```bash
git add features/booking/components/step-review.tsx app/agendar
git commit -m "feat(booking): passo 4 revisão"
```

---

### Task 18: Passo 5 — Turnstile + criação + sucesso

**Files:**
- Create: `features/booking/components/turnstile-widget.tsx`
- Create: `features/booking/components/step-success.tsx`
- Modify: `booking-wizard.tsx`

- [ ] **Step 1: Turnstile widget**

```tsx
"use client";
import Script from "next/script";
import { useEffect, useRef } from "react";

declare global {
  interface Window {
    turnstile?: { render: (el: HTMLElement, opts: { sitekey: string; callback: (t: string) => void }) => void };
  }
}

export function TurnstileWidget({ onToken }: { onToken: (t: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!;

  useEffect(() => {
    const id = setInterval(() => {
      if (window.turnstile && ref.current && !ref.current.dataset.rendered) {
        ref.current.dataset.rendered = "1";
        window.turnstile.render(ref.current, { sitekey: siteKey, callback: onToken });
        clearInterval(id);
      }
    }, 200);
    return () => clearInterval(id);
  }, [siteKey, onToken]);

  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />
      <div ref={ref} />
    </>
  );
}
```

- [ ] **Step 2: step-success.tsx**

```tsx
"use client";
import type { CreateBookingResponse } from "@/features/booking/types";

export function StepSuccess({ result, onFinish }: { result: CreateBookingResponse; onFinish: () => void }) {
  return (
    <div className="flex flex-col items-center text-center gap-2">
      <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mb-2">
        <svg viewBox="0 0 24 24" className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" strokeWidth={2}>
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </div>
      <div className="text-2xl font-bold">Solicitação enviada!</div>
      <p className="text-sm text-[#667085] leading-relaxed">
        Sua solicitação foi enviada ao salão <strong>{result.salon_name}</strong>. Você receberá a
        confirmação em breve.
      </p>
      <div className="w-full bg-[#F7EFF3] border border-[#E7E1DC] rounded-xl p-3.5 mt-2 text-sm">
        <div className="font-semibold">Protocolo</div>
        <div className="text-[#667085]">AGD-{result.public_id}</div>
      </div>
      <button onClick={onFinish} className="w-full min-h-[44px] rounded-full bg-[#6F2D5C]/10 text-[#6F2D5C] font-semibold mt-3">
        Fechar
      </button>
    </div>
  );
}
```

- [ ] **Step 3: Integrar criação no wizard**

Em `booking-wizard.tsx`, adicionar estado de token, resultado e a chamada. Trocar o `onConfirm` da Task 17 por um handler real e adicionar o passo 5:

```tsx
// imports
import { useCreatePublicBooking } from "@/features/booking/hooks/use-create-public-booking";
import { TurnstileWidget } from "@/features/booking/components/turnstile-widget";
import { StepSuccess } from "@/features/booking/components/step-success";
import { toast } from "sonner";
import type { CreateBookingResponse } from "@/features/booking/types";

// dentro do componente:
const [token, setToken] = useState("");
const [result, setResult] = useState<CreateBookingResponse | null>(null);
const create = useCreatePublicBooking();

async function handleConfirm() {
  if (!token) { toast.error("Confirme que você não é um robô."); return; }
  try {
    const r = await create.mutateAsync({
      salonId,
      customer: { name: state.customerName, phone: state.phone },
      service_id: state.serviceId!,
      employee_id: state.employeeId, // null => sem preferência
      start_time: state.startTime!,
      turnstileToken: token,
    });
    setResult(r);
    setStep(5);
  } catch (e) {
    if ((e as Error).message === "slot_taken") {
      toast.error("Esse horário acabou de ser ocupado. Escolha outro.");
      setStep(3);
    } else {
      toast.error("Não foi possível enviar. Tente novamente.");
    }
  }
}
```

No passo 4, renderizar o Turnstile e usar `handleConfirm`:

```tsx
{step === 4 && (
  <div className="flex flex-col gap-4">
    <StepReview data={initialData} state={state} onBack={() => setStep(3)} onConfirm={handleConfirm} submitting={create.isPending} />
    <TurnstileWidget onToken={setToken} />
  </div>
)}
{step === 5 && result && (
  <StepSuccess result={result} onFinish={() => { window.location.reload(); }} />
)}
```

- [ ] **Step 4: Verificar manualmente (fluxo feliz)**

Com test keys do Turnstile, percorrer os 5 passos → POST cria `Pendente`, tela de sucesso mostra "Solicitação enviada ao salão {nome}" + protocolo. Conferir no banco que o appointment existe com `status='Pendente'`.

- [ ] **Step 5: Commit**

```bash
git add features/booking/components/turnstile-widget.tsx features/booking/components/step-success.tsx app/agendar
git commit -m "feat(booking): passo 5 Turnstile, criação e tela de sucesso"
```

---

### Task 19: Gate de responsividade

**Files:**
- Modify: componentes de `features/booking/` conforme necessário

- [ ] **Step 1: Validar 320 / 768 / 1024px**

No dev, abrir DevTools responsivo. Conferir: sem overflow horizontal; slot-grid se adapta; pills de dia roláveis; botões e inputs ≥ 44px de altura; texto legível.

- [ ] **Step 2: Ajustar o que falhar**

Aplicar correções de classes Tailwind conforme `lumy-design-system/project/RESPONSIVIDADE.md`. Tabelas viram cards no mobile (não há tabela aqui — confirmar).

- [ ] **Step 3: Commit (se houve ajuste)**

```bash
git add features/booking
git commit -m "fix(booking): ajustes de responsividade do wizard"
```

---

## Auto-review do plano (preenchido pelo autor)

- **Cobertura da spec:** página pública (T13), telefone-primeiro+lookup (T3,T10,T14), serviços ativos (T2,T9,T15), profissional + "sem preferência" (T4,T5,T16), disponibilidade real (T4,T11,T16), revisão (T17), criação Pendente + sucesso "enviado ao salão" (T5,T12,T18), modelo C RPC security definer + grants anon (T1–T6), Turnstile (T8,T12,T18), rate-limit (T8,T10,T12), privacidade/isolamento cross-tenant (testes T2–T6), responsividade (T19). ✓
- **Fora de escopo confirmado:** notificação ao salão (Peça B) e WhatsApp staff (Peça C) — não há tasks aqui, correto.
- **Schema verificado contra o banco:** tabela `categories` existe; `salons.status='active'`; `appointments.public_id` é IDENTITY (auto-gerado). Sem pendências de schema.

## Handoff de execução

Plano salvo. Recomendo execução **subagent-driven** (um subagente por task, review entre tasks), começando pela Fase 1 (fundação de segurança no banco).
