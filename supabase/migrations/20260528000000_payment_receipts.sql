-- 1. Coluna receipt_path nos fechamentos
ALTER TABLE public.employee_payment_closures
  ADD COLUMN IF NOT EXISTS receipt_path text;

-- 2. Bucket de Storage para comprovantes (privado)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'receipts',
  'receipts',
  false,
  2097152,
  ARRAY['application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- 3. RLS do bucket receipts: admin do salão pode ler
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'receipts: salon read' AND tablename = 'objects'
  ) THEN
    CREATE POLICY "receipts: salon read"
      ON storage.objects FOR SELECT
      TO authenticated
      USING (
        bucket_id = 'receipts'
        AND EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.user_id = auth.uid()
            AND p.is_active = true
        )
      );
  END IF;
END $$;

-- 4. RLS do bucket receipts: admin pode fazer upload
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'receipts: salon insert' AND tablename = 'objects'
  ) THEN
    CREATE POLICY "receipts: salon insert"
      ON storage.objects FOR INSERT
      TO authenticated
      WITH CHECK (
        bucket_id = 'receipts'
        AND EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.user_id = auth.uid()
            AND p.role = 'admin'
            AND p.is_active = true
        )
      );
  END IF;
END $$;

-- 5. RPC: get_closure_detail — retorna dados completos de um fechamento
CREATE OR REPLACE FUNCTION public.get_closure_detail(
  p_salon_id uuid,
  p_closure_public_id integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_closure record;
  v_commissions jsonb := '[]'::jsonb;
  v_vales jsonb := '[]'::jsonb;
BEGIN
  SELECT c.*, e.name AS employee_name, e.public_id AS employee_public_id
  INTO v_closure
  FROM public.employee_payment_closures c
  JOIN public.employees e ON e.id = c.employee_id
  WHERE c.salon_id = p_salon_id
    AND c.public_id = p_closure_public_id;

  IF v_closure IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'commission_id', ec.id,
        'ticket_public_id', ct.public_id,
        'service_name', s.name,
        'customer_name', cus.name,
        'commission_cents', ec.amount,
        'date', to_char(DATE(timezone('America/Sao_Paulo', ct.close_time)), 'YYYY-MM-DD')
      )
      ORDER BY ct.close_time DESC
    ),
    '[]'::jsonb
  )
  INTO v_commissions
  FROM public.employee_commissions ec
  JOIN public.cashier_tickets ct ON ct.id = ec.cashier_ticket_id AND ct.salon_id = p_salon_id
  JOIN public.cashier_ticket_items cti ON cti.id = ec.cashier_ticket_item_id AND cti.salon_id = p_salon_id
  JOIN public.services s ON s.id = cti.service_id AND s.salon_id = p_salon_id
  LEFT JOIN public.customers cus ON cus.id = ct.customer_id
  WHERE ec.closure_id = v_closure.id
    AND ec.salon_id = p_salon_id;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'vale_id', cv.vale_id,
        'amount_cents', cv.amount_cents,
        'reason', ea.reason,
        'public_id', ea.public_id
      )
      ORDER BY ea.requested_at ASC
    ),
    '[]'::jsonb
  )
  INTO v_vales
  FROM public.employee_payment_closure_vales cv
  JOIN public.employee_advances ea ON ea.id = cv.vale_id
  WHERE cv.closure_id = v_closure.id;

  RETURN jsonb_build_object(
    'status', 'ok',
    'closure', jsonb_build_object(
      'public_id', v_closure.public_id,
      'employee_name', v_closure.employee_name,
      'employee_public_id', v_closure.employee_public_id,
      'period_from', to_char(v_closure.period_from, 'YYYY-MM-DD'),
      'period_to', to_char(v_closure.period_to, 'YYYY-MM-DD'),
      'total_commission_cents', v_closure.total_commission_cents,
      'total_vales_cents', v_closure.total_vales_cents,
      'net_amount_cents', v_closure.net_amount_cents,
      'status', v_closure.status,
      'receipt_path', v_closure.receipt_path,
      'created_at', to_char(v_closure.created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    ),
    'commissions', v_commissions,
    'vales', v_vales
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_closure_detail(uuid, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_closure_detail(uuid, integer) TO authenticated, service_role;

-- 6. Atualiza pay_employee_closure: opcional criar despesa e marcar como pago
CREATE OR REPLACE FUNCTION public.pay_employee_closure(
  p_salon_id uuid,
  p_closure_public_id integer,
  p_created_by uuid,
  p_create_expense boolean DEFAULT true,
  p_mark_paid boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_closure record;
  v_employee_name text;
  v_expense_id uuid;
  v_expense_public_id integer;
BEGIN
  SELECT * INTO v_closure
  FROM public.employee_payment_closures
  WHERE salon_id = p_salon_id
    AND public_id = p_closure_public_id;

  IF v_closure IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  IF v_closure.status != 'pending' THEN
    RETURN jsonb_build_object('status', 'already_paid');
  END IF;

  SELECT name INTO v_employee_name
  FROM public.employees
  WHERE id = v_closure.employee_id;

  IF p_create_expense THEN
    INSERT INTO public.expenses (
      salon_id, description, category, amount, due_date, paid_at, created_by
    ) VALUES (
      p_salon_id,
      'Pagamento colaborador: ' || COALESCE(v_employee_name, 'Desconhecido') || ' - Fechamento #' || p_closure_public_id,
      'Folha de Pagamento',
      v_closure.net_amount_cents,
      CURRENT_DATE,
      CASE WHEN p_mark_paid THEN now() ELSE NULL END,
      p_created_by
    )
    RETURNING id, public_id INTO v_expense_id, v_expense_public_id;

    UPDATE public.employee_payment_closures
    SET status = CASE WHEN p_mark_paid THEN 'paid' ELSE 'pending' END,
        expense_id = v_expense_id
    WHERE id = v_closure.id;
  ELSE
    UPDATE public.employee_payment_closures
    SET status = 'paid'
    WHERE id = v_closure.id;
  END IF;

  RETURN jsonb_build_object(
    'status', 'ok',
    'expense_public_id', v_expense_public_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.pay_employee_closure(uuid, integer, uuid, boolean, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.pay_employee_closure(uuid, integer, uuid, boolean, boolean) TO authenticated, service_role;

-- 7. Atualiza get_employee_payment_closures para incluir receipt_path
CREATE OR REPLACE FUNCTION public.get_employee_payment_closures(
  p_salon_id uuid,
  p_employee_public_id integer,
  p_status text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_employee_id uuid;
  v_closures jsonb := '[]'::jsonb;
BEGIN
  SELECT e.id INTO v_employee_id
  FROM public.employees e
  WHERE e.salon_id = p_salon_id
    AND e.public_id = p_employee_public_id
    AND e.deleted_at IS NULL;

  IF v_employee_id IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'public_id', c.public_id,
        'period_from', to_char(c.period_from, 'YYYY-MM-DD'),
        'period_to', to_char(c.period_to, 'YYYY-MM-DD'),
        'total_commission_cents', c.total_commission_cents,
        'total_vales_cents', c.total_vales_cents,
        'net_amount_cents', c.net_amount_cents,
        'status', c.status,
        'receipt_path', c.receipt_path,
        'created_at', to_char(c.created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'expense_id', c.expense_id
      )
      ORDER BY c.created_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_closures
  FROM public.employee_payment_closures c
  WHERE c.salon_id = p_salon_id
    AND c.employee_id = v_employee_id
    AND (p_status IS NULL OR p_status = '' OR c.status = p_status);

  RETURN jsonb_build_object('status', 'ok', 'closures', v_closures);
END;
$$;

REVOKE ALL ON FUNCTION public.get_employee_payment_closures(uuid, integer, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_employee_payment_closures(uuid, integer, text) TO authenticated, service_role;
