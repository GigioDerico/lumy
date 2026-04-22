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
    ELSE '%' || replace(replace(replace(v_search_raw, '\\', '\\\\'), '%', '\\%'), '_', '\\_') || '%'
  END;

  SELECT COUNT(*)
    INTO v_total
    FROM public.employees e
   WHERE e.salon_id = p_salon_id
     AND e.deleted_at IS NULL
     AND (
       v_search IS NULL
       OR e.name ILIKE v_search ESCAPE '\\'
       OR COALESCE(e.email, '') ILIKE v_search ESCAPE '\\'
       OR COALESCE(e.phone, '') ILIKE v_search ESCAPE '\\'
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
            ROUND(SUM((cti.price::numeric) * (COALESCE(s.commission_rate, 0) / 100.0))),
            0
          ),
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
          OR e.name ILIKE v_search ESCAPE '\\'
          OR COALESCE(e.email, '') ILIKE v_search ESCAPE '\\'
          OR COALESCE(e.phone, '') ILIKE v_search ESCAPE '\\'
        )
      GROUP BY e.id, e.public_id, e.name, e.email, e.phone, e.created_at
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
