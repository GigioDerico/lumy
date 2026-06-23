-- Parâmetros de agendamento por salão: dias/horários disponíveis + antecedência máxima.
-- Tabelas de config, seed dos salões existentes, helper de blocos do dia, e reescrita
-- das RPCs públicas para respeitar a configuração (com fallback Seg–Sáb 09–18).

-- ── Tabelas ──
create table if not exists public.salon_business_hours (
  salon_id uuid not null references public.salons(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6), -- 0=Dom ... 6=Sáb
  is_open boolean not null default false,
  block1_start time,
  block1_end time,
  block2_start time,
  block2_end time,
  primary key (salon_id, weekday)
);

create table if not exists public.salon_booking_settings (
  salon_id uuid primary key references public.salons(id) on delete cascade,
  max_advance_days int not null default 60 check (max_advance_days between 1 and 365)
);

alter table public.salon_business_hours enable row level security;
alter table public.salon_booking_settings enable row level security;

-- ── Seed dos salões existentes (Seg–Sáb 09–18, Dom fechado; horizonte 60) ──
insert into public.salon_business_hours (salon_id, weekday, is_open, block1_start, block1_end)
select s.id, d.wd,
  case when d.wd between 1 and 6 then true else false end,
  case when d.wd between 1 and 6 then time '09:00' else null end,
  case when d.wd between 1 and 6 then time '18:00' else null end
from public.salons s
cross join (select generate_series(0,6) as wd) d
on conflict (salon_id, weekday) do nothing;

insert into public.salon_booking_settings (salon_id, max_advance_days)
select id, 60 from public.salons
on conflict (salon_id) do nothing;

-- ── Helper: blocos (em minutos a partir da meia-noite) do dia para um salão ──
-- Fallback Seg–Sáb 09–18 quando o salão não tem nenhuma config.
create or replace function public._salon_day_blocks(p_salon uuid, p_weekday int)
returns table(start_min int, end_min int)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (select 1 from public.salon_business_hours where salon_id = p_salon) then
    if p_weekday between 1 and 6 then
      return query select 540, 1080; -- 09:00–18:00
    end if;
    return;
  end if;

  return query
    select x.s::int, x.e::int from (
      select extract(hour from block1_start) * 60 + extract(minute from block1_start) as s,
             extract(hour from block1_end) * 60 + extract(minute from block1_end) as e
      from public.salon_business_hours
      where salon_id = p_salon and weekday = p_weekday and is_open
        and block1_start is not null and block1_end is not null
      union all
      select extract(hour from block2_start) * 60 + extract(minute from block2_start),
             extract(hour from block2_end) * 60 + extract(minute from block2_end)
      from public.salon_business_hours
      where salon_id = p_salon and weekday = p_weekday and is_open
        and block2_start is not null and block2_end is not null
    ) x
    order by x.s;
end;
$$;

