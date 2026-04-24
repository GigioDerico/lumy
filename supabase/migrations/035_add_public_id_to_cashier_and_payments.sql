ALTER TABLE public.cashier_tickets
  ADD COLUMN IF NOT EXISTS public_id integer;

CREATE SEQUENCE IF NOT EXISTS public.cashier_tickets_public_id_seq
  OWNED BY public.cashier_tickets.public_id;

ALTER TABLE public.cashier_tickets
  ALTER COLUMN public_id SET DEFAULT nextval('public.cashier_tickets_public_id_seq');

UPDATE public.cashier_tickets
SET public_id = nextval('public.cashier_tickets_public_id_seq')
WHERE public_id IS NULL;

SELECT setval(
  'public.cashier_tickets_public_id_seq',
  GREATEST(COALESCE((SELECT MAX(public_id) FROM public.cashier_tickets), 1), 1)
);

ALTER TABLE public.cashier_tickets
  ALTER COLUMN public_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS cashier_tickets_public_id_idx
  ON public.cashier_tickets (public_id);

ALTER TABLE public.payment_records
  ADD COLUMN IF NOT EXISTS public_id integer;

CREATE SEQUENCE IF NOT EXISTS public.payment_records_public_id_seq
  OWNED BY public.payment_records.public_id;

ALTER TABLE public.payment_records
  ALTER COLUMN public_id SET DEFAULT nextval('public.payment_records_public_id_seq');

UPDATE public.payment_records
SET public_id = nextval('public.payment_records_public_id_seq')
WHERE public_id IS NULL;

SELECT setval(
  'public.payment_records_public_id_seq',
  GREATEST(COALESCE((SELECT MAX(public_id) FROM public.payment_records), 1), 1)
);

ALTER TABLE public.payment_records
  ALTER COLUMN public_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS payment_records_public_id_idx
  ON public.payment_records (public_id);
