ALTER TABLE public.employee_commissions
  ADD COLUMN IF NOT EXISTS closure_id uuid REFERENCES public.employee_payment_closures(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS employee_commissions_closure_idx
  ON public.employee_commissions (closure_id);
CREATE INDEX IF NOT EXISTS employee_commissions_unpaid_idx
  ON public.employee_commissions (salon_id, employee_id, created_at DESC)
  WHERE closure_id IS NULL;
