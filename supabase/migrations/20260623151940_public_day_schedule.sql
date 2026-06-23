-- Agendamento público (Peça A) — visualização em timeline do dia.
-- public_get_day_schedule: grade do dia (passo 30min) com status por célula.
--   employee específico  -> rows free/busy/unavailable (timeline completa)
--   employee = -1 (sem preferência) -> só rows 'free' agregadas (não expõe ocupação de terceiros)
-- Privacidade: blocos ocupados NÃO carregam cliente/serviço; só o status.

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
  v_day_start timestamptz := (p_date::text || ' 09:00:00-03')::timestamptz;
  v_day_end   timestamptz := (p_date::text || ' 18:00:00-03')::timestamptz;
  v_step interval := interval '30 minutes';
  v_rows jsonb := '[]'::jsonb;
  v_cursor timestamptz;
  v_cell_end timestamptz;
  v_svc_end timestamptz;
  v_overlap boolean;
  v_fits boolean;
  v_emp_id uuid;
  v_emp_pub bigint;
begin
  if not exists (select 1 from public.salons where id = p_salon and status = 'active') then
    return jsonb_build_object('service_minutes', 0, 'step_minutes', 30, 'rows', '[]'::jsonb);
  end if;

  select duration_minutes into v_duration
  from public.services
  where salon_id = p_salon and public_id = p_service and deleted_at is null and active = true;
  if v_duration is null then
    return jsonb_build_object('service_minutes', 0, 'step_minutes', 30, 'rows', '[]'::jsonb);
  end if;

  if p_employee = -1 then
    -- sem preferência: só células livres agregadas (1 profissional livre por horário)
    v_cursor := v_day_start;
    while v_cursor + (v_duration || ' minutes')::interval <= v_day_end loop
      v_svc_end := v_cursor + (v_duration || ' minutes')::interval;
      select e.id, e.public_id into v_emp_id, v_emp_pub
      from public.employees e
      where e.salon_id = p_salon and e.deleted_at is null
        and not exists (
          select 1 from public.appointments a
          where a.salon_id = p_salon and a.employee_id = e.id and a.deleted_at is null
            and a.status <> 'Cancelado' and a.start_time < v_svc_end and a.end_time > v_cursor
        )
      order by e.public_id
      limit 1;
      if v_emp_id is not null then
        v_rows := v_rows || jsonb_build_object('start_time', v_cursor, 'status', 'free', 'employee_public_id', v_emp_pub);
      end if;
      v_cursor := v_cursor + v_step;
    end loop;
  else
    select id, public_id into v_emp_id, v_emp_pub from public.employees
    where salon_id = p_salon and public_id = p_employee and deleted_at is null;
    if v_emp_id is null then
      return jsonb_build_object('service_minutes', v_duration, 'step_minutes', 30, 'rows', '[]'::jsonb);
    end if;

    v_cursor := v_day_start;
    while v_cursor < v_day_end loop
      v_cell_end := v_cursor + v_step;
      v_svc_end := v_cursor + (v_duration || ' minutes')::interval;

      select exists (
        select 1 from public.appointments a
        where a.salon_id = p_salon and a.employee_id = v_emp_id and a.deleted_at is null
          and a.status <> 'Cancelado' and a.start_time < v_cell_end and a.end_time > v_cursor
      ) into v_overlap;

      if v_overlap then
        v_rows := v_rows || jsonb_build_object('start_time', v_cursor, 'status', 'busy');
      else
        if v_svc_end <= v_day_end then
          select not exists (
            select 1 from public.appointments a
            where a.salon_id = p_salon and a.employee_id = v_emp_id and a.deleted_at is null
              and a.status <> 'Cancelado' and a.start_time < v_svc_end and a.end_time > v_cursor
          ) into v_fits;
        else
          v_fits := false;
        end if;

        if v_fits then
          v_rows := v_rows || jsonb_build_object('start_time', v_cursor, 'status', 'free', 'employee_public_id', v_emp_pub);
        else
          v_rows := v_rows || jsonb_build_object('start_time', v_cursor, 'status', 'unavailable');
        end if;
      end if;

      v_cursor := v_cursor + v_step;
    end loop;
  end if;

  return jsonb_build_object('service_minutes', v_duration, 'step_minutes', 30, 'rows', v_rows);
end;
$$;

revoke all on function public.public_get_day_schedule(uuid, bigint, bigint, date) from public, anon;
grant execute on function public.public_get_day_schedule(uuid, bigint, bigint, date) to service_role;
