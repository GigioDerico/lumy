-- Scope dashboard "Atendimentos" (total_sales) to the current month.
-- Previously counted all-time Finalizado appointments, which made the
-- overview card show the lifetime total instead of the current month.
-- Mirrors the revenue_this_month logic (timezone America/Sao_Paulo).

CREATE OR REPLACE FUNCTION public.get_dashboard_metrics(
  p_salon_id uuid,
  p_birthday_period text DEFAULT 'week'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_total_sales      bigint;
  v_total_revenue    bigint;
  v_total_services   bigint;
  v_total_customers  bigint;
  v_revenue_method   jsonb;
  v_today_appts      jsonb;
  v_top_services     jsonb;
  v_birthdays        jsonb;
  v_rev_month        bigint;
  v_rev_week         bigint;
  v_rev_today        bigint;
  v_today            date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_start_date       date;
  v_end_date         date;
  v_year             integer := EXTRACT(YEAR FROM (now() AT TIME ZONE 'America/Sao_Paulo'))::integer;
  v_is_leap_year     boolean;
BEGIN
  v_start_date := CASE
    WHEN p_birthday_period = 'today' THEN v_today
    ELSE v_today - (EXTRACT(ISODOW FROM v_today)::integer - 1)
  END;
  v_end_date := CASE
    WHEN p_birthday_period = 'today' THEN v_today
    ELSE v_start_date + 6
  END;
  v_is_leap_year := mod(v_year, 4) = 0 AND (mod(v_year, 100) <> 0 OR mod(v_year, 400) = 0);

  -- Atendimentos finalizados do MÊS ATUAL (antes era all-time).
  SELECT COUNT(*) INTO v_total_sales
  FROM public.appointments
  WHERE status = 'Finalizado'
    AND salon_id = p_salon_id
    AND deleted_at IS NULL
    AND DATE_TRUNC('month', timezone('America/Sao_Paulo', start_time)) =
        DATE_TRUNC('month', NOW() AT TIME ZONE 'America/Sao_Paulo');

  SELECT COALESCE(SUM(total_amount), 0) INTO v_total_revenue
  FROM public.cashier_tickets
  WHERE is_paid = true
    AND salon_id = p_salon_id
    AND deleted_at IS NULL;

  SELECT COUNT(*) INTO v_total_services
  FROM public.services
  WHERE salon_id = p_salon_id
    AND deleted_at IS NULL;

  SELECT COUNT(*) INTO v_total_customers
  FROM public.customers
  WHERE salon_id = p_salon_id
    AND deleted_at IS NULL;

  SELECT COALESCE(jsonb_object_agg(payment_method, amount_cents), '{}'::jsonb)
  INTO v_revenue_method
  FROM (
    SELECT payment_method, SUM(total_amount) AS amount_cents
    FROM public.cashier_tickets
    WHERE is_paid = true
      AND salon_id = p_salon_id
      AND DATE(timezone('America/Sao_Paulo', close_time)) =
          CURRENT_DATE AT TIME ZONE 'America/Sao_Paulo'
      AND deleted_at IS NULL
    GROUP BY payment_method
  ) sub;

  SELECT jsonb_build_object(
    'total',     COUNT(*),
    'confirmed', COUNT(*) FILTER (WHERE status = 'Confirmado'),
    'pending',   COUNT(*) FILTER (WHERE status = 'Pendente'),
    'completed', COUNT(*) FILTER (WHERE status = 'Finalizado')
  ) INTO v_today_appts
  FROM public.appointments
  WHERE salon_id = p_salon_id
    AND DATE(timezone('America/Sao_Paulo', start_time)) =
        CURRENT_DATE AT TIME ZONE 'America/Sao_Paulo'
    AND deleted_at IS NULL;

  WITH ranked AS (
    SELECT
      a.service_id,
      COUNT(a.id)                          AS cnt,
      COALESCE(SUM(ct.total_amount), 0)    AS revenue_cents
    FROM public.appointments a
    LEFT JOIN public.cashier_tickets ct
      ON ct.appointment_id = a.id
      AND ct.is_paid = true
      AND ct.deleted_at IS NULL
    WHERE a.status = 'Finalizado'
      AND a.salon_id = p_salon_id
      AND a.deleted_at IS NULL
    GROUP BY a.service_id
    ORDER BY cnt DESC
    LIMIT 10
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id',      s.id,
        'name',    s.name,
        'count',   r.cnt,
        'revenue', r.revenue_cents
      ) ORDER BY r.cnt DESC
    ),
    '[]'::jsonb
  ) INTO v_top_services
  FROM ranked r
  JOIN public.services s ON s.id = r.service_id AND s.deleted_at IS NULL;

  SELECT COALESCE(jsonb_agg(row_data ORDER BY row_data->>'occurrence_date', row_data->>'name'), '[]'::jsonb)
    INTO v_birthdays
  FROM (
    SELECT jsonb_build_object(
      'id',              c.id,
      'name',            c.name,
      'email',           c.email,
      'phone',           c.phone,
      'birth_day',       c.birth_day,
      'birth_month',     c.birth_month,
      'birth_year',      c.birth_year,
      'occurrence_date', occurrence_date
    ) AS row_data
    FROM (
      SELECT
        c.*,
        make_date(
          v_year,
          c.birth_month,
          CASE
            WHEN c.birth_month = 2 AND c.birth_day = 29 AND NOT v_is_leap_year THEN 28
            ELSE c.birth_day
          END
        ) AS occurrence_date
      FROM public.customers c
      WHERE c.salon_id = p_salon_id
        AND c.deleted_at IS NULL
        AND c.birth_day IS NOT NULL
        AND c.birth_month IS NOT NULL
    ) c
    WHERE c.occurrence_date BETWEEN v_start_date AND v_end_date
    ORDER BY c.occurrence_date, c.name
  ) sub;

  SELECT COALESCE(SUM(total_amount), 0) INTO v_rev_month
  FROM public.cashier_tickets
  WHERE is_paid = true
    AND salon_id = p_salon_id
    AND DATE_TRUNC('month', timezone('America/Sao_Paulo', close_time)) =
        DATE_TRUNC('month', NOW() AT TIME ZONE 'America/Sao_Paulo')
    AND deleted_at IS NULL;

  SELECT COALESCE(SUM(total_amount), 0) INTO v_rev_week
  FROM public.cashier_tickets
  WHERE is_paid = true
    AND salon_id = p_salon_id
    AND DATE_TRUNC('week', timezone('America/Sao_Paulo', close_time)) =
        DATE_TRUNC('week', NOW() AT TIME ZONE 'America/Sao_Paulo')
    AND deleted_at IS NULL;

  SELECT COALESCE(SUM(total_amount), 0) INTO v_rev_today
  FROM public.cashier_tickets
  WHERE is_paid = true
    AND salon_id = p_salon_id
    AND DATE(timezone('America/Sao_Paulo', close_time)) =
        CURRENT_DATE AT TIME ZONE 'America/Sao_Paulo'
    AND deleted_at IS NULL;

  RETURN jsonb_build_object(
    'total_sales',                     v_total_sales,
    'total_revenue_cents',             v_total_revenue,
    'total_services',                  v_total_services,
    'total_customers',                 v_total_customers,
    'revenue_by_payment_method_cents', v_revenue_method,
    'today_appointments',              v_today_appts,
    'top_services_cents',              v_top_services,
    'birthdays',                       v_birthdays,
    'revenue_this_month_cents',        v_rev_month,
    'revenue_this_week_cents',         v_rev_week,
    'revenue_today_cents',             v_rev_today
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_dashboard_metrics(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_dashboard_metrics(uuid, text) TO service_role;
