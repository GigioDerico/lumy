-- supabase/migrations/064_fix_get_categories_include_global.sql

-- ============================================================
-- FIX: get_categories — inclui categorias globais (sem salon_id)
-- e categorias do salão específico.
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_categories(
  p_salon_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
BEGIN
  SELECT COALESCE(
    jsonb_agg(cat_data ORDER BY cat_data->>'name'),
    '[]'::jsonb
  )
  INTO result
  FROM (
    SELECT jsonb_build_object(
      'id',            c.id,
      'name',          c.name,
      'description',   c.description,
      'color',         c.color,
      'icon',          c.icon,
      'active',        c.active,
      'service_count', COUNT(s.id)
    ) AS cat_data
    FROM public.categories c
    LEFT JOIN public.services s
      ON s.category_id = c.id
      AND s.deleted_at IS NULL
      AND s.active = true
    WHERE c.deleted_at IS NULL
      AND (c.salon_id = p_salon_id OR c.salon_id IS NULL)
    GROUP BY c.id, c.name, c.description, c.color, c.icon, c.active
  ) sub;

  RETURN result;
END;
$$;
