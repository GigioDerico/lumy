-- 1. Tabela employee_payment_closures
CREATE TABLE IF NOT EXISTS public.employee_payment_closures (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id               uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  employee_id            uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  public_id              integer GENERATED ALWAYS AS IDENTITY,
  period_from            date NOT NULL,
  period_to              date NOT NULL,
  CHECK (period_from <= period_to),
  total_commission_cents integer NOT NULL CHECK (total_commission_cents >= 0),
  total_vales_cents      integer NOT NULL DEFAULT 0 CHECK (total_vales_cents >= 0),
  net_amount_cents       integer NOT NULL CHECK (net_amount_cents >= 0),
  status                 text NOT NULL CHECK (status IN ('pending', 'paid')),
  expense_id             uuid REFERENCES public.expenses(id) ON DELETE SET NULL,
  created_by             uuid NOT NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS employee_payment_closures_salon_public_id_idx
  ON public.employee_payment_closures (salon_id, public_id);
CREATE INDEX IF NOT EXISTS employee_payment_closures_salon_employee_status_idx
  ON public.employee_payment_closures (salon_id, employee_id, status);

DROP TRIGGER IF EXISTS set_employee_payment_closures_updated_at ON public.employee_payment_closures;
CREATE TRIGGER set_employee_payment_closures_updated_at
  BEFORE UPDATE ON public.employee_payment_closures
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.employee_payment_closures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "employee_payment_closures_select_by_salon" ON public.employee_payment_closures;
CREATE POLICY "employee_payment_closures_select_by_salon"
  ON public.employee_payment_closures FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid() AND p.salon_id = employee_payment_closures.salon_id AND p.is_active = true
  ));

DROP POLICY IF EXISTS "employee_payment_closures_insert_by_salon" ON public.employee_payment_closures;
CREATE POLICY "employee_payment_closures_insert_by_salon"
  ON public.employee_payment_closures FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid() AND p.salon_id = employee_payment_closures.salon_id AND p.is_active = true
  ));

DROP POLICY IF EXISTS "employee_payment_closures_update_by_salon" ON public.employee_payment_closures;
CREATE POLICY "employee_payment_closures_update_by_salon"
  ON public.employee_payment_closures FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid() AND p.salon_id = employee_payment_closures.salon_id AND p.is_active = true
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid() AND p.salon_id = employee_payment_closures.salon_id AND p.is_active = true
  ));

-- 2. Tabela employee_payment_closure_vales
CREATE TABLE IF NOT EXISTS public.employee_payment_closure_vales (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  closure_id   uuid NOT NULL REFERENCES public.employee_payment_closures(id) ON DELETE CASCADE,
  vale_id      uuid NOT NULL REFERENCES public.employee_advances(id) ON DELETE RESTRICT,
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS employee_payment_closure_vales_closure_idx
  ON public.employee_payment_closure_vales (closure_id);
CREATE INDEX IF NOT EXISTS employee_payment_closure_vales_vale_idx
  ON public.employee_payment_closure_vales (vale_id);
CREATE INDEX IF NOT EXISTS employee_payment_closures_expense_idx
  ON public.employee_payment_closures (expense_id);

ALTER TABLE public.employee_payment_closure_vales ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "employee_payment_closure_vales_select_by_salon" ON public.employee_payment_closure_vales;
CREATE POLICY "employee_payment_closure_vales_select_by_salon"
  ON public.employee_payment_closure_vales FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.employee_payment_closures c
    JOIN public.profiles p ON p.salon_id = c.salon_id
    WHERE c.id = employee_payment_closure_vales.closure_id
      AND p.user_id = auth.uid() AND p.is_active = true
  ));

DROP POLICY IF EXISTS "employee_payment_closure_vales_insert_by_salon" ON public.employee_payment_closure_vales;
CREATE POLICY "employee_payment_closure_vales_insert_by_salon"
  ON public.employee_payment_closure_vales FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.employee_payment_closures c
    JOIN public.profiles p ON p.salon_id = c.salon_id
    WHERE c.id = employee_payment_closure_vales.closure_id
      AND p.user_id = auth.uid() AND p.is_active = true
  ));

DROP POLICY IF EXISTS "employee_payment_closure_vales_update_by_salon" ON public.employee_payment_closure_vales;
CREATE POLICY "employee_payment_closure_vales_update_by_salon"
  ON public.employee_payment_closure_vales FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.employee_payment_closures c
    JOIN public.profiles p ON p.salon_id = c.salon_id
    WHERE c.id = employee_payment_closure_vales.closure_id
      AND p.user_id = auth.uid() AND p.is_active = true
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.employee_payment_closures c
    JOIN public.profiles p ON p.salon_id = c.salon_id
    WHERE c.id = employee_payment_closure_vales.closure_id
      AND p.user_id = auth.uid() AND p.is_active = true
  ));

DROP POLICY IF EXISTS "employee_payment_closure_vales_delete_by_salon" ON public.employee_payment_closure_vales;
CREATE POLICY "employee_payment_closure_vales_delete_by_salon"
  ON public.employee_payment_closure_vales FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.employee_payment_closures c
    JOIN public.profiles p ON p.salon_id = c.salon_id
    WHERE c.id = employee_payment_closure_vales.closure_id
      AND p.user_id = auth.uid() AND p.is_active = true
  ));
