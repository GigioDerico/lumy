CREATE OR REPLACE FUNCTION public.add_service_to_cashier_ticket(
  p_salon_id uuid,
  p_user_id uuid,
  p_customer_id uuid,
  p_service_id uuid,
  p_employee_id uuid,
  p_price integer
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ticket_id uuid;
  v_total_before integer := 0;
  v_total_after integer := 0;
  v_item_id uuid;
  v_item_created_at timestamptz;
  v_items_count integer := 0;
BEGIN
  IF p_price IS NULL OR p_price < 0 THEN
    RETURN jsonb_build_object('status', 'invalid_price');
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.customers c
    WHERE c.id = p_customer_id
      AND c.salon_id = p_salon_id
      AND c.deleted_at IS NULL
  ) THEN
    RETURN jsonb_build_object('status', 'customer_not_found');
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.services s
    WHERE s.id = p_service_id
      AND s.salon_id = p_salon_id
      AND s.deleted_at IS NULL
  ) THEN
    RETURN jsonb_build_object('status', 'service_not_found');
  END IF;

  IF p_employee_id IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.employees e
    WHERE e.id = p_employee_id
      AND e.salon_id = p_salon_id
      AND e.deleted_at IS NULL
  ) THEN
    RETURN jsonb_build_object('status', 'employee_not_found');
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_salon_id::text || ':' || p_customer_id::text, 0));

  SELECT ct.id, ct.total_amount
  INTO v_ticket_id, v_total_before
  FROM public.cashier_tickets ct
  WHERE ct.customer_id = p_customer_id
    AND ct.salon_id = p_salon_id
    AND ct.is_paid = false
    AND ct.deleted_at IS NULL
  ORDER BY ct.open_time DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.cashier_tickets (
      salon_id,
      customer_id,
      is_paid,
      total_amount,
      payment_method
    ) VALUES (
      p_salon_id,
      p_customer_id,
      false,
      0,
      'dinheiro'
    )
    RETURNING id, total_amount
    INTO v_ticket_id, v_total_before;
  END IF;

  INSERT INTO public.cashier_ticket_items (
    cashier_ticket_id,
    salon_id,
    service_id,
    employee_id,
    price
  ) VALUES (
    v_ticket_id,
    p_salon_id,
    p_service_id,
    p_employee_id,
    p_price
  )
  RETURNING id, created_at
  INTO v_item_id, v_item_created_at;

  UPDATE public.cashier_tickets
  SET total_amount = total_amount + p_price
  WHERE id = v_ticket_id
  RETURNING total_amount
  INTO v_total_after;

  SELECT COUNT(*)::integer
  INTO v_items_count
  FROM public.cashier_ticket_items cti
  WHERE cti.cashier_ticket_id = v_ticket_id
    AND cti.deleted_at IS NULL;

  INSERT INTO public.financial_audit_log (
    salon_id,
    user_id,
    action,
    entity_type,
    entity_id,
    amount_before,
    amount_after
  ) VALUES (
    p_salon_id,
    p_user_id,
    'add_service',
    'cashier_ticket_item',
    v_item_id,
    v_total_before,
    v_total_after
  );

  RETURN jsonb_build_object(
    'status', 'ok',
    'data', jsonb_build_object(
      'id', v_item_id,
      'comanda_id', v_ticket_id,
      'service_id', p_service_id,
      'employee_id', p_employee_id,
      'price_cents', p_price,
      'created_at', to_char(v_item_created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'comanda_updated', jsonb_build_object(
        'id', v_ticket_id,
        'total_amount_cents', v_total_after,
        'items_count', v_items_count
      )
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.add_service_to_cashier_ticket(uuid, uuid, uuid, uuid, uuid, integer) FROM public;
REVOKE ALL ON FUNCTION public.add_service_to_cashier_ticket(uuid, uuid, uuid, uuid, uuid, integer) FROM anon;
REVOKE ALL ON FUNCTION public.add_service_to_cashier_ticket(uuid, uuid, uuid, uuid, uuid, integer) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.add_service_to_cashier_ticket(uuid, uuid, uuid, uuid, uuid, integer) TO service_role;

REVOKE ALL ON FUNCTION public.close_cashier_ticket(uuid, uuid, uuid, jsonb) FROM public;
REVOKE ALL ON FUNCTION public.close_cashier_ticket(uuid, uuid, uuid, jsonb) FROM anon;
REVOKE ALL ON FUNCTION public.close_cashier_ticket(uuid, uuid, uuid, jsonb) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.close_cashier_ticket(uuid, uuid, uuid, jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.register_cashier_payment(integer, uuid, uuid, text, integer) FROM public;
REVOKE ALL ON FUNCTION public.register_cashier_payment(integer, uuid, uuid, text, integer) FROM anon;
REVOKE ALL ON FUNCTION public.register_cashier_payment(integer, uuid, uuid, text, integer) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.register_cashier_payment(integer, uuid, uuid, text, integer) TO service_role;

REVOKE ALL ON FUNCTION public.get_cashier_summary_today(uuid) FROM public;
REVOKE ALL ON FUNCTION public.get_cashier_summary_today(uuid) FROM anon;
REVOKE ALL ON FUNCTION public.get_cashier_summary_today(uuid) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.get_cashier_summary_today(uuid) TO service_role;

REVOKE ALL ON FUNCTION public.get_employee_commission_summary(uuid, integer, date, date, text) FROM public;
REVOKE ALL ON FUNCTION public.get_employee_commission_summary(uuid, integer, date, date, text) FROM anon;
REVOKE ALL ON FUNCTION public.get_employee_commission_summary(uuid, integer, date, date, text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.get_employee_commission_summary(uuid, integer, date, date, text) TO service_role;

REVOKE ALL ON FUNCTION public.get_commissions_summary(uuid, date, date, text) FROM public;
REVOKE ALL ON FUNCTION public.get_commissions_summary(uuid, date, date, text) FROM anon;
REVOKE ALL ON FUNCTION public.get_commissions_summary(uuid, date, date, text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.get_commissions_summary(uuid, date, date, text) TO service_role;

CREATE OR REPLACE FUNCTION public.get_cash_flow_today(p_salon_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today date := CURRENT_DATE;
  v_dinheiro integer := 0;
  v_pix integer := 0;
  v_cartao integer := 0;
  v_entradas_total integer := 0;
  v_vales_pagos integer := 0;
  v_despesas integer := 0;
  v_saidas_total integer := 0;
  v_lucro_liquido integer := 0;
  v_timestamp text := '';
BEGIN
  SELECT
    COALESCE(SUM(CASE WHEN LOWER(ct.payment_method) = 'dinheiro' THEN ct.total_amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN LOWER(ct.payment_method) = 'pix' THEN ct.total_amount ELSE 0 END), 0),
    COALESCE(
      SUM(
        CASE
          WHEN LOWER(ct.payment_method) IN ('cartão', 'cartao') THEN ct.total_amount
          ELSE 0
        END
      ),
      0
    )
  INTO
    v_dinheiro,
    v_pix,
    v_cartao
  FROM public.cashier_tickets ct
  WHERE ct.salon_id = p_salon_id
    AND ct.is_paid = true
    AND ct.deleted_at IS NULL
    AND ct.close_time IS NOT NULL
    AND DATE(ct.close_time) = v_today;

  v_entradas_total := v_dinheiro + v_pix + v_cartao;

  SELECT COALESCE(SUM(ea.amount), 0)
  INTO v_vales_pagos
  FROM public.employee_advances ea
  WHERE ea.salon_id = p_salon_id
    AND ea.status = 'approved'
    AND ea.paid_at IS NOT NULL
    AND DATE(ea.paid_at) = v_today;

  v_saidas_total := v_vales_pagos + v_despesas;
  v_lucro_liquido := v_entradas_total - v_saidas_total;
  v_timestamp := to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');

  RETURN jsonb_build_object(
    'status', 'ok',
    'data', jsonb_build_object(
      'date', to_char(v_today, 'YYYY-MM-DD'),
      'entradas_cents', jsonb_build_object(
        'dinheiro', v_dinheiro,
        'pix', v_pix,
        'cartao', v_cartao,
        'total', v_entradas_total
      ),
      'saidas_cents', jsonb_build_object(
        'vales_pagos', v_vales_pagos,
        'despesas', v_despesas,
        'total', v_saidas_total
      ),
      'lucro_liquido_cents', v_lucro_liquido,
      'por_forma_pagamento_cents', jsonb_build_object(
        'dinheiro', jsonb_build_object(
          'entrada', v_dinheiro,
          'saida', 0,
          'saldo', v_dinheiro
        ),
        'pix', jsonb_build_object(
          'entrada', v_pix,
          'saida', 0,
          'saldo', v_pix
        ),
        'cartao', jsonb_build_object(
          'entrada', v_cartao,
          'saida', 0,
          'saldo', v_cartao
        )
      ),
      'timestamp', v_timestamp
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_cash_flow_today(uuid) FROM public;
REVOKE ALL ON FUNCTION public.get_cash_flow_today(uuid) FROM anon;
REVOKE ALL ON FUNCTION public.get_cash_flow_today(uuid) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.get_cash_flow_today(uuid) TO service_role;
