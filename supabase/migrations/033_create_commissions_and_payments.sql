CREATE TABLE IF NOT EXISTS public.employee_commissions (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id                 uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  employee_id              uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  cashier_ticket_id        uuid NOT NULL REFERENCES public.cashier_tickets(id) ON DELETE CASCADE,
  cashier_ticket_item_id   uuid NOT NULL REFERENCES public.cashier_ticket_items(id) ON DELETE CASCADE,
  amount                   integer NOT NULL CHECK (amount >= 0),
  commission_rate_snapshot numeric(5,2) NOT NULL,
  created_at               timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS employee_commissions_salon_created_idx
  ON public.employee_commissions (salon_id, created_at DESC);

CREATE INDEX IF NOT EXISTS employee_commissions_employee_created_idx
  ON public.employee_commissions (employee_id, created_at DESC);

CREATE INDEX IF NOT EXISTS employee_commissions_ticket_idx
  ON public.employee_commissions (cashier_ticket_id);

ALTER TABLE public.employee_commissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "employee_commissions_select_by_salon" ON public.employee_commissions;
CREATE POLICY "employee_commissions_select_by_salon"
  ON public.employee_commissions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = employee_commissions.salon_id
        AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "employee_commissions_insert_by_salon" ON public.employee_commissions;
CREATE POLICY "employee_commissions_insert_by_salon"
  ON public.employee_commissions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = employee_commissions.salon_id
        AND p.is_active = true
    )
  );

CREATE TABLE IF NOT EXISTS public.payment_records (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id          uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  cashier_ticket_id uuid NOT NULL REFERENCES public.cashier_tickets(id) ON DELETE CASCADE,
  payment_method    text NOT NULL CHECK (payment_method IN ('Dinheiro', 'PIX', 'Cartão')),
  amount            integer NOT NULL CHECK (amount > 0),
  paid_at           timestamptz NOT NULL DEFAULT now(),
  recorded_by       uuid NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS payment_records_salon_paid_at_idx
  ON public.payment_records (salon_id, paid_at DESC);

CREATE INDEX IF NOT EXISTS payment_records_ticket_idx
  ON public.payment_records (cashier_ticket_id);

ALTER TABLE public.payment_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "payment_records_select_by_salon" ON public.payment_records;
CREATE POLICY "payment_records_select_by_salon"
  ON public.payment_records
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = payment_records.salon_id
        AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "payment_records_insert_by_salon" ON public.payment_records;
CREATE POLICY "payment_records_insert_by_salon"
  ON public.payment_records
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = payment_records.salon_id
        AND p.is_active = true
    )
  );
