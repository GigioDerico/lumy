DROP FUNCTION IF EXISTS public.get_employee_commission_summary(uuid, integer, date, date, text);

CREATE OR REPLACE FUNCTION public.get_employee_commission_summary(
  p_salon_id uuid,
  p_employee_public_id integer,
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
  v_from date;
  v_to date;

  v_employee_id uuid;
  v_employee_public_id integer;
  v_employee_name text;

  v_services_count integer := 0;
  v_total_commission_cents integer := 0;
  v_advances_approved_cents integer := 0;
  v_advances_pending_cents integer := 0;
  v_net_amount_due_cents integer := 0;
  v_breakdown jsonb := '[]'::jsonb;
BEGIN
  IF p_employee_public_id IS NULL OR p_employee_public_id <= 0 THEN
    RETURN jsonb_build_object('status', 'invalid_employee_id');
  END IF;

  SELECT e.id, e.public_id, e.name
  INTO v_employee_id, v_employee_public_id, v_employee_name
  FROM public.employees e
  WHERE e.salon_id = p_salon_id
    AND e.public_id = p_employee_public_id
    AND e.deleted_at IS NULL
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  IF p_from IS NOT NULL AND p_to IS NOT NULL THEN
    v_from := p_from;
    v_to := p_to;
  ELSIF p_from IS NULL AND p_to IS NULL THEN
    IF v_period = '' THEN
      v_from := DATE '1900-01-01';
      v_to := v_sp_today;
    ELSIF v_period = 'day' THEN
      v_from := v_sp_today;
      v_to := v_sp_today;
    ELSIF v_period = 'week' THEN
      v_from := date_trunc('week', NOW() AT TIME ZONE 'America/Sao_Paulo')::date;
      v_to := v_from + 6;
    ELSIF v_period = 'month' THEN
      v_from := date_trunc('month', NOW() AT TIME ZONE 'America/Sao_Paulo')::date;
      v_to := (v_from + INTERVAL '1 month - 1 day')::date;
    ELSE
      RETURN jsonb_build_object('status', 'invalid_period');
    END IF;
  ELSE
    RETURN jsonb_build_object('status', 'invalid_period');
  END IF;

  IF v_from > v_to THEN
    RETURN jsonb_build_object('status', 'invalid_period');
  END IF;

  SELECT
    COALESCE(COUNT(cti.id), 0)::integer,
    COALESCE(
      SUM(ROUND(cti.price::numeric * (COALESCE(s.commission_rate, 0)::numeric / 100.0))),
      0
    )::integer
  INTO v_services_count, v_total_commission_cents
  FROM public.cashier_ticket_items cti
  JOIN public.cashier_tickets ct
    ON ct.id = cti.cashier_ticket_id
   AND ct.salon_id = p_salon_id
  JOIN public.services s
    ON s.id = cti.service_id
   AND s.salon_id = p_salon_id
  WHERE cti.salon_id = p_salon_id
    AND cti.employee_id = v_employee_id
    AND cti.deleted_at IS NULL
    AND ct.deleted_at IS NULL
    AND ct.is_paid = true
    AND ct.close_time IS NOT NULL
    AND DATE(timezone('America/Sao_Paulo', ct.close_time)) BETWEEN v_from AND v_to;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'service_id', service_id,
        'service_name', service_name,
        'count', service_count,
        'total_value_cents', total_value_cents,
        'commission_rate', commission_rate,
        'commission_earned_cents', commission_earned_cents
      )
      ORDER BY service_name ASC
    ),
    '[]'::jsonb
  )
  INTO v_breakdown
  FROM (
    SELECT
      s.public_id AS service_id,
      s.name AS service_name,
      COUNT(cti.id)::integer AS service_count,
      COALESCE(SUM(cti.price), 0)::integer AS total_value_cents,
      COALESCE(s.commission_rate, 0)::numeric(5,2) AS commission_rate,
      COALESCE(
        SUM(ROUND(cti.price::numeric * (COALESCE(s.commission_rate, 0)::numeric / 100.0))),
        0
      )::integer AS commission_earned_cents
    FROM public.cashier_ticket_items cti
    JOIN public.cashier_tickets ct
      ON ct.id = cti.cashier_ticket_id
     AND ct.salon_id = p_salon_id
    JOIN public.services s
      ON s.id = cti.service_id
     AND s.salon_id = p_salon_id
    WHERE cti.salon_id = p_salon_id
      AND cti.employee_id = v_employee_id
      AND cti.deleted_at IS NULL
      AND ct.deleted_at IS NULL
      AND ct.is_paid = true
      AND ct.close_time IS NOT NULL
      AND DATE(timezone('America/Sao_Paulo', ct.close_time)) BETWEEN v_from AND v_to
    GROUP BY s.public_id, s.name, s.commission_rate
  ) grouped_breakdown;

  SELECT COALESCE(SUM(ea.amount), 0)::integer
  INTO v_advances_approved_cents
  FROM public.employee_advances ea
  WHERE ea.salon_id = p_salon_id
    AND ea.employee_id = v_employee_id
    AND ea.status = 'approved'
    AND DATE(
      timezone(
        'America/Sao_Paulo',
        COALESCE(ea.paid_at, ea.approved_at, ea.requested_at)
      )
    ) BETWEEN v_from AND v_to;

  SELECT COALESCE(SUM(ea.amount), 0)::integer
  INTO v_advances_pending_cents
  FROM public.employee_advances ea
  WHERE ea.salon_id = p_salon_id
    AND ea.employee_id = v_employee_id
    AND ea.status = 'pending'
    AND DATE(timezone('America/Sao_Paulo', ea.requested_at)) BETWEEN v_from AND v_to;

  v_net_amount_due_cents := v_total_commission_cents - v_advances_approved_cents;

  RETURN jsonb_build_object(
    'status', 'ok',
    'data', jsonb_build_object(
      'employee_id', v_employee_public_id,
      'employee_name', v_employee_name,
      'period', jsonb_build_object(
        'from', to_char(v_from, 'YYYY-MM-DD'),
        'to', to_char(v_to, 'YYYY-MM-DD')
      ),
      'total_commission_cents', v_total_commission_cents,
      'services_count', v_services_count,
      'breakdown_by_service', v_breakdown,
      'advances_approved_cents', v_advances_approved_cents,
      'advances_pending_cents', v_advances_pending_cents,
      'net_amount_due_cents', v_net_amount_due_cents,
      'paid', false,
      'calculated_at', to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_employee_commission_summary(uuid, integer, date, date, text) FROM public;
REVOKE ALL ON FUNCTION public.get_employee_commission_summary(uuid, integer, date, date, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_employee_commission_summary(uuid, integer, date, date, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_employee_commission_summary(uuid, integer, date, date, text) TO service_role;
