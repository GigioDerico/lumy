-- Add arrived_at column to appointments for reception check-in tracking
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS arrived_at timestamptz NULL;

-- Add index for efficient queries filtering by arrival status
CREATE INDEX IF NOT EXISTS appointments_salon_arrived_idx
  ON public.appointments (salon_id, arrived_at)
  WHERE deleted_at IS NULL;
