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
