-- ============================================================
-- RPC: get_unpaid_commissions
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_unpaid_commissions(
  p_salon_id uuid,
  p_employee_public_id integer,
  p_from date,
  p_to date
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_employee_id uuid;
  v_commissions jsonb := '[]'::jsonb;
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
  JOIN public.cashier_tickets ct
    ON ct.id = ec.cashier_ticket_id AND ct.salon_id = p_salon_id
  JOIN public.cashier_ticket_items cti
    ON cti.id = ec.cashier_ticket_item_id AND cti.salon_id = p_salon_id
  JOIN public.services s
    ON s.id = cti.service_id AND s.salon_id = p_salon_id
  LEFT JOIN public.customers cus
    ON cus.id = ct.customer_id
  WHERE ec.salon_id = p_salon_id
    AND ec.employee_id = v_employee_id
    AND ec.closure_id IS NULL
    AND ct.deleted_at IS NULL
    AND ct.is_paid = true
    AND ct.close_time IS NOT NULL
    AND DATE(timezone('America/Sao_Paulo', ct.close_time)) BETWEEN p_from AND p_to;

  RETURN jsonb_build_object('status', 'ok', 'commissions', v_commissions);
END;
$$;

REVOKE ALL ON FUNCTION public.get_unpaid_commissions(uuid, integer, date, date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_unpaid_commissions(uuid, integer, date, date) TO authenticated, service_role;

-- ============================================================
-- RPC: close_employee_payment
-- ============================================================
CREATE OR REPLACE FUNCTION public.close_employee_payment(
  p_salon_id uuid,
  p_employee_public_id integer,
  p_from date,
  p_to date,
  p_commission_ids uuid[],
  p_vale_ids uuid[],
  p_created_by uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_employee_id uuid;
  v_total_commission integer := 0;
  v_total_vales integer := 0;
  v_net_amount integer;
  v_closure_id uuid;
  v_closure_public_id integer;
  v_vale_record record;
  v_commission_count integer;
BEGIN
  SELECT e.id INTO v_employee_id
  FROM public.employees e
  WHERE e.salon_id = p_salon_id
    AND e.public_id = p_employee_public_id
    AND e.deleted_at IS NULL;

  IF v_employee_id IS NULL THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  IF COALESCE(array_length(p_commission_ids, 1), 0) = 0 THEN
    RETURN jsonb_build_object('status', 'invalid_commissions');
  END IF;

  SELECT COUNT(DISTINCT id) INTO v_commission_count
  FROM public.employee_commissions
  WHERE salon_id = p_salon_id
    AND employee_id = v_employee_id
    AND closure_id IS NULL
    AND id = ANY(p_commission_ids);

  IF v_commission_count != array_length(p_commission_ids, 1) THEN
    RETURN jsonb_build_object('status', 'invalid_commissions');
  END IF;

  SELECT COALESCE(SUM(amount), 0) INTO v_total_commission
  FROM public.employee_commissions
  WHERE salon_id = p_salon_id
    AND employee_id = v_employee_id
    AND closure_id IS NULL
    AND id = ANY(p_commission_ids);

  IF array_length(p_vale_ids, 1) > 0 THEN
    FOR v_vale_record IN
      SELECT id, amount, status FROM public.employee_advances
      WHERE salon_id = p_salon_id
        AND employee_id = v_employee_id
        AND id = ANY(p_vale_ids)
        AND status IN ('pending', 'approved')
    LOOP
      v_total_vales := v_total_vales + v_vale_record.amount;
    END LOOP;

    IF v_total_vales > v_total_commission THEN
      RETURN jsonb_build_object('status', 'vales_exceed_commission');
    END IF;

    IF (SELECT COUNT(DISTINCT id) FROM public.employee_advances
        WHERE salon_id = p_salon_id
          AND employee_id = v_employee_id
          AND id = ANY(p_vale_ids)
          AND status IN ('pending', 'approved')) != array_length(p_vale_ids, 1) THEN
      RETURN jsonb_build_object('status', 'invalid_vales');
    END IF;
  END IF;

  v_net_amount := v_total_commission - v_total_vales;

  INSERT INTO public.employee_payment_closures (
    salon_id, employee_id, period_from, period_to,
    total_commission_cents, total_vales_cents, net_amount_cents,
    status, created_by
  ) VALUES (
    p_salon_id, v_employee_id, p_from, p_to,
    v_total_commission, v_total_vales, v_net_amount,
    'pending', p_created_by
  )
  RETURNING id, public_id INTO v_closure_id, v_closure_public_id;

  UPDATE public.employee_commissions
  SET closure_id = v_closure_id
  WHERE id = ANY(p_commission_ids)
    AND closure_id IS NULL;

  IF array_length(p_vale_ids, 1) > 0 THEN
    UPDATE public.employee_advances
    SET status = 'quitado',
        settlement_type = 'commission',
        settled_at = now(),
        settled_by = p_created_by
    WHERE id = ANY(p_vale_ids)
      AND employee_id = v_employee_id
      AND salon_id = p_salon_id
      AND status IN ('pending', 'approved');

    INSERT INTO public.employee_payment_closure_vales (closure_id, vale_id, amount_cents)
    SELECT v_closure_id, id, amount
    FROM public.employee_advances
    WHERE id = ANY(p_vale_ids)
      AND employee_id = v_employee_id
      AND salon_id = p_salon_id;
  END IF;

  RETURN jsonb_build_object(
    'status', 'ok',
    'closure_public_id', v_closure_public_id,
    'net_amount_cents', v_net_amount
  );
END;
$$;

REVOKE ALL ON FUNCTION public.close_employee_payment(uuid, integer, date, date, uuid[], uuid[], uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.close_employee_payment(uuid, integer, date, date, uuid[], uuid[], uuid) TO authenticated, service_role;

-- ============================================================
-- RPC: get_employee_payment_closures
-- ============================================================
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

-- ============================================================
-- RPC: pay_employee_closure
-- ============================================================
CREATE OR REPLACE FUNCTION public.pay_employee_closure(
  p_salon_id uuid,
  p_closure_public_id integer,
  p_created_by uuid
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

  INSERT INTO public.expenses (
    salon_id, description, category, amount, due_date, paid_at, created_by
  ) VALUES (
    p_salon_id,
    'Pagamento colaborador: ' || COALESCE(v_employee_name, 'Desconhecido') || ' - Fechamento #' || p_closure_public_id,
    'Folha de Pagamento',
    v_closure.net_amount_cents,
    CURRENT_DATE,
    now(),
    p_created_by
  )
  RETURNING id, public_id INTO v_expense_id, v_expense_public_id;

  UPDATE public.employee_payment_closures
  SET status = 'paid', expense_id = v_expense_id
  WHERE id = v_closure.id;

  RETURN jsonb_build_object(
    'status', 'ok',
    'expense_public_id', v_expense_public_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.pay_employee_closure(uuid, integer, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.pay_employee_closure(uuid, integer, uuid) TO authenticated, service_role;