-- ── public_get_day_schedule: usa os blocos configurados do dia ──
create or replace function public.public_get_day_schedule(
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
  v_weekday int := extract(dow from p_date)::int;
  v_midnight timestamptz := (p_date::text || ' 00:00:00-03')::timestamptz;
  v_step int := 30;
  v_result jsonb := '[]'::jsonb;
  blk record;
  emp record;
  v_cur int;
  v_cell_start timestamptz;
  v_cell_end timestamptz;
  v_svc_end timestamptz;
  v_block_end_ts timestamptz;
  v_busy boolean;
  v_fits boolean;
begin
  if not exists (select 1 from public.salons where id = p_salon and status = 'active') then
    return jsonb_build_object('service_minutes', 0, 'step_minutes', v_step, 'rows', '[]'::jsonb);
  end if;

  select duration_minutes into v_duration
  from public.services
  where salon_id = p_salon and public_id = p_service and deleted_at is null and active = true;
  if v_duration is null then
    return jsonb_build_object('service_minutes', 0, 'step_minutes', v_step, 'rows', '[]'::jsonb);
  end if;

  if p_employee = -1 then
    -- sem preferência: só células livres agregadas
    for blk in select * from public._salon_day_blocks(p_salon, v_weekday) loop
      v_cur := blk.start_min;
      v_block_end_ts := v_midnight + (blk.end_min || ' minutes')::interval;
      while v_cur + v_duration <= blk.end_min loop
        v_cell_start := v_midnight + (v_cur || ' minutes')::interval;
        v_svc_end := v_cell_start + (v_duration || ' minutes')::interval;
        if exists (
          select 1 from public.employees e
          where e.salon_id = p_salon and e.deleted_at is null
            and not exists (
              select 1 from public.appointments a
              where a.salon_id = p_salon and a.employee_id = e.id and a.deleted_at is null
                and a.status <> 'Cancelado' and a.start_time < v_svc_end and a.end_time > v_cell_start
            )
        ) then
          v_result := v_result || jsonb_build_object(
            'start_time', v_cell_start,
            'status', 'free',
            'employee_public_id', (
              select e.public_id from public.employees e
              where e.salon_id = p_salon and e.deleted_at is null
                and not exists (
                  select 1 from public.appointments a
                  where a.salon_id = p_salon and a.employee_id = e.id and a.deleted_at is null
                    and a.status <> 'Cancelado' and a.start_time < v_svc_end and a.end_time > v_cell_start
                )
              order by e.public_id limit 1
            )
          );
        end if;
        v_cur := v_cur + v_step;
      end loop;
    end loop;
  else
    declare v_emp_id uuid; v_emp_pub bigint;
    begin
      select id, public_id into v_emp_id, v_emp_pub from public.employees
      where salon_id = p_salon and public_id = p_employee and deleted_at is null;
      if v_emp_id is null then
        return jsonb_build_object('service_minutes', v_duration, 'step_minutes', v_step, 'rows', '[]'::jsonb);
      end if;

      for blk in select * from public._salon_day_blocks(p_salon, v_weekday) loop
        v_cur := blk.start_min;
        while v_cur < blk.end_min loop
          v_cell_start := v_midnight + (v_cur || ' minutes')::interval;
          v_cell_end := v_cell_start + (v_step || ' minutes')::interval;
          v_svc_end := v_cell_start + (v_duration || ' minutes')::interval;

          select exists (
            select 1 from public.appointments a
            where a.salon_id = p_salon and a.employee_id = v_emp_id and a.deleted_at is null
              and a.status <> 'Cancelado' and a.start_time < v_cell_end and a.end_time > v_cell_start
          ) into v_busy;

          if v_busy then
            v_result := v_result || jsonb_build_object('start_time', v_cell_start, 'status', 'busy');
          else
            if v_cur + v_duration <= blk.end_min then
              select not exists (
                select 1 from public.appointments a
                where a.salon_id = p_salon and a.employee_id = v_emp_id and a.deleted_at is null
                  and a.status <> 'Cancelado' and a.start_time < v_svc_end and a.end_time > v_cell_start
              ) into v_fits;
            else
              v_fits := false;
            end if;
            if v_fits then
              v_result := v_result || jsonb_build_object('start_time', v_cell_start, 'status', 'free', 'employee_public_id', v_emp_pub);
            else
              v_result := v_result || jsonb_build_object('start_time', v_cell_start, 'status', 'unavailable');
            end if;
          end if;
          v_cur := v_cur + v_step;
        end loop;
      end loop;
    end;
  end if;

  return jsonb_build_object('service_minutes', v_duration, 'step_minutes', v_step, 'rows', v_result);
end;
$$;

-- ── public_create_booking: valida bloco aberto + horizonte configurado ──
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
  v_local timestamp := (p_start at time zone 'America/Sao_Paulo');
  v_weekday int := extract(dow from v_local)::int;
  v_start_min int := (extract(hour from v_local) * 60 + extract(minute from v_local))::int;
  v_max int;
begin
  if not exists (select 1 from public.salons where id = p_salon and status = 'active') then
    raise exception 'salon_not_found' using errcode = 'P0002';
  end if;

  select id, duration_minutes into v_service_id, v_duration
  from public.services
  where salon_id = p_salon and public_id = p_service and deleted_at is null and active = true;
  if v_service_id is null then
    raise exception 'service_not_found' using errcode = 'P0002';
  end if;
  if p_start < now() then
    raise exception 'start_in_past' using errcode = '22023';
  end if;

  select coalesce(max_advance_days, 60) into v_max from public.salon_booking_settings where salon_id = p_salon;
  v_max := coalesce(v_max, 60);
  if p_start > now() + (v_max || ' days')::interval then
    raise exception 'start_too_far' using errcode = '22023';
  end if;

  -- dentro de um bloco aberto do dia (início e fim do serviço cabem no bloco)
  if not exists (
    select 1 from public._salon_day_blocks(p_salon, v_weekday) b
    where v_start_min >= b.start_min and (v_start_min + v_duration) <= b.end_min
  ) then
    raise exception 'outside_business_hours' using errcode = '22023';
  end if;

  v_end := p_start + (v_duration || ' minutes')::interval;

  select id into v_customer_id from public.customers
  where salon_id = p_salon and public._normalize_phone(phone) = v_phone and deleted_at is null
  limit 1;
  if v_customer_id is null then
    insert into public.customers (salon_id, name, phone)
    values (p_salon, p_name, v_phone)
    returning id into v_customer_id;
  end if;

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

  perform pg_advisory_xact_lock(hashtextextended(v_employee_id::text || '|' || p_start::text, 0));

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

-- ── public_get_salon: inclui config de agendamento para a UI montar o seletor ──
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

grant execute on function public._salon_day_blocks(uuid, int) to service_role;
