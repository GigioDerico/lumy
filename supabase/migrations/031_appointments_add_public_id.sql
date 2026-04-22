ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS public_id integer GENERATED ALWAYS AS IDENTITY;

CREATE UNIQUE INDEX IF NOT EXISTS appointments_public_id_idx
  ON public.appointments (public_id);
