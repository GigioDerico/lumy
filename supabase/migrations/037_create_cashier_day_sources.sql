CREATE TABLE IF NOT EXISTS public.cashier_day_sessions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id        uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  business_date   date NOT NULL DEFAULT CURRENT_DATE,
  open_amount     integer NOT NULL DEFAULT 0 CHECK (open_amount >= 0),
  opened_by       uuid NOT NULL,
  opened_by_email text NOT NULL,
  opened_at       timestamptz NOT NULL DEFAULT now(),
  closed_by       uuid,
  closed_at       timestamptz,
  actual_total    integer,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (salon_id, business_date)
);

CREATE INDEX IF NOT EXISTS cashier_day_sessions_salon_date_idx
  ON public.cashier_day_sessions (salon_id, business_date DESC);

DROP TRIGGER IF EXISTS set_cashier_day_sessions_updated_at ON public.cashier_day_sessions;
CREATE TRIGGER set_cashier_day_sessions_updated_at
BEFORE UPDATE ON public.cashier_day_sessions
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.cashier_day_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cashier_day_sessions_select_by_salon" ON public.cashier_day_sessions;
CREATE POLICY "cashier_day_sessions_select_by_salon"
  ON public.cashier_day_sessions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = cashier_day_sessions.salon_id
        AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "cashier_day_sessions_insert_by_salon" ON public.cashier_day_sessions;
CREATE POLICY "cashier_day_sessions_insert_by_salon"
  ON public.cashier_day_sessions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = cashier_day_sessions.salon_id
        AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "cashier_day_sessions_update_by_salon" ON public.cashier_day_sessions;
CREATE POLICY "cashier_day_sessions_update_by_salon"
  ON public.cashier_day_sessions
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = cashier_day_sessions.salon_id
        AND p.is_active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = cashier_day_sessions.salon_id
        AND p.is_active = true
    )
  );

CREATE TABLE IF NOT EXISTS public.employee_advances (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id     uuid NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  employee_id  uuid NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  amount       integer NOT NULL CHECK (amount > 0),
  status       text NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  description  text,
  requested_by uuid,
  approved_by  uuid,
  paid_by      uuid,
  requested_at timestamptz NOT NULL DEFAULT now(),
  approved_at  timestamptz,
  paid_at      timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS employee_advances_salon_paid_idx
  ON public.employee_advances (salon_id, paid_at DESC);

CREATE INDEX IF NOT EXISTS employee_advances_employee_idx
  ON public.employee_advances (employee_id, requested_at DESC);

DROP TRIGGER IF EXISTS set_employee_advances_updated_at ON public.employee_advances;
CREATE TRIGGER set_employee_advances_updated_at
BEFORE UPDATE ON public.employee_advances
FOR EACH ROW
EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.employee_advances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "employee_advances_select_by_salon" ON public.employee_advances;
CREATE POLICY "employee_advances_select_by_salon"
  ON public.employee_advances
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = employee_advances.salon_id
        AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "employee_advances_insert_by_salon" ON public.employee_advances;
CREATE POLICY "employee_advances_insert_by_salon"
  ON public.employee_advances
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = employee_advances.salon_id
        AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "employee_advances_update_by_salon" ON public.employee_advances;
CREATE POLICY "employee_advances_update_by_salon"
  ON public.employee_advances
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = employee_advances.salon_id
        AND p.is_active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = employee_advances.salon_id
        AND p.is_active = true
    )
  );
