-- supabase/migrations/055_add_public_id_to_employee_advances.sql

-- Adiciona public_id sequencial para geração de VLE-XXX
ALTER TABLE public.employee_advances
  ADD COLUMN IF NOT EXISTS public_id integer GENERATED ALWAYS AS IDENTITY;

-- Índice único por salon + public_id (igual ao padrão de expenses)
CREATE UNIQUE INDEX IF NOT EXISTS employee_advances_salon_public_id_idx
  ON public.employee_advances (salon_id, public_id);
