-- supabase/migrations/20260530000000_add_salon_status.sql
ALTER TABLE public.salons
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending'
  CHECK (status IN ('pending', 'active'));

-- Salões existentes ficam ativos imediatamente
UPDATE public.salons SET status = 'active';
