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
