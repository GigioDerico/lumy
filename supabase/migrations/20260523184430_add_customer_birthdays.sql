ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS birth_day smallint,
  ADD COLUMN IF NOT EXISTS birth_month smallint,
  ADD COLUMN IF NOT EXISTS birth_year smallint;

ALTER TABLE public.customers
  DROP CONSTRAINT IF EXISTS customers_birthday_complete_check,
  ADD CONSTRAINT customers_birthday_complete_check
  CHECK (
    (birth_day IS NULL AND birth_month IS NULL AND birth_year IS NULL)
    OR (
      birth_day IS NOT NULL
      AND birth_month IS NOT NULL
      AND birth_month BETWEEN 1 AND 12
      AND birth_day BETWEEN 1 AND CASE
        WHEN birth_month = 2 THEN 29
        WHEN birth_month IN (4, 6, 9, 11) THEN 30
        ELSE 31
      END
      AND (birth_year IS NULL OR birth_year BETWEEN 1900 AND 2100)
      AND NOT (
        birth_year IS NOT NULL
        AND birth_month = 2
        AND birth_day = 29
        AND NOT (
          mod(birth_year, 4) = 0
          AND (mod(birth_year, 100) <> 0 OR mod(birth_year, 400) = 0)
        )
      )
    )
  );

CREATE INDEX IF NOT EXISTS customers_birthday_idx
  ON public.customers (salon_id, birth_month, birth_day)
  WHERE deleted_at IS NULL AND birth_day IS NOT NULL AND birth_month IS NOT NULL;

CREATE OR REPLACE FUNCTION public.get_customers_list(
  p_salon_id uuid,
  p_search   text,
  p_limit    integer,
  p_offset   integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_search text := CASE WHEN p_search = '' THEN NULL ELSE '%' || p_search || '%' END;
  v_total  bigint;
  v_rows   jsonb;
BEGIN
  SELECT COUNT(*)
    INTO v_total
    FROM public.customers c
   WHERE c.salon_id   = p_salon_id
     AND c.deleted_at IS NULL
     AND (
       v_search IS NULL
       OR c.name  ILIKE v_search
       OR c.email ILIKE v_search
       OR c.phone ILIKE v_search
     );

  SELECT jsonb_agg(row_data ORDER BY (row_data->>'created_at') DESC)
    INTO v_rows
    FROM (
      SELECT jsonb_build_object(
        'id',                 c.id,
        'name',               c.name,
        'email',              c.email,
        'phone',              c.phone,
        'birth_day',          c.birth_day,
        'birth_month',        c.birth_month,
        'birth_year',         c.birth_year,
        'preferences',        c.preferences,
        'created_at',         c.created_at,
        'total_appointments', COUNT(a.id) FILTER (WHERE a.deleted_at IS NULL),
        'last_appointment',   MAX(a.end_time) FILTER (WHERE a.status = 'Finalizado'),
        'total_spent',        COALESCE(
                                SUM(ct.total_amount) FILTER (
                                  WHERE ct.is_paid = true AND ct.deleted_at IS NULL
                                ),
                                0
                              )
      ) AS row_data
        FROM public.customers c
   LEFT JOIN public.appointments    a  ON a.customer_id = c.id
   LEFT JOIN public.cashier_tickets ct ON ct.customer_id = c.id
       WHERE c.salon_id   = p_salon_id
         AND c.deleted_at IS NULL
         AND (
           v_search IS NULL
           OR c.name  ILIKE v_search
           OR c.email ILIKE v_search
           OR c.phone ILIKE v_search
         )
    GROUP BY c.id
    ORDER BY c.created_at DESC
       LIMIT p_limit OFFSET p_offset
    ) sub;

  RETURN jsonb_build_object(
    'customers',   COALESCE(v_rows, '[]'::jsonb),
    'total_count', v_total
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_customer_detail(
  p_customer_id uuid,
  p_salon_id    uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer jsonb;
  v_metrics  jsonb;
  v_history  jsonb;
BEGIN
  SELECT jsonb_build_object(
    'id',          c.id,
    'name',        c.name,
    'email',       c.email,
    'phone',       c.phone,
    'birth_day',   c.birth_day,
    'birth_month', c.birth_month,
    'birth_year',  c.birth_year,
    'preferences', c.preferences,
    'created_at',  c.created_at
  ) INTO v_customer
  FROM public.customers c
  WHERE c.id        = p_customer_id
    AND c.salon_id  = p_salon_id
    AND c.deleted_at IS NULL;

  IF v_customer IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'total_appointments', COUNT(a.id) FILTER (WHERE a.deleted_at IS NULL),
    'total_spent',        COALESCE(
                            SUM(ct.total_amount) FILTER (
                              WHERE ct.is_paid = true AND ct.deleted_at IS NULL
                            ),
                            0
                          ),
    'last_appointment',   MAX(a.start_time) FILTER (
                            WHERE a.status = 'Finalizado' AND a.deleted_at IS NULL
                          )
  ) INTO v_metrics
  FROM public.appointments a
  LEFT JOIN public.cashier_tickets ct ON ct.appointment_id = a.id
  WHERE a.customer_id = p_customer_id
    AND a.salon_id    = p_salon_id;

  SELECT COALESCE(jsonb_agg(row_data ORDER BY (row_data->>'date') DESC), '[]'::jsonb)
    INTO v_history
  FROM (
    SELECT jsonb_build_object(
      'id',            a.id,
      'service_name',  s.name,
      'employee_name', e.name,
      'date',          a.start_time,
      'price',         COALESCE(ct.total_amount, s.price),
      'status',        a.status
    ) AS row_data
    FROM public.appointments a
    LEFT JOIN public.services        s  ON s.id  = a.service_id
    LEFT JOIN public.employees       e  ON e.id  = a.employee_id
    LEFT JOIN public.cashier_tickets ct ON ct.appointment_id = a.id
    WHERE a.customer_id = p_customer_id
      AND a.salon_id    = p_salon_id
      AND a.status      = 'Finalizado'
      AND a.deleted_at  IS NULL
    ORDER BY a.start_time DESC
    LIMIT 50
  ) sub;

  RETURN v_customer || v_metrics || jsonb_build_object('service_history', v_history);
END;
$$;

DROP FUNCTION IF EXISTS public.get_dashboard_metrics(uuid);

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

  SELECT COUNT(*) INTO v_total_sales
  FROM public.appointments
  WHERE status = 'Finalizado'
    AND salon_id = p_salon_id
    AND deleted_at IS NULL;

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
