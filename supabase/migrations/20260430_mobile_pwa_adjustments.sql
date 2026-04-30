-- Ajustes Mobile PWA Funcionarias

ALTER TABLE public.cashier_ticket_items
  ADD COLUMN IF NOT EXISTS executor_employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL;

UPDATE public.cashier_ticket_items
SET executor_employee_id = employee_id
WHERE executor_employee_id IS NULL
  AND employee_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS cti_executor_employee_idx
  ON public.cashier_ticket_items (executor_employee_id)
  WHERE deleted_at IS NULL;

ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS avatar_url text;

ALTER TABLE public.employee_advances
  ADD COLUMN IF NOT EXISTS requested_by_employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_by_user_id uuid,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS rejection_reason text;

CREATE INDEX IF NOT EXISTS employee_advances_pending_idx
  ON public.employee_advances (salon_id, status, requested_at DESC)
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS employee_advances_requested_by_employee_idx
  ON public.employee_advances (requested_by_employee_id, requested_at DESC)
  WHERE requested_by_employee_id IS NOT NULL;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'profile-photos',
  'profile-photos',
  true,
  2097152,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;
