ALTER TABLE public.cash_withdrawals
  ADD COLUMN IF NOT EXISTS payment_method text;

ALTER TABLE public.cash_withdrawals
  DROP CONSTRAINT IF EXISTS cash_withdrawals_payment_method_check;

ALTER TABLE public.cash_withdrawals
  ADD CONSTRAINT cash_withdrawals_payment_method_check
  CHECK (
    payment_method IS NULL
    OR payment_method IN ('Dinheiro', 'PIX', 'Cartão')
  );

ALTER TABLE public.employee_payment_closures
  ADD COLUMN IF NOT EXISTS cash_withdrawal_id uuid REFERENCES public.cash_withdrawals(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS payment_method text;

ALTER TABLE public.employee_payment_closures
  DROP CONSTRAINT IF EXISTS employee_payment_closures_payment_method_check;

ALTER TABLE public.employee_payment_closures
  ADD CONSTRAINT employee_payment_closures_payment_method_check
  CHECK (
    payment_method IS NULL
    OR payment_method IN ('Dinheiro', 'PIX', 'Cartão')
  );

CREATE INDEX IF NOT EXISTS employee_payment_closures_cash_withdrawal_idx
  ON public.employee_payment_closures (cash_withdrawal_id);

CREATE OR REPLACE FUNCTION public.pay_employee_closure(
  p_salon_id uuid,
  p_closure_public_id integer,
  p_created_by uuid,
  p_create_expense boolean DEFAULT true,
  p_register_cash_outflow boolean DEFAULT false,
  p_payment_method text DEFAULT NULL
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
  v_cashier_session_id uuid;
  v_cash_withdrawal_id uuid;
  v_payment_method text;
BEGIN
  SELECT * INTO v_closure
  FROM public.employee_payment_closures
  WHERE salon_id = p_salon_id
    AND public_id = p_closure_public_id
  FOR UPDATE;

  IF v_closure IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  IF v_closure.status != 'pending' THEN
    RETURN jsonb_build_object('status', 'already_paid');
  END IF;

  IF v_closure.net_amount_cents <= 0 AND p_register_cash_outflow THEN
    RETURN jsonb_build_object('status', 'invalid_amount');
  END IF;

  IF p_register_cash_outflow THEN
    v_payment_method := CASE
      WHEN p_payment_method = 'Cartao' THEN 'Cartão'
      ELSE p_payment_method
    END;

    IF v_payment_method IS NULL OR v_payment_method = '' THEN
      RETURN jsonb_build_object('status', 'payment_method_required');
    END IF;

    IF v_payment_method NOT IN ('Dinheiro', 'PIX', 'Cartão') THEN
      RETURN jsonb_build_object('status', 'invalid_payment_method');
    END IF;

    SELECT id INTO v_cashier_session_id
    FROM public.cashier_day_sessions
    WHERE salon_id = p_salon_id
      AND business_date = CURRENT_DATE
      AND closed_at IS NULL
    LIMIT 1;

    IF v_cashier_session_id IS NULL THEN
      RETURN jsonb_build_object('status', 'cash_not_open');
    END IF;
  END IF;

  SELECT name INTO v_employee_name
  FROM public.employees
  WHERE id = v_closure.employee_id;

  IF p_create_expense THEN
    IF v_closure.expense_id IS NULL THEN
      INSERT INTO public.expenses (
        salon_id, description, category, amount, due_date, paid_at, created_by
      ) VALUES (
        p_salon_id,
        'Pagamento de colaborador: ' || COALESCE(v_employee_name, 'Desconhecido') || ' - Fechamento #' || p_closure_public_id,
        'Folha de Pagamento',
        v_closure.net_amount_cents,
        CURRENT_DATE,
        CASE WHEN p_register_cash_outflow THEN now() ELSE NULL END,
        p_created_by
      )
      RETURNING id, public_id INTO v_expense_id, v_expense_public_id;
    ELSE
      UPDATE public.expenses
      SET paid_at = CASE
            WHEN p_register_cash_outflow THEN COALESCE(paid_at, now())
            ELSE paid_at
          END,
          updated_at = now()
      WHERE id = v_closure.expense_id
        AND salon_id = p_salon_id
      RETURNING id, public_id INTO v_expense_id, v_expense_public_id;
    END IF;
  END IF;

  IF p_register_cash_outflow THEN
    INSERT INTO public.cash_withdrawals (
      salon_id, business_date, amount, reason, payment_method, created_by, created_by_email
    ) VALUES (
      p_salon_id,
      CURRENT_DATE,
      v_closure.net_amount_cents,
      'Pagamento de colaborador: ' || COALESCE(v_employee_name, 'Desconhecido') || ' - Fechamento #' || p_closure_public_id,
      v_payment_method,
      p_created_by,
      COALESCE((SELECT email FROM auth.users WHERE id = p_created_by), '')
    )
    RETURNING id INTO v_cash_withdrawal_id;
  END IF;

  UPDATE public.employee_payment_closures
  SET status = CASE WHEN p_register_cash_outflow THEN 'paid' ELSE 'pending' END,
      expense_id = COALESCE(v_expense_id, expense_id),
      cash_withdrawal_id = COALESCE(v_cash_withdrawal_id, cash_withdrawal_id),
      payment_method = COALESCE(v_payment_method, payment_method)
  WHERE id = v_closure.id;

  RETURN jsonb_build_object(
    'status', 'ok',
    'expense_public_id', v_expense_public_id,
    'cash_withdrawal_id', v_cash_withdrawal_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.pay_employee_closure(uuid, integer, uuid, boolean, boolean, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.pay_employee_closure(uuid, integer, uuid, boolean, boolean, text) TO authenticated, service_role;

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
        'expense_id', c.expense_id,
        'payment_method', c.payment_method,
        'cash_withdrawal_id', c.cash_withdrawal_id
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
      'payment_method', v_closure.payment_method,
      'cash_withdrawal_id', v_closure.cash_withdrawal_id,
      'created_at', to_char(v_closure.created_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    ),
    'commissions', v_commissions,
    'vales', v_vales
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_closure_detail(uuid, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_closure_detail(uuid, integer) TO authenticated, service_role;
