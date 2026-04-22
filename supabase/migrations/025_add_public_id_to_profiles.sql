ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS public_id integer GENERATED ALWAYS AS IDENTITY;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_public_id_idx
  ON public.profiles (public_id);
