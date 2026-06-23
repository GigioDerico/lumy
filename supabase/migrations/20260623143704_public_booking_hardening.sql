-- Hardening do agendamento público (Peça A) — pós code review:
-- (#2) trava o race de double-booking com advisory lock por (profissional, horário)
-- (#5) valida salão ativo no create_booking e na availability

-- ── public_create_booking: + salão ativo + advisory lock anti-race ──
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
  -- salão deve existir e estar ativo
  if not exists (select 1 from public.salons where id = p_salon and status = 'active') then
    raise exception 'salon_not_found' using errcode = 'P0002';
  end if;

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

  -- (#2) serializa concorrência para o mesmo profissional+horário; lock liberado no commit.
  -- Sob READ COMMITTED, a verificação de conflito abaixo passa a enxergar inserts já commitados.
  perform pg_advisory_xact_lock(hashtextextended(v_employee_id::text || '|' || p_start::text, 0));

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

-- ── public_get_availability: + salão ativo (retorna vazio se inativo) ──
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
  if not exists (select 1 from public.salons where id = p_salon and status = 'active') then
    return '[]'::jsonb;
  end if;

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
  end loop;

  return v_result;
end;
$$;
