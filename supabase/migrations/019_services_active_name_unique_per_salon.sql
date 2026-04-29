CREATE UNIQUE INDEX IF NOT EXISTS services_salon_name_active_unique_idx
  ON public.services (salon_id, LOWER(name))
  WHERE deleted_at IS NULL AND active = true;
