-- categories: reference/lookup table (global, no salon_id)
CREATE TABLE IF NOT EXISTS public.categories (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        text NOT NULL UNIQUE,
  deleted_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS categories_name_idx
  ON public.categories (name)
  WHERE deleted_at IS NULL;

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

-- Public read: categories are catalog reference data
CREATE POLICY "categories_select_all"
  ON public.categories
  FOR SELECT
  USING (true);

-- Add category_id to services (nullable for backward compatibility)
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS category_id integer
  REFERENCES public.categories(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS services_category_idx
  ON public.services (category_id)
  WHERE deleted_at IS NULL;

-- RPC: list categories with active service count
CREATE OR REPLACE FUNCTION get_categories()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  result jsonb;
BEGIN
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id',            c.id,
        'name',          c.name,
        'service_count', COUNT(s.id),
        'created_at',    to_char(c.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
      ) ORDER BY c.name ASC
    ),
    '[]'::jsonb
  )
  INTO result
  FROM public.categories c
  LEFT JOIN public.services s
    ON s.category_id = c.id
    AND s.deleted_at IS NULL
  WHERE c.deleted_at IS NULL
  GROUP BY c.id, c.name, c.created_at;

  RETURN result;
END;
$$;
