ALTER TABLE public.cashier_ticket_items
  ADD COLUMN IF NOT EXISTS employee_id uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS service_id uuid REFERENCES public.services(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS price integer;

CREATE INDEX IF NOT EXISTS cti_employee_idx
  ON public.cashier_ticket_items (employee_id)
  WHERE deleted_at IS NULL;
