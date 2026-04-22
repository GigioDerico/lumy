CREATE UNIQUE INDEX IF NOT EXISTS employees_user_id_unique_idx
  ON public.employees (user_id)
  WHERE deleted_at IS NULL;
