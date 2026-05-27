ALTER TABLE public.services ADD COLUMN IF NOT EXISTS promotional_price INTEGER NULL;

CREATE OR REPLACE FUNCTION public.get_services_list(p_salon_id uuid, p_category_id integer, p_search text, p_limit integer, p_offset integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_search text := CASE
    WHEN p_search IS NULL OR btrim(p_search) = '' THEN NULL
    ELSE '%' || btrim(p_search) || '%'
  END;
  v_total bigint;
  v_rows jsonb;
BEGIN
  SELECT COUNT(*)
    INTO v_total
    FROM public.services s
    LEFT JOIN public.categories c
      ON c.id = s.category_id
     AND c.deleted_at IS NULL
   WHERE s.salon_id = p_salon_id
     AND s.deleted_at IS NULL
     AND (p_category_id IS NULL OR c.id = p_category_id)
     AND (
       v_search IS NULL
       OR s.name ILIKE v_search
       OR COALESCE(s.description, '') ILIKE v_search
     );

  SELECT jsonb_agg(row_data ORDER BY created_at_sort DESC)
    INTO v_rows
    FROM (
      SELECT
        s.created_at AS created_at_sort,
        jsonb_build_object(
          'id', s.public_id,
          'name', s.name,
          'description', s.description,
          'price', ROUND((s.price::numeric / 100), 2),
          'promotional_price', CASE WHEN s.promotional_price IS NULL THEN NULL ELSE ROUND((s.promotional_price::numeric / 100), 2) END,
          'duration_minutes', s.duration_minutes,
          'commission_plus', s.commission_plus,
          'category', CASE
            WHEN c.id IS NULL THEN NULL
            ELSE jsonb_build_object(
              'id', c.id,
              'name', c.name
            )
          END,
          'active', s.active,
          'created_at', to_char(
            s.created_at AT TIME ZONE 'UTC',
            'YYYY-MM-DD"T"HH24:MI:SS"Z"'
          )
        ) AS row_data
      FROM public.services s
      LEFT JOIN public.categories c
        ON c.id = s.category_id
       AND c.deleted_at IS NULL
      WHERE s.salon_id = p_salon_id
        AND s.deleted_at IS NULL
        AND (p_category_id IS NULL OR c.id = p_category_id)
        AND (
          v_search IS NULL
          OR s.name ILIKE v_search
          OR COALESCE(s.description, '') ILIKE v_search
        )
      ORDER BY s.created_at DESC
      LIMIT p_limit
      OFFSET p_offset
    ) src;

  RETURN jsonb_build_object(
    'services', COALESCE(v_rows, '[]'::jsonb),
    'total_count', v_total
  );
END;
$function$;
