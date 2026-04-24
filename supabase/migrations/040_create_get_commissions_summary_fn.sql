DROP FUNCTION IF EXISTS public.get_commissions_summary(uuid, date, date, text);

CREATE OR REPLACE FUNCTION public.get_commissions_summary(
  p_salon_id uuid,
  p_from date,
  p_to date,
  p_period text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sp_today date := (NOW() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_period text := lower(trim(coalesce(p_period, '')));
  v_period_output text := 'all';
  v_from date;
  v_to date;
  v_commissions jsonb := '[]'::jsonb;
  v_total_commissions_cents integer := 0;
  v_total_paid_cents integer := 0;
  v_total_pending_cents integer := 0;
BEGIN
  IF p_from IS NOT NULL AND p_to IS NOT NULL THEN
    v_from := p_from;
    v_to := p_to;
    IF v_period IN ('day', 'week', 'month', 'all') THEN
      v_period_output := v_period;
    ELSE
      v_period_output := 'all';
    END IF;
  ELSIF p_from IS NULL AND p_to IS NULL THEN
    IF v_period = '' OR v_period = 'all' THEN
      v_from := DATE '1900-01-01';
      v_to := v_sp_today;
      v_period_output := 'all';
    ELSIF v_period = 'day' THEN
      v_from := v_sp_today;
      v_to := v_sp_today;
      v_period_output := 'day';
    ELSIF v_period = 'week' THEN
      v_from := date_trunc('week', NOW() AT TIME ZONE 'America/Sao_Paulo')::date;
      v_to := v_from + 6;
      v_period_output := 'week';
    ELSIF v_period = 'month' THEN
      v_from := date_trunc('month', NOW() AT TIME ZONE 'America/Sao_Paulo')::date;
      v_to := (v_from + INTERVAL '1 month - 1 day')::date;
      v_period_output := 'month';
    ELSE
      RETURN jsonb_build_object('status', 'invalid_period');
    END IF;
  ELSE
    RETURN jsonb_build_object('status', 'invalid_period');
  END IF;

  IF v_from > v_to THEN
    RETURN jsonb_build_object('status', 'invalid_period');
  END IF;

  WITH active_employees AS (
    SELECT e.id, e.public_id, e.name
    FROM public.employees e
    WHERE e.salon_id = p_salon_id
      AND e.deleted_at IS NULL
  ),
  commissions_by_employee AS (
    SELECT
      cti.employee_id,
      COUNT(cti.id)::integer AS services_count,
      COALESCE(
        SUM(ROUND(cti.price::numeric * (COALESCE(s.commission_rate, 0)::numeric / 100.0))),
        0
      )::integer AS total_commission_cents
    FROM public.cashier_ticket_items cti
    JOIN public.cashier_tickets ct
      ON ct.id = cti.cashier_ticket_id
     AND ct.salon_id = p_salon_id
    JOIN public.services s
      ON s.id = cti.service_id
     AND s.salon_id = p_salon_id
    WHERE cti.salon_id = p_salon_id
      AND cti.deleted_at IS NULL
      AND ct.deleted_at IS NULL
      AND ct.is_paid = true
      AND ct.close_time IS NOT NULL
      AND DATE(timezone('America/Sao_Paulo', ct.close_time)) BETWEEN v_from AND v_to
    GROUP BY cti.employee_id
  ),
  advances_by_employee AS (
    SELECT
      ea.employee_id,
      COALESCE(SUM(ea.amount), 0)::integer AS advances_cents
    FROM public.employee_advances ea
    WHERE ea.salon_id = p_salon_id
      AND ea.status = 'approved'
      AND ea.paid_at IS NOT NULL
      AND DATE(timezone('America/Sao_Paulo', ea.paid_at)) BETWEEN v_from AND v_to
    GROUP BY ea.employee_id
  ),
  summary AS (
    SELECT
      ae.public_id AS employee_id,
      ae.name AS employee_name,
      COALESCE(cbe.total_commission_cents, 0)::integer AS total_commission_cents,
      COALESCE(cbe.services_count, 0)::integer AS services_count,
      COALESCE(abe.advances_cents, 0)::integer AS advances_cents,
      (
        COALESCE(cbe.total_commission_cents, 0) - COALESCE(abe.advances_cents, 0)
      )::integer AS net_due_cents,
      false AS paid
    FROM active_employees ae
    LEFT JOIN commissions_by_employee cbe ON cbe.employee_id = ae.id
    LEFT JOIN advances_by_employee abe ON abe.employee_id = ae.id
  )
  SELECT
    COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'employee_id', s.employee_id,
          'employee_name', s.employee_name,
          'total_commission_cents', s.total_commission_cents,
          'services_count', s.services_count,
          'advances_cents', s.advances_cents,
          'net_due_cents', s.net_due_cents,
          'paid', s.paid
        )
        ORDER BY s.total_commission_cents DESC, s.employee_name ASC
      ),
      '[]'::jsonb
    ),
    COALESCE(SUM(s.total_commission_cents), 0)::integer
  INTO v_commissions, v_total_commissions_cents
  FROM summary s;

  v_total_paid_cents := 0;
  v_total_pending_cents := v_total_commissions_cents - v_total_paid_cents;

  RETURN jsonb_build_object(
    'status', 'ok',
    'data', jsonb_build_object(
      'period', v_period_output,
      'from', to_char(v_from, 'YYYY-MM-DD'),
      'to', to_char(v_to, 'YYYY-MM-DD'),
      'commissions', v_commissions,
      'total_commissions_cents', v_total_commissions_cents,
      'total_paid_cents', v_total_paid_cents,
      'total_pending_cents', v_total_pending_cents
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_commissions_summary(uuid, date, date, text) FROM public;
REVOKE ALL ON FUNCTION public.get_commissions_summary(uuid, date, date, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_commissions_summary(uuid, date, date, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_commissions_summary(uuid, date, date, text) TO service_role;
