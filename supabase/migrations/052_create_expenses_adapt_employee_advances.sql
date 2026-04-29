-- supabase/migrations/052_create_expenses_adapt_employee_advances.sql

-- ============================================================
-- 1. Tabela expenses (despesas operacionais)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.expenses (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  salon_id    uuid        NOT NULL REFERENCES public.salons(id) ON DELETE CASCADE,
  public_id   integer     GENERATED ALWAYS AS IDENTITY,
  description text        NOT NULL,
  category    text        NOT NULL CHECK (category IN (
                            'Despesa Fixa', 'Estoque', 'Marketing',
                            'Manutenção', 'Serviços')),
  amount      integer     NOT NULL CHECK (amount > 0),
  due_date    date        NOT NULL,
  paid_at     timestamptz,
  created_by  uuid        NOT NULL,
  notes       text,
  deleted_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS expenses_salon_public_id_idx
  ON public.expenses (salon_id, public_id);

CREATE INDEX IF NOT EXISTS expenses_salon_due_date_idx
  ON public.expenses (salon_id, due_date DESC);

DROP TRIGGER IF EXISTS set_expenses_updated_at ON public.expenses;
CREATE TRIGGER set_expenses_updated_at
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "expenses_select_by_salon" ON public.expenses;
CREATE POLICY "expenses_select_by_salon"
  ON public.expenses FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = expenses.salon_id
        AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "expenses_insert_by_salon" ON public.expenses;
CREATE POLICY "expenses_insert_by_salon"
  ON public.expenses FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = expenses.salon_id
        AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "expenses_update_by_salon" ON public.expenses;
CREATE POLICY "expenses_update_by_salon"
  ON public.expenses FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = expenses.salon_id
        AND p.is_active = true
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = expenses.salon_id
        AND p.is_active = true
    )
  );

DROP POLICY IF EXISTS "expenses_delete_by_salon" ON public.expenses;
CREATE POLICY "expenses_delete_by_salon"
  ON public.expenses FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = auth.uid()
        AND p.salon_id = expenses.salon_id
        AND p.is_active = true
    )
  );

-- ============================================================
-- 2. Adaptar employee_advances para suportar o fluxo de Vales
-- ============================================================

-- Status 'quitado' adicionado ao CHECK existente
ALTER TABLE public.employee_advances
  DROP CONSTRAINT IF EXISTS employee_advances_status_check;

ALTER TABLE public.employee_advances
  ADD CONSTRAINT employee_advances_status_check
  CHECK (status IN ('pending', 'approved', 'rejected', 'quitado'));

-- Novos campos
ALTER TABLE public.employee_advances
  ADD COLUMN IF NOT EXISTS reason         text,
  ADD COLUMN IF NOT EXISTS due_date       date,
  ADD COLUMN IF NOT EXISTS settlement_type text,
  ADD COLUMN IF NOT EXISTS settled_at     timestamptz,
  ADD COLUMN IF NOT EXISTS settled_by     uuid;

-- Named constraint for settlement_type
ALTER TABLE public.employee_advances
  DROP CONSTRAINT IF EXISTS employee_advances_settlement_type_check;

ALTER TABLE public.employee_advances
  ADD CONSTRAINT employee_advances_settlement_type_check
  CHECK (settlement_type IN ('manual', 'commission'));
