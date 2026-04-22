CREATE OR REPLACE FUNCTION public.get_employee_detail(
  p_salon_id uuid,
  p_employee_public_id integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_employee RECORD;
  v_total_services bigint := 0;
  v_total_commissions bigint := 0;
  v_user_public_id integer;
BEGIN
  SELECT
    e.id,
    e.public_id,
    e.salon_id,
    e.name,
    e.email,
    e.phone,
    e.user_id,
    e.created_at
  INTO v_employee
  FROM public.employees e
  WHERE e.salon_id = p_salon_id
    AND e.public_id = p_employee_public_id
    AND e.deleted_at IS NULL
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT
    COUNT(cti.id),
    COALESCE(
      ROUND(SUM((cti.price::numeric) * (COALESCE(s.commission_rate, 0) / 100.0))),
      0
    )::bigint
  INTO v_total_services, v_total_commissions
  FROM public.cashier_ticket_items cti
  LEFT JOIN public.services s
    ON s.id = cti.service_id
  WHERE cti.employee_id = v_employee.id
    AND cti.salon_id = v_employee.salon_id
    AND cti.deleted_at IS NULL;

  SELECT p.public_id
  INTO v_user_public_id
  FROM public.profiles p
  WHERE p.user_id = v_employee.user_id
  LIMIT 1;

  RETURN jsonb_build_object(
    'id', v_employee.public_id,
    'name', v_employee.name,
    'email', v_employee.email,
    'phone', v_employee.phone,
    'user_id', v_user_public_id,
    'total_services', v_total_services,
    'total_commissions', v_total_commissions,
    'created_at', to_char(
      v_employee.created_at AT TIME ZONE 'UTC',
      'YYYY-MM-DD"T"HH24:MI:SS"Z"'
    )
  );
END;
$$;
