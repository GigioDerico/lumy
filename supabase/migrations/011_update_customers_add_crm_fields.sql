ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS email       text,
  ADD COLUMN IF NOT EXISTS preferences jsonb;

CREATE INDEX IF NOT EXISTS customers_email_idx
  ON public.customers (salon_id, email)
  WHERE deleted_at IS NULL;
