ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS commission_rate numeric(5,2),
  ADD COLUMN IF NOT EXISTS active boolean,
  ADD COLUMN IF NOT EXISTS public_id integer;

UPDATE public.services
SET commission_rate = 0
WHERE commission_rate IS NULL;

UPDATE public.services
SET active = true
WHERE active IS NULL;

ALTER TABLE public.services
  ALTER COLUMN commission_rate SET DEFAULT 0,
  ALTER COLUMN commission_rate SET NOT NULL,
  ALTER COLUMN active SET DEFAULT true,
  ALTER COLUMN active SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conname = 'services_commission_rate_range'
  ) THEN
    ALTER TABLE public.services
      ADD CONSTRAINT services_commission_rate_range
      CHECK (commission_rate >= 0 AND commission_rate <= 100);
  END IF;
END
$$;

CREATE SEQUENCE IF NOT EXISTS public.services_public_id_seq
  OWNED BY public.services.public_id;

ALTER TABLE public.services
  ALTER COLUMN public_id SET DEFAULT nextval('public.services_public_id_seq');

UPDATE public.services
SET public_id = nextval('public.services_public_id_seq')
WHERE public_id IS NULL;

SELECT setval(
  'public.services_public_id_seq',
  GREATEST(COALESCE((SELECT MAX(public_id) FROM public.services), 1), 1)
);

ALTER TABLE public.services
  ALTER COLUMN public_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS services_public_id_idx
  ON public.services (public_id);

CREATE INDEX IF NOT EXISTS services_salon_created_at_active_idx
  ON public.services (salon_id, created_at DESC)
  WHERE deleted_at IS NULL AND active = true;
