-- Replace case-sensitive UNIQUE with case-insensitive functional unique index
ALTER TABLE public.categories DROP CONSTRAINT IF EXISTS categories_name_key;

CREATE UNIQUE INDEX IF NOT EXISTS categories_name_lower_idx
  ON public.categories (LOWER(name))
  WHERE deleted_at IS NULL;
