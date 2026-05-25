CREATE OR REPLACE FUNCTION public.get_employees_list(
  p_salon_id uuid,
  p_search text,
  p_limit integer,
  p_offset integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_search_raw text := NULLIF(btrim(COALESCE(p_search, '')), '');
  v_search text;
  v_total bigint;
  v_rows jsonb;
BEGIN
  v_search := CASE
    WHEN v_search_raw IS NULL THEN NULL
    ELSE '%' || replace(replace(replace(v_search_raw, E'\\', E'\\\\'), '%', E'\\%'), '_', E'\\_') || '%'
  END;

  SELECT COUNT(*)
    INTO v_total
    FROM public.employees e
   WHERE e.salon_id = p_salon_id
     AND e.deleted_at IS NULL
     AND (
       v_search IS NULL
       OR e.name ILIKE v_search ESCAPE E'\\'
       OR COALESCE(e.email, '') ILIKE v_search ESCAPE E'\\'
       OR COALESCE(e.phone, '') ILIKE v_search ESCAPE E'\\'
     );

  SELECT jsonb_agg(row_data ORDER BY created_at_sort DESC)
    INTO v_rows
    FROM (
      SELECT
        e.created_at AS created_at_sort,
        jsonb_build_object(
          'id', e.public_id,
          'name', e.name,
          'email', e.email,
          'phone', e.phone,
          'total_services', COUNT(cti.id),
          'total_commissions', COALESCE(
            ROUND(
              SUM(
                COALESCE(cti.price, 0)::numeric *
                ((COALESCE(e.commission_rate, 0) + COALESCE(s.commission_plus, 0)) / 100.0)
              )
            ),
            0
          ),
          'commission_rate', e.commission_rate,
          'created_at', to_char(
            e.created_at AT TIME ZONE 'UTC',
            'YYYY-MM-DD"T"HH24:MI:SS"Z"'
          )
        ) AS row_data
      FROM public.employees e
      LEFT JOIN public.cashier_ticket_items cti
        ON cti.employee_id = e.id
       AND cti.salon_id = e.salon_id
       AND cti.deleted_at IS NULL
      LEFT JOIN public.services s
        ON s.id = cti.service_id
      WHERE e.salon_id = p_salon_id
        AND e.deleted_at IS NULL
        AND (
          v_search IS NULL
          OR e.name ILIKE v_search ESCAPE E'\\'
          OR COALESCE(e.email, '') ILIKE v_search ESCAPE E'\\'
          OR COALESCE(e.phone, '') ILIKE v_search ESCAPE E'\\'
        )
      GROUP BY e.id, e.public_id, e.name, e.email, e.phone, e.commission_rate, e.created_at
      ORDER BY e.created_at DESC
      LIMIT p_limit
      OFFSET p_offset
    ) src;

  RETURN jsonb_build_object(
    'employees', COALESCE(v_rows, '[]'::jsonb),
    'total_count', v_total
  );
END;
$$;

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
    e.commission_rate,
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
      ROUND(
        SUM(
          COALESCE(cti.price, 0)::numeric *
          ((COALESCE(v_employee.commission_rate, 0) + COALESCE(s.commission_plus, 0)) / 100.0)
        )
      ),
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
    'commission_rate', v_employee.commission_rate,
    'created_at', to_char(
      v_employee.created_at AT TIME ZONE 'UTC',
      'YYYY-MM-DD"T"HH24:MI:SS"Z"'
    )
  );
END;
$$;
